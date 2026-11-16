import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

describe('local evidence runner process exit', () => {
  for (const [mode, code, totals, completed] of [
    ['pass', 0, { aprovado: 1, reprovado: 0, ignorado: 0 }, true],
    ['fail', 1, { aprovado: 1, reprovado: 1, ignorado: 0 }, true],
    ['skip', 0, { aprovado: 1, reprovado: 0, ignorado: 1 }, true],
    ['infra', 2, { aprovado: 1, reprovado: 0, ignorado: 0 }, false],
  ] as const) it(mode, () => {
    const output = mkdtempSync(join(tmpdir(), 'dea-runner-'));
    try {
      const result = spawnSync('bun', ['tests/sql/daily-v3/runner.fixture.ts', mode, output]);
      expect(result.status).toBe(code);
      const summary = JSON.parse(readFileSync(join(output, 'summary.json'), 'utf8'));
      expect(summary.totals).toEqual(totals); expect(summary.completed).toBe(completed);
      const records = JSON.parse(readFileSync(join(output, 'results.json'), 'utf8'));
      expect(records.length).toBe(Object.values(totals).reduce((a, b) => a + b, 0));
      if (mode === 'fail') expect(records[1].detail).toContain('simulated assertion');
      if (mode === 'infra') expect(summary.infrastructureError).toContain('connection failure');
    } finally { rmSync(output, { recursive: true, force: true }); }
  });
});