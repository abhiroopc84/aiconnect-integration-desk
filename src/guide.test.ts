import assert from 'node:assert/strict';
import test from 'node:test';
import { finalAnswer, runConversation } from '@tensorpass/aiconnect';
import type { ProviderSession } from '@tensorpass/aiconnect';
import { checks, searchChecks } from './guide';
import { guideTools } from './tools';

test('the desk browses all checks and ranks relevant symptoms first', () => {
  assert.deepEqual(searchChecks(''), checks);
  assert.equal(searchChecks('missing wallet')[0]?.id, 'wallet-not-detected');
  assert.equal(searchChecks('callback 404')[0]?.id, 'signin-return');
  assert.equal(searchChecks('stream queue')[0]?.id, 'chat-concurrency');
  assert.deepEqual(searchChecks('unrecognized-zebra'), []);
  assert.deepEqual(searchChecks('', 'Ship').map(({ id }) => id), ['explore-verification']);
});

test('the two AI Connect tools use the same checked data as the UI', async () => {
  const definitions = await guideTools.listTools();
  assert.deepEqual(definitions.map(({ name }) => name), ['search_integration_checks', 'read_integration_check']);

  const lookup = await guideTools.callTool('search_integration_checks', { query: 'free site key', stage: 'Configure' });
  assert.equal(typeof lookup, 'string');
  const [{ id }] = JSON.parse(lookup as string).matches;
  assert.equal(id, 'site-key-missing');

  const response = await guideTools.callTool('read_integration_check', { id });
  assert.equal(typeof response, 'string');
  assert.equal(JSON.parse(response as string).source.url, 'https://tensorpass.app/docs/quickstart/site-key');
});

test('malformed lookup input and unknown IDs return a bounded error', async () => {
  for (const args of [{ query: '' }, { query: 'x'.repeat(161) }, { query: 'wallet', stage: 'Elsewhere' }]) {
    const result = await guideTools.callTool('search_integration_checks', args);
    assert.equal(typeof JSON.parse(result as string).error, 'string');
  }
  const missing = await guideTools.callTool('read_integration_check', { id: 'unknown' });
  assert.match(JSON.parse(missing as string).error, /not found/);
  await assert.rejects(guideTools.callTool('unsupported', {}), /Unknown/);
});

test('the real SDK tool loop passes search and source results to the model', async () => {
  const calls: string[] = [];
  const deltas: string[] = [];
  const session: ProviderSession = {
    providerId: 'test',
    model: 'scripted-provider',
    async chat({ messages, tools, onText }) {
      assert.equal(tools?.length, 2);
      const last = messages.at(-1);
      if (last?.role === 'user') {
        return {
          model: this.model,
          finishReason: 'toolCalls',
          message: { role: 'assistant', content: '', toolCalls: [
            { id: 'search', name: 'search_integration_checks', arguments: { query: 'callback 404' } },
          ] },
        };
      }

      assert.equal(last?.role, 'tool');
      assert.equal(typeof last?.content, 'string');
      if (last?.toolCallId === 'search') {
        const [{ id }] = JSON.parse(last.content as string).matches;
        assert.equal(id, 'signin-return');
        return {
          model: this.model,
          finishReason: 'toolCalls',
          message: { role: 'assistant', content: '', toolCalls: [
            { id: 'read', name: 'read_integration_check', arguments: { id } },
          ] },
        };
      }

      assert.equal(last?.toolCallId, 'read');
      assert.match(JSON.parse(last?.content as string).source.url, /tensorpass\.app\/docs\/quickstart\/react/);
      const content = 'Check your deployed callback path.';
      onText?.(content);
      return { model: this.model, finishReason: 'stop', message: { role: 'assistant', content } };
    },
  };

  const conversation = await runConversation({
    session,
    messages: [{ role: 'user', content: 'I get a callback 404.' }],
    tools: guideTools,
    onToolCall: (call) => calls.push(call.name),
    onText: (delta) => deltas.push(delta),
  });
  assert.deepEqual(calls, ['search_integration_checks', 'read_integration_check']);
  assert.equal(finalAnswer(conversation)?.content, 'Check your deployed callback path.');
  assert.equal(deltas.join(''), 'Check your deployed callback path.');
});
