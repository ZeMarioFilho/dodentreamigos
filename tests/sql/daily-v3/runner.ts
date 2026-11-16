import { mkdirSync, writeFileSync } from 'node:fs';

export class EvidenceRunner {
  readonly evidence: { id: string; status: 'aprovado' | 'reprovado' | 'ignorado'; detail: string }[] = [];
  constructor(readonly output: string) { mkdirSync(output, { recursive: true }); }
  private save() { writeFileSync(`${this.output}/results.json`, JSON.stringify(this.evidence, null, 2)); }
  async check(id: string, fn: () => Promise<unknown>) {
    try { await fn(); this.evidence.push({ id, status: 'aprovado', detail: 'OK' }); }
    catch (error) { this.evidence.push({ id, status: 'reprovado', detail: String(error) }); }
    this.save();
  }
  skip(id: string, reason: string) { this.evidence.push({ id, status: 'ignorado', detail: reason }); this.save(); }
  finish(infrastructureError?: unknown) {
    const totals = { aprovado: 0, reprovado: 0, ignorado: 0 };
    for (const record of this.evidence) totals[record.status]++;
    const summary = { completed: infrastructureError === undefined, totals, infrastructureError: infrastructureError === undefined ? null : String(infrastructureError), exitCode: infrastructureError !== undefined ? 2 : totals.reprovado > 0 ? 1 : 0 };
    this.save();
    writeFileSync(`${this.output}/summary.json`, JSON.stringify(summary, null, 2));
    console.log('SUMMARY', JSON.stringify(summary));
    process.exitCode = summary.exitCode;
    return summary;
  }
}