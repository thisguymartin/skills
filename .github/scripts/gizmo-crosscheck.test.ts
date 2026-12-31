import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import type { TestContext } from 'node:test';

const script = fileURLToPath(new URL('../../gizmo-crosscheck/scripts/review.ts', import.meta.url));
const clear = { summary: 'No critical issues found.', findings: [], coverage_gaps: [] };
const critical = { summary: 'Empty input crashes the core path.', coverage_gaps: [], findings: [{
  severity: 'critical', title: 'Division by zero', location: 'average.go:3', trigger: 'An empty collection has count zero.',
  impact: 'The normal empty state panics.', evidence: 'The function divides by count without handling zero.',
  suggested_fix: 'Return zero when count is zero.', verification: 'Call Average(0, 0); expect zero without a panic.',
}] };

function fixture(t: TestContext) {
  const path = mkdtempSync(join(tmpdir(), 'gizmo-crosscheck-test-'));
  t.after(() => rmSync(path, { recursive: true, force: true }));
  const root = join(path, 'repo');
  const bin = join(path, 'bin');
  const out = join(path, 'run');
  const packet = join(path, 'packet.txt');
  const log = join(path, 'calls.jsonl');
  mkdirSync(root);
  mkdirSync(bin);
  writeFileSync(packet, 'Synthetic task: average an empty collection without crashing.');
  const stub = `#!${process.execPath}
import { appendFileSync, writeFileSync } from 'node:fs';
let input = ''; for await (const chunk of process.stdin) input += chunk;
const args = process.argv.slice(2);
appendFileSync(process.env.CROSSCHECK_FIXTURE_LOG, JSON.stringify({args, input, marker: process.env.GIZMO_CROSSCHECK_ACTIVE}) + '\\n');
if (process.env.CROSSCHECK_FIXTURE_FAIL === '1') process.exit(7);
if (process.env.CROSSCHECK_FIXTURE_DELAY) await new Promise(r => setTimeout(r, 300));
const review = JSON.parse(process.env.CROSSCHECK_FIXTURE_RESULT);
const output = args.indexOf('--output-last-message');
if (output >= 0) { writeFileSync(args[output + 1], process.env.CROSSCHECK_FIXTURE_RAW ?? JSON.stringify(review)); console.log('CLI event stream, not the final report'); }
else console.log(process.env.CROSSCHECK_FIXTURE_RAW ?? JSON.stringify(process.env.CROSSCHECK_FIXTURE_ENVELOPE ? JSON.parse(process.env.CROSSCHECK_FIXTURE_ENVELOPE) : {subtype:'success', is_error:false, structured_output:review}));
`;
  for (const name of ['codex', 'claude']) writeFileSync(join(bin, name), stub, { mode: 0o755 });
  // HOME is the fixture folder, so a run never reads this machine's shared model file.
  const env = { ...process.env, HOME: path, PATH: bin + delimiter + process.env.PATH, CROSSCHECK_FIXTURE_LOG: log, GIZMO_CROSSCHECK_ACTIVE: '' };
  function run(author = 'claude', result: unknown = clear, extra: string[] = [], overrides: Record<string, string> = {}) {
    return new Promise<{ code: number; stdout: string; stderr: string }>(resolvePromise => {
      execFile(process.execPath, [script, '--author', author, '--stage', 'code', '--root', root, '--packet', packet, '--out', out, ...extra], {
        env: { ...env, CROSSCHECK_FIXTURE_RESULT: JSON.stringify(result), ...overrides }, timeout: 10_000,
      }, (error, stdout, stderr) => resolvePromise({ code: error ? typeof error.code === 'number' ? error.code : 1 : 0, stdout, stderr }));
    });
  }
  const calls = () => existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').map(line => JSON.parse(line)) : [];
  return { home: path, root, out, packet, run, calls };
}

test('Claude-authored work uses Astra/max in a non-delegating read-only Codex session', async t => {
  const f = fixture(t);
  const result = await f.run();
  assert.equal(result.code, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.reviewer, 'codex');
  assert.equal(report.requested_model, 'gpt-6.3-astra');
  assert.equal(report.effort, 'max');
  assert.equal(report.status, 'no_critical_issues');
  const call = f.calls()[0];
  assert.equal(call.args[call.args.indexOf('--sandbox') + 1], 'read-only');
  for (const feature of ['hooks', 'multi_agent', 'apps', 'remote_plugin']) assert.ok(call.args.some((arg: string, i: number) => arg === '--disable' && call.args[i + 1] === feature));
  assert.equal(call.marker, '1');
  assert.ok(existsSync(report.report_path));
});

test('Sol remains at max and packet contents are passed intact over stdin', async t => {
  const f = fixture(t);
  const text = 'Synthetic $(touch marker); `echo marker` "quoted"\nactual task';
  writeFileSync(f.packet, text);
  const result = await f.run('claude', clear, ['--model', 'sol']);
  assert.equal(result.code, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).requested_model, 'gpt-6.2-sol');
  const call = f.calls()[0];
  assert.ok(call.args.includes('model_reasoning_effort="max"'));
  assert.ok(call.input.includes(JSON.stringify(text)));
  assert.ok(!call.args.some((arg: string) => arg.includes('$(touch')));
});

test('the shared model file replaces a built-in Codex ID and a broken one launches no model', async t => {
  const shared = (f: ReturnType<typeof fixture>, text: string) => {
    mkdirSync(join(f.home, '.agents'));
    writeFileSync(join(f.home, '.agents', 'models.json'), text);
  };
  const chosen = fixture(t);
  shared(chosen, JSON.stringify({ codex: { astra: 'gpt-9-test' }, other: { astra: 'ignored' } }));
  const result = await chosen.run();
  assert.equal(result.code, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).requested_model, 'gpt-9-test');
  const call = chosen.calls()[0];
  assert.equal(call.args[call.args.indexOf('--model') + 1], 'gpt-9-test');
  for (const text of ['{ not json', JSON.stringify({ codex: { astra: 9 } }), JSON.stringify({ codex: { astra: '--help' } })]) {
    const broken = fixture(t);
    shared(broken, text);
    const stopped = await broken.run();
    assert.equal(stopped.code, 1);
    assert.equal(JSON.parse(stopped.stderr).status, 'incomplete');
    assert.equal(broken.calls().length, 0);
  }
});

test('Codex-authored work uses Claude with only reading tools and structured results', async t => {
  const f = fixture(t);
  const result = await f.run('codex', clear, ['--model', 'opus', '--effort', 'max']);
  assert.equal(result.code, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).reviewer, 'claude');
  const args = f.calls()[0].args;
  assert.equal(args[args.indexOf('--tools') + 1], 'Read,Grep,Glob');
  assert.equal(args[args.indexOf('--permission-mode') + 1], 'plan');
  assert.ok(args.includes('--safe-mode'));
  assert.ok(args.includes('--strict-mcp-config'));
  assert.ok(args.includes('--no-session-persistence'));
});

test('one fix pass permits a final re-review and prevents a third model invocation', async t => {
  const f = fixture(t);
  const initial = await f.run('claude', critical);
  assert.equal(initial.code, 0, initial.stderr);
  assert.equal(JSON.parse(initial.stdout).next_action, 'evaluate_findings_then_one_fix_pass');
  const unchanged = await f.run('claude', critical);
  assert.notEqual(unchanged.code, 0);
  assert.equal(f.calls().length, 1);
  writeFileSync(f.packet, 'Critical fix applied; the empty-input check still fails. Here is updated evidence.');
  const final = await f.run('claude', critical);
  assert.equal(final.code, 0, final.stderr);
  const report = JSON.parse(final.stdout);
  assert.equal(report.attempt, 2);
  assert.equal(report.remaining_reviews, 0);
  assert.equal(report.next_action, 'report_remaining_blockers_and_stop');
  assert.ok(f.calls()[1].input.includes('FINAL re-review'));
  writeFileSync(f.packet, 'Another attempted fix must not reopen the loop.');
  const third = await f.run('claude', critical);
  assert.notEqual(third.code, 0);
  assert.match(third.stderr, /Two-review limit/);
  assert.equal(f.calls().length, 2);
});

test('a clear review is terminal even when the packet later changes', async t => {
  const f = fixture(t);
  assert.equal((await f.run()).code, 0);
  writeFileSync(f.packet, 'Changed packet cannot restart a completed checkpoint.');
  assert.notEqual((await f.run()).code, 0);
  assert.equal(f.calls().length, 1);
});

test('nitpicks and findings without evidence cannot trigger a fix pass', async t => {
  for (const finding of [{ ...critical.findings[0], severity: 'minor' }, { ...critical.findings[0], evidence: '' }]) {
    const f = fixture(t);
    const result = await f.run('claude', { ...critical, findings: [finding] });
    assert.notEqual(result.code, 0);
    assert.equal(JSON.parse(result.stderr).status, 'incomplete');
    assert.ok(!existsSync(join(f.out, 'review-1.json')));
    writeFileSync(f.packet, 'Do not retry an invalid review automatically.');
    assert.notEqual((await f.run()).code, 0);
    assert.equal(f.calls().length, 1);
  }
});

test('review failure and missing structured output are incomplete, never a clean review', async t => {
  for (const overrides of [{ CROSSCHECK_FIXTURE_FAIL: '1' }, { CROSSCHECK_FIXTURE_ENVELOPE: '{"subtype":"success","is_error":false}' }]) {
    const f = fixture(t);
    const result = await f.run('codex', clear, [], overrides);
    assert.notEqual(result.code, 0);
    assert.equal(JSON.parse(result.stderr).next_action, 'report_review_gap_and_stop');
    assert.equal(JSON.parse(readFileSync(join(f.out, 'run.json'), 'utf8')).status, 'incomplete');
    assert.equal(f.calls().length, 1);
  }
});

test('a coverage gap stops without labeling the change clean or requesting fixes', async t => {
  const f = fixture(t);
  const result = await f.run('claude', { ...clear, coverage_gaps: ['The required external contract is unavailable.'] });
  assert.equal(result.code, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).status, 'incomplete');
  assert.equal(JSON.parse(result.stdout).next_action, 'report_review_gap_and_stop');
});

test('malformed reviewer output is not echoed into error messages', async t => {
  for (const author of ['claude', 'codex']) {
    const f = fixture(t);
    const result = await f.run(author, clear, [], { CROSSCHECK_FIXTURE_RAW: 'SYNTHETIC_PRIVATE_MARKER invalid json' });
    assert.notEqual(result.code, 0);
    assert.match(result.stderr, /not valid JSON/);
    assert.ok(!result.stderr.includes('SYNTHETIC_PRIVATE_MARKER'));
    assert.equal(f.calls().length, 1);
  }
});

test('recursive calls, inside-workspace output and oversized packets launch no model', async t => {
  const f = fixture(t);
  assert.notEqual((await f.run('claude', clear, [], { GIZMO_CROSSCHECK_ACTIVE: '1' })).code, 0);
  for (const name of ['constructor', 'toString', 'sol; echo synthetic']) assert.notEqual((await f.run('claude', clear, ['--model', name])).code, 0);
  const inside = join(f.root, 'output');
  assert.notEqual((await f.run('claude', clear, ['--out', inside])).code, 0);
  assert.ok(!existsSync(inside));
  writeFileSync(f.packet, 'x'.repeat(256 * 1024 + 1));
  assert.notEqual((await f.run()).code, 0);
  assert.equal(f.calls().length, 0);
});

test('concurrent invocations cannot spend two review slots at once', async t => {
  const f = fixture(t);
  const results = await Promise.all([f.run('claude', critical, [], { CROSSCHECK_FIXTURE_DELAY: '1' }), f.run('claude', critical, [], { CROSSCHECK_FIXTURE_DELAY: '1' })]);
  assert.equal(results.filter(result => result.code === 0).length, 1);
  assert.equal(f.calls().length, 1);
  assert.equal(JSON.parse(readFileSync(join(f.out, 'run.json'), 'utf8')).attempts, 1);
});
