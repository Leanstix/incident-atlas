// Tool-boundary tests cover input failures, cancellation and evidence consistency without a model account.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { incidents, searchRunbooks } from './catalog.ts';
import { createTools } from './tools.ts';

test('search finds relevant runbooks and handles empty and unmatched terms', () => {
  assert.equal(searchRunbooks('database pool timeout')[0]?.id, 'RB-001');
  assert.equal(searchRunbooks('websocket reconnect')[0]?.id, 'RB-003');
  assert.equal(searchRunbooks('   ').length, 4);
  assert.equal(searchRunbooks('unfindableword').length, 0);
});

test('each incident links to a readable runbook with recovery criteria', async () => {
  const tools = createTools();
  for (const incident of incidents) {
    const evidence = JSON.parse(await tools.callTool('read_incident', { id: incident.id }) as string);
    const book = JSON.parse(await tools.callTool('read_runbook', { id: evidence.runbook }) as string);
    assert.equal(evidence.timeline.length, 4);
    assert.ok(book.recovery.length > 20);
  }
});

test('tools reject unknown names, unknown records, malformed and extra arguments', async () => {
  const tools = createTools();
  await assert.rejects(tools.callTool('execute_shell', { command: 'whoami' }), /Unknown tool/);
  await assert.rejects(tools.callTool('read_incident', { id: 'INC-missing' }), /No matching record/);
  for (const query of ['', ' ', 12, null, 'a'.repeat(201)]) {
    await assert.rejects(tools.callTool('search_runbooks', { query }), /nonempty string/);
  }
  await assert.rejects(tools.callTool('read_runbook', { id: 'RB-001', extra: true }), /Unexpected/);
});

test('an aborted tool does not report a successful evidence read', async () => {
  const calls: string[] = [];
  const tools = createTools((name) => calls.push(name));
  await assert.rejects(tools.callTool('read_incident', { id: 'INC-1042' },
    { signal: AbortSignal.abort() }), { name: 'AbortError' });
  assert.deepEqual(calls, []);
});

test('all tools declare read-only and callers cannot mutate the shared catalog', async () => {
  const tools = createTools();
  const listed = await tools.listTools();
  assert.ok(listed.every((tool) => tool.annotations?.readOnlyHint));
  listed[0].name = 'mutated';
  assert.equal((await tools.listTools())[0].name, 'search_runbooks');
});
