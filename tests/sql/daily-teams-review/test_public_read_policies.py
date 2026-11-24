"""Run the unchanged security migration against a fresh socket-only PostgreSQL.

Requires SECURITY_TEST_PG_BIN pointing to PostgreSQL binaries. Synthetic data
only; subprocess environments contain no hosted database credentials.
"""
import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
MIGRATION = ROOT / "supabase/migrations/20261124195027_ad22ebb8-2f9b-40b0-b699-1dbb107a7510.sql"
ADMIN = "00000000-0000-0000-0000-000000000001"
USER = "00000000-0000-0000-0000-000000000002"
TABLES = ["game_sessions", "map_sessions", "rounds", "round_events", "round_player_participation"]
BASELINE = """
CREATE ROLE anon;
CREATE ROLE authenticated;
CREATE ROLE service_role BYPASSRLS;
CREATE SCHEMA auth;
GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
CREATE TYPE public.app_role AS ENUM ('admin','user');
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS
$$ SELECT nullif(current_setting('test.actor',true),'')::uuid $$;
CREATE FUNCTION public.has_role(actor uuid, role public.app_role) RETURNS boolean LANGUAGE sql AS
$$ SELECT actor='00000000-0000-0000-0000-000000000001'::uuid AND role='admin' $$;
CREATE TABLE game_sessions (id text, game_date date, started_at timestamptz, ended_at timestamptz, notes text, source_revision bigint);
CREATE TABLE map_sessions (id text, game_session_id text, map_id text, sequence_number int, game_over_reason text);
CREATE TABLE rounds (id text, map_session_id text, round_number int, started_at timestamptz, ended_at timestamptz, status text, winner_team text, winner_event_id int);
CREATE TABLE round_events (id int, round_id text, player_id text, target_player_id text, event_type text, metadata jsonb, raw_line text, source_file_id text);
CREATE TABLE round_player_participation (id text, round_id text, player_id text, team_at_win text, joined_at timestamptz);
CREATE TABLE game_session_player_stats (game_session_id text, team text);
CREATE TABLE round_player_stats (round_id text, player_id text);
GRANT SELECT ON game_session_player_stats, round_player_stats TO anon, authenticated, service_role;
CREATE POLICY "Authenticated read sessions" ON game_sessions FOR SELECT TO authenticated USING (true);
INSERT INTO game_sessions(id) VALUES ('published'),('unprocessed'),('allies_only');
INSERT INTO game_session_player_stats VALUES ('published','total'),('allies_only','allies');
INSERT INTO map_sessions(id,game_session_id) VALUES ('m1','published'),('m2','unprocessed'),('m3','allies_only');
INSERT INTO rounds(id,map_session_id) VALUES ('r1','m1'),('r2','m2');
INSERT INTO round_player_stats VALUES ('r1','p1');
INSERT INTO round_player_participation(id,round_id,player_id) VALUES ('matched','r1','p1'),('wrong_player','r1','p2'),('no_snapshot','r2','p1');
INSERT INTO round_events(id,round_id,event_type,metadata)
SELECT ordinality,'r1','Kill',jsonb_build_object('weapon',weapon)
FROM unnest(ARRAY['punch','spade','shovel','amerknife','knife','gerknife']) WITH ORDINALITY v(weapon,ordinality);
INSERT INTO round_events(id,round_id,event_type,metadata) VALUES
(7,'r1','Kill','{"weapon":"rifle"}'),(8,'r1','Say','{"message":"private"}'),
(9,'r2','Kill','{"weapon":"spade"}'),(10,'r1','Kill','{"weapon":"spade","ip":"private"}'),
(11,'r1','Kill',NULL),(12,'r1','Kill','["spade"]');
"""


class PublicReadPolicies(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        value = os.environ.get("SECURITY_TEST_PG_BIN")
        if not value:
            raise RuntimeError("Set SECURITY_TEST_PG_BIN; missing infrastructure is not a passed test")
        cls.bin = Path(value).resolve()
        for name in ["initdb", "pg_ctl", "psql"]:
            if not (cls.bin / name).is_file():
                raise RuntimeError("Missing PostgreSQL binary: " + name)
        cls.folder = Path(tempfile.mkdtemp(prefix="dea-security-", dir="/tmp"))
        cls.socket = cls.folder / "socket"
        cls.socket.mkdir()
        cls.env = {"PATH": "/usr/bin:/bin", "HOME": str(cls.folder), "LANG": "C.UTF-8"}
        cls.identity = None
        cls.started = False
        cls.addClassCleanup(cls.cleanup)
        if os.geteuid() == 0:
            import pwd
            accounts = [account for account in pwd.getpwall() if account.pw_uid > 0]
            if not accounts:
                raise RuntimeError("A local non-root account is required for PostgreSQL")
            account = accounts[0]
            cls.identity = (account.pw_uid, account.pw_gid)
            os.chown(cls.folder, account.pw_uid, account.pw_gid)
            os.chown(cls.socket, account.pw_uid, account.pw_gid)
        cls.run_binary("initdb", "-D", str(cls.folder / "data"), "-U", "tester", "-A", "trust", "--no-locale", "-E", "UTF8")
        cls.run_binary("pg_ctl", "-D", str(cls.folder / "data"), "-l", str(cls.folder / "postgres.log"), "-o", "-c listen_addresses='' -k " + str(cls.socket) + " -p 55432", "-w", "start")
        cls.started = True
        cls.query(BASELINE)
        for table in TABLES:
            cls.query(f'''GRANT ALL ON {table} TO anon, authenticated, service_role;
              ALTER TABLE {table} ENABLE ROW LEVEL SECURITY;
              CREATE POLICY "Public Read" ON {table} FOR SELECT TO anon USING (true);''')
            if table != "game_sessions":
                cls.query(f'''CREATE POLICY "Admins manage" ON {table} FOR ALL TO authenticated
                  USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));''')
        # Adversarial legacy grants: the migration must revoke column grants too.
        cls.query("GRANT SELECT(notes) ON game_sessions TO PUBLIC; GRANT SELECT(raw_line) ON round_events TO authenticated;")
        cls.query(MIGRATION.read_text())

    @classmethod
    def run_binary(cls, name, *args):
        def isolate_identity():
            if cls.identity:
                uid, gid = cls.identity
                os.setgroups([])
                os.setgid(gid)
                os.setuid(uid)
        result = subprocess.run([str(cls.bin / name), *args], cwd=cls.folder,
                                env=cls.env, capture_output=True, text=True,
                                preexec_fn=isolate_identity if cls.identity else None)
        if result.returncode:
            raise RuntimeError(name + " failed: " + result.stderr + result.stdout)
        return result

    @classmethod
    def query(cls, sql, success=True):
        result = subprocess.run([str(cls.bin / "psql"), "-X", "-qAt", "-v", "ON_ERROR_STOP=1",
                                 "-h", str(cls.socket), "-p", "55432", "-U", "tester", "-d", "postgres", "-c", sql],
                                cwd=cls.folder, env=cls.env, capture_output=True, text=True)
        if success and result.returncode:
            raise AssertionError(result.stderr)
        return result

    @classmethod
    def cleanup(cls):
        try:
            if cls.started:
                cls.run_binary("pg_ctl", "-D", str(cls.folder / "data"), "-m", "immediate", "-w", "stop")
        finally:
            shutil.rmtree(cls.folder)

    def public_ids(self, table):
        values = []
        for role, actor in [("anon", ""), ("authenticated", USER)]:
            result = self.query(f"SET ROLE {role}; SELECT set_config('test.actor','{actor}',false); SELECT id FROM {table} ORDER BY id;")
            values.append([line for line in result.stdout.splitlines() if line and line != actor])
        self.assertEqual(values[0], values[1])
        return values[0]

    def test_sessions_require_total_snapshots(self):
        self.assertEqual(self.public_ids("game_sessions"), ["published"])

    def test_maps_require_consolidated_nights(self):
        self.assertEqual(self.public_ids("map_sessions"), ["m1"])

    def test_rounds_require_snapshots(self):
        self.assertEqual(self.public_ids("rounds"), ["r1"])

    def test_participation_requires_matching_player_snapshot(self):
        self.assertEqual(self.public_ids("round_player_participation"), ["matched"])

    def test_melee_events_exclude_chat_unprocessed_and_extra_metadata(self):
        self.assertEqual(self.public_ids("round_events"), [str(i) for i in range(1, 7)])

    def test_internal_fields_denied_to_both_public_roles(self):
        for role in ["anon", "authenticated"]:
            for table, field in [("game_sessions", "notes"), ("game_sessions", "source_revision"),
                                 ("map_sessions", "game_over_reason"), ("rounds", "winner_event_id"),
                                 ("round_events", "raw_line"), ("round_events", "source_file_id"),
                                 ("round_player_participation", "joined_at")]:
                with self.subTest(role=role, table=table, field=field):
                    result = self.query(f"SET ROLE {role}; SELECT {field} FROM {table};", success=False)
                    self.assertNotEqual(result.returncode, 0)
                    self.assertIn("permission denied", result.stderr)

    def test_admin_can_read_unprocessed_history(self):
        for table, count in [("game_sessions", 3), ("map_sessions", 3), ("rounds", 2),
                             ("round_player_participation", 3), ("round_events", 12)]:
            with self.subTest(table=table):
                result = self.query(f"SET ROLE authenticated; SELECT set_config('test.actor','{ADMIN}',false); SELECT count(id) FROM {table};")
                self.assertEqual(result.stdout.splitlines()[-1], str(count))

    def test_admin_server_retains_private_columns_and_all_rows(self):
        result = self.query("SET ROLE service_role; SELECT count(*) FROM round_events; SELECT notes FROM game_sessions;")
        self.assertEqual(result.stdout.splitlines()[0], "12")

    def test_anonymous_role_cannot_write(self):
        for table in TABLES:
            with self.subTest(table=table):
                # Synthetic baseline grants intentionally allow writing; protection
                # therefore depends on the actual policy, not absent grants.
                result = self.query(f"SET ROLE anon; INSERT INTO {table}(id) VALUES ('99');", success=False)
                self.assertNotEqual(result.returncode, 0)
                self.assertIn("row-level security", result.stderr)


if __name__ == "__main__":
    unittest.main(verbosity=2)