import test from 'node:test';
import assert from 'node:assert/strict';
import { CircuitBreaker, CircuitOpenError, TimeoutError, withRetry, withTimeout } from '../src/lib/agents/guardrails.ts';

test('withTimeout resolves fast calls and rejects slow calls with TimeoutError', async () => {
  const ok = await withTimeout('fast', 200, async () => 'done');
  assert.equal(ok, 'done');

  await assert.rejects(
    () => withTimeout('slow', 25, () => new Promise((r) => setTimeout(r, 200))),
    (err: unknown) => err instanceof TimeoutError,
  );
});

test('withRetry retries transient failures and succeeds on recovery', async () => {
  let attempts = 0;
  const retries: number[] = [];
  const val = await withRetry(
    async (attempt) => {
      attempts = attempt;
      if (attempt < 3) throw new Error('transient');
      return 'recovered';
    },
    { maxAttempts: 3, baseDelayMs: 5, onRetry: (a) => retries.push(a) },
  );
  assert.equal(val, 'recovered');
  assert.equal(attempts, 3);
  assert.deepEqual(retries, [1, 2]);
});

test('CircuitBreaker opens after threshold failures and recovers after cooldown', async () => {
  const breaker = new CircuitBreaker('test-llm', 2, 40);
  await assert.rejects(() => breaker.execute(async () => { throw new Error('fail-1'); }));
  await assert.rejects(() => breaker.execute(async () => { throw new Error('fail-2'); }));

  // Should short-circuit immediately while open
  await assert.rejects(
    () => breaker.execute(async () => 'should-not-run'),
    (err: unknown) => err instanceof CircuitOpenError,
  );

  // Wait for cooldown and verify recovery
  await new Promise((r) => setTimeout(r, 50));
  const recovered = await breaker.execute(async () => 'healthy');
  assert.equal(recovered, 'healthy');
});
