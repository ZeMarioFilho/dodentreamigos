"""Static replay of the selected policy changes; no database connections.

Live catalog and anonymous read checks are separate verification steps.
"""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
MIGRATIONS = ROOT / "supabase/migrations"
ADMIN_SQL = (MIGRATIONS / "20261118230535_355371ab-b55a-41bb-9264-75fdfd51e966.sql").read_text()
CHANGES = [
    MIGRATIONS / "20261124141001_40b40e92-5e7c-49ee-8d75-3fd7a550a81f.sql",
    MIGRATIONS / "20261124141652_016883bd-5848-4854-9b8e-e9b9dd19cc97.sql",
]
INTERNAL = {"manual_bonuses", "source_files", "unrecognized_events", "map_round_conquerors"}


def replay():
    tables_match = re.search(r"FOREACH t IN ARRAY ARRAY\[([^]]+)\]", ADMIN_SQL)
    template_match = re.search(r"EXECUTE format\('CREATE POLICY (.+?)', t\)", ADMIN_SQL)
    if not tables_match or not template_match:
        raise AssertionError("Administrator policy template missing")
    template = template_match.group(1).replace("''", "'")
    expected_template = ('"Admins manage" ON public.%I FOR ALL TO authenticated '
                         "USING (public.has_role(auth.uid(),'admin')) "
                         "WITH CHECK (public.has_role(auth.uid(),'admin'))")
    if template != expected_template:
        raise AssertionError("Administrator access no longer checks the signed-in administrator")
    tables = re.findall(r"'([^']+)'", tables_match.group(1))
    # Public Read existed on these tables before this fix, as verified by the scan/catalog.
    policies = {table: {"Public Read": ("SELECT", "anon", "true"),
                        "Admins manage": ("ALL", "authenticated", "admin")}
                for table in tables}
    policies["game_sessions"] = {
        "Public Read": ("SELECT", "anon", "true"),
        "Authenticated read sessions": ("SELECT", "authenticated", "true"),
    }
    original = {table: dict(rules) for table, rules in policies.items()}
    for path in CHANGES:
        sql = re.sub(r"--[^\n]*", "", path.read_text())
        for statement in sql.split(";"):
            drop = re.search(r'DROP POLICY IF EXISTS "([^"]+)" ON public\.(\w+)', statement)
            create = re.search(r'CREATE POLICY "([^"]+)" ON public\.(\w+) FOR (\w+) TO (\w+) USING \((.+)\)', statement)
            if drop:
                name, table = drop.groups()
                policies[table].pop(name, None)
            elif create:
                name, table, command, role, expression = create.groups()
                policies[table][name] = (command, role, expression)
    return original, policies


class InternalReadPolicies(unittest.TestCase):
    def assert_admin_only(self, table):
        _, policies = replay()
        self.assertEqual(policies[table], {"Admins manage": ("ALL", "authenticated", "admin")})

    def test_manual_bonuses_are_admin_only(self):
        self.assert_admin_only("manual_bonuses")

    def test_source_files_are_admin_only(self):
        self.assert_admin_only("source_files")

    def test_unrecognized_events_are_admin_only(self):
        self.assert_admin_only("unrecognized_events")

    def test_map_round_conquerors_are_admin_only(self):
        self.assert_admin_only("map_round_conquerors")

    def test_public_page_dependencies_are_unchanged(self):
        original, policies = replay()
        self.assertEqual({table for table in policies if policies[table] != original[table]}, INTERNAL)


if __name__ == "__main__":
    unittest.main(verbosity=2)