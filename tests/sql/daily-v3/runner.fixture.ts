import { EvidenceRunner } from './runner';
const [mode, output] = process.argv.slice(2);
if (!output) throw new Error('Output required');
const runner = new EvidenceRunner(output);
await runner.check('pass', async () => {});
if (mode === 'fail') await runner.check('fail', async () => { throw new Error('simulated assertion'); });
if (mode === 'skip') runner.skip('skip', 'Not available');
runner.finish(mode === 'infra' ? new Error('simulated connection failure') : undefined);