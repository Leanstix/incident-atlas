// Exercise the published AI Connect tool loop with a scripted session; no model or credentials are used.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { finalAnswer, runConversation } from '@tensorpass/aiconnect';
import type { ChatRequest, ProviderSession } from '@tensorpass/aiconnect';
import { createTools, SYSTEM } from './tools.ts';

test('AI Connect executes evidence tools, returns their results and streams a final response', async () => {
  let step = 0;
  const seen: string[] = [];
  const received: Pick<ChatRequest, 'messages' | 'tools'>[] = [];
  const streamed: string[] = [];
  const plan = [
    { name: 'read_incident', arguments: { id: 'INC-1042' } },
    { name: 'search_runbooks', arguments: { query: 'database pool' } },
    { name: 'read_runbook', arguments: { id: 'RB-001' } },
  ];
  const session: ProviderSession = {
    providerId: 'scripted-test', model: 'scripted-test',
    async chat(request) {
      received.push(structuredClone({ messages: request.messages, tools: request.tools }));
      const next = plan[step++];
      if (next) return {
        model: 'scripted-test', finishReason: 'toolCalls',
        message: { role: 'assistant', content: '', toolCalls: [{ id: `call-${step}`, ...next }] },
      };
      const content = 'INC-1042: compare the process-count change with RB-001 before proposing a rollback.';
      request.onText?.(content);
      return { model: 'scripted-test', finishReason: 'stop', message: { role: 'assistant', content } };
    },
  };
  const result = await runConversation({
    session, messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: 'Investigate INC-1042' }],
    tools: createTools((name) => seen.push(name)), onText: (text) => streamed.push(text),
  });
  assert.deepEqual(seen, plan.map((call) => call.name));
  assert.equal(received.length, 4);
  const toolMessages = received[3].messages.filter((message) => message.role === 'tool');
  assert.equal(toolMessages.length, 3);
  assert.ok(toolMessages.some((message) => typeof message.content === 'string' && message.content.includes('97 / 100')));
  assert.match(finalAnswer(result)?.content as string, /INC-1042.*RB-001/);
  assert.equal(streamed.join(''), finalAnswer(result)?.content);
});
