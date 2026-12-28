import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { buildSnapshots, type SnapshotInput } from './snapshots';

function fixture(teams: string[], winner: 'allies' | 'axis' | null): SnapshotInput {
  return {
    gameSessions: [{ id: 'g', game_date: '2026-11-16' }],
    mapSessions: [{ id: 'm', game_session_id: 'g', map_id: 'map' }],
    rounds: [{ id: 'r', map_session_id: 'm', round_number: 1, winner_team: winner, allies_tickpoints: 10, axis_tickpoints: 5 }],
    participations: teams.map((team, n) => ({ round_id: 'r', player_id: `p${n}`, team: 'axis', team_at_end: team, left_at: null })),
    events: teams.map((_, n) => ({ id: n + 1, round_id: 'r', event_type: 'Capblock', player_id: `p${n}`, target_player_id: null, team: null, metadata: null })),
    conquerors: teams.map((_, n) => ({ round_id: 'r', player_id: `p${n}` })),
    players: [],
  };
}

describe('spectator/unknown individual preservation and SQL SELECT parity', () => {
  for (const noncombat of ['spectator', 'unknown']) {
    for (const combat of [null, 'allies', 'axis'] as const) {
      it(`${noncombat} with ${combat ?? 'no army'} preserves individual metrics and excludes team contribution`, () => {
        const input = fixture(combat ? [noncombat, combat] : [noncombat], combat);
        const result = buildSnapshots(input);
        expect(result.roundPlayer[0]).toMatchObject({ player_id: 'p0', team_at_end: null, capblocks: 1, conquests: 1, score: 1, result: 'draw', victory: 0, victory_bonus: 0, tick_score: 0 });
        for (const rows of [result.mapPlayer, result.gamePlayer]) {
          expect(rows.filter((p) => p.player_id === 'p0').map((p) => [p.team, p.capblocks, p.conquests, p.score])).toEqual([['total', 1, 1, 1]]);
          expect(rows.every((p) => ['allies', 'axis', 'total'].includes(p.team))).toBe(true);
        }
        expect(result.roundTeam.map((t) => [t.team, t.players])).toEqual(combat ? [[combat, 1]] : []);
        for (const rows of [result.mapTeam, result.gameTeam]) {
          expect(rows.map((t) => [t.team, t.capblocks, t.conquests])).toEqual(combat ? [[combat, 1, 1]] : []);
        }
        expect(result.diagnostics.map((d) => d.status)).toEqual(Array(3).fill(!combat ? 'inconclusive' : noncombat === 'spectator' ? 'complete' : 'partial'));
      });
    }
    it(`${noncombat} at win overrides an earlier combat army without fallback`, () => {
      const input = fixture(['allies'], 'allies');
      const participant = input.participations[0];
      if (!participant) throw new Error('Missing fixture participant');
      participant.team_at_win = noncombat;
      const result = buildSnapshots(input);
      expect(result.roundPlayer[0]?.team_at_end).toBeNull();
      expect(result.roundTeam.map((t) => [t.team, t.players, t.result])).toEqual([['allies', 0, 'win']]);
      expect(result.gamePlayer.map((p) => p.team)).toEqual(['total']);
      expect(result.diagnostics.map((d) => d.status)).toEqual(Array(3).fill(noncombat === 'spectator' ? 'complete' : 'partial'));
    });
  }

  it('disconnecting mid-round is a known exit; without left_at the missing army stays partial', () => {
    const input = fixture(['allies', 'axis'], 'axis');
    const gone = input.participations[0]!;
    gone.team_at_win = 'unknown';
    expect(buildSnapshots(input).diagnostics.map((d) => d.status)).toEqual(['partial', 'partial', 'partial']);
    const before = buildSnapshots(input);
    gone.left_at = '2026-11-16T22:00:00Z';
    const after = buildSnapshots(input);
    expect(after.diagnostics.map((d) => d.status)).toEqual(['complete', 'complete', 'complete']);
    expect({ ...after, diagnostics: null }).toEqual({ ...before, diagnostics: null });
  });

  // Empty teams still need column metadata for in-memory relations: use sentinel
  // rows outside g; they never contribute to any extracted validation query.
  for (const teams of [['spectator'], ['unknown'], ['spectator', 'allies'], ['disconnected', 'axis'], ['spectator', 'unknown', 'allies'], ['spectator', 'unknown', 'axis'], ['spectator', 'unknown', 'allies', 'axis']]) {
    it(`SQL identity/scopes/map totals and diagnostic states match TypeScript: ${teams.join(',')}`, () => {
      const input = fixture(teams.map((team) => (team === 'disconnected' ? 'unknown' : team)), teams.includes('allies') ? 'allies' : teams.includes('axis') ? 'axis' : null);
      teams.forEach((team, n) => { if (team === 'disconnected') input.participations[n]!.left_at = '2026-11-16T22:00:00Z'; });
      const result = buildSnapshots(input);
      const sentinel = buildSnapshots(fixture(['allies'], 'allies'));
      const outside = (rows: object[]) => rows.map((row) => ({ ...row, game_session_id: 'outside', map_session_id: 'outside', round_id: 'outside' }));
      const execution = spawnSync('python3', ['tests/sql/daily-teams-review/check_selects.py'], {
        encoding: 'utf8',
        input: JSON.stringify({ tables: {
          rounds: input.rounds,
          map_sessions: input.mapSessions,
          round_player_participation: input.participations.map((p) => ({ team_at_win: null, ...p })),
          round_player_stats: result.roundPlayer,
          round_team_stats: [...result.roundTeam, ...outside(sentinel.roundTeam)],
          map_session_team_stats: [...result.mapTeam, ...outside(sentinel.mapTeam)],
          game_session_team_stats: [...result.gameTeam, ...outside(sentinel.gameTeam)],
          map_session_player_stats: result.mapPlayer,
          game_session_player_stats: result.gamePlayer,
        } }),
      });
      expect(execution.stderr, execution.stderr).toBe('');
      expect(execution.status, execution.stdout).toBe(0);
      const evidence = JSON.parse(execution.stdout);
      expect(evidence.checks).toHaveLength(4);
      expect(evidence.diagnostics).toEqual(result.diagnostics.map((d) => [d.scope, d.scopeId, d.status]).sort());
    });
  }
});