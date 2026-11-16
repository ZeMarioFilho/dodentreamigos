"""Static ACL replay only. Does not execute any SQL or connect to a database."""
import re
import unittest
from pathlib import Path

SQL = Path('supabase/pending/DEA_Correcao_Consolidacao_Equipes_v3.sql').read_text()
ROLES = ['PUBLIC', 'anon', 'authenticated', 'service_role']
PRIVILEGES = {'SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER'}


def replay(target, privileges):
    # Worst-case default ACLs, including PUBLIC, are granted before creation.
    acl = {role: set(privileges) for role in ROLES}
    matches = list(re.finditer(
        rf'(REVOKE|GRANT) (.+?) ON {target} (FROM|TO) ([^;]+);', SQL))
    if not matches:
        raise AssertionError(f'Missing ACL normalization for {target}')
    for match in matches:
        operation, names, _, roles = match.groups()
        selected = set(privileges) if names in ('ALL', 'ALL PRIVILEGES') else set(names.split(', '))
        for role in roles.split(','):
            role = role.strip()
            if operation == 'REVOKE':
                acl[role] -= selected
            else:
                acl[role] |= selected
    return {role: acl[role] | acl['PUBLIC'] for role in ROLES}


class AclReview(unittest.TestCase):
    pass


for role in ['anon', 'authenticated', 'service_role']:
    for privilege in sorted(PRIVILEGES):
        def check(self, role=role, privilege=privilege):
            expected = (role == 'authenticated' and privilege == 'SELECT') or (
                role == 'service_role' and privilege in {'SELECT', 'INSERT', 'UPDATE'})
            acl = replay(r'(?:TABLE )?public\.daily_snapshot_diagnostics', PRIVILEGES)
            self.assertEqual(privilege in acl[role], expected)
        setattr(AclReview, f'test_table_{role}_{privilege}', check)

for function, signature, service_allowed in [
    ('dea_diagnostic_updated_at', '', False),
    ('dea_guard_diagnostic_write', '', True),
    ('dea_validate_daily_snapshots', 'uuid,jsonb', True),
    ('dea_replace_daily_snapshots', 'uuid[],jsonb,jsonb,uuid', True),
]:
    for role in ['anon', 'authenticated', 'service_role']:
        def check(self, function=function, signature=signature, service_allowed=service_allowed, role=role):
            target = 'FUNCTION ' + re.escape(f'public.{function}({signature})')
            acl = replay(target, {'EXECUTE'})
            self.assertEqual('EXECUTE' in acl[role], role == 'service_role' and service_allowed)
        setattr(AclReview, f'test_function_{function}_{role}', check)


if __name__ == '__main__':
    unittest.main(verbosity=2)