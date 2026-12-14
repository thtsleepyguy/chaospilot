export class TimeoutError extends Error {
  constructor(label: string, ms: number) {
    super(`${label} timed out after ${ms}ms`);
    this.name = 'TimeoutError';
  }
}

export class CircuitOpenError extends Error {
  constructor(name: string) {
    super(`Circuit breaker "${name}" is OPEN — short-circuiting call`);
    this.name = 'CircuitOpenError';
  }
}

export async function withTimeout<T>(
  label: string,
  ms: number,
  fn: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await Promise.race([
      fn(controller.signal),
      new Promise<never>((_, reject) => {
        controller.signal.addEventListener('abort', () => reject(new TimeoutError(label, ms)), { once: true });
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export async function withRetry<T>(
  fn: (attempt: number) => Promise<T>,
  opts: {
    maxAttempts?: number;
    baseDelayMs?: number;
    onRetry?: (attempt: number, error: unknown) => void;
  } = {},
): Promise<T> {
  const maxAttempts = opts.maxAttempts ?? 3;
  const baseDelayMs = opts.baseDelayMs ?? 250;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        opts.onRetry?.(attempt, err);
        const jitter = Math.floor(Math.random() * 80);
        await new Promise((r) => setTimeout(r, baseDelayMs * 2 ** (attempt - 1) + jitter));
      }
    }
  }
  throw lastError;
}

export class CircuitBreaker {
  private failures = 0;
  private openedAt = 0;
  private readonly name: string;
  private readonly threshold: number;
  private readonly cooldownMs: number;

  constructor(name: string, threshold = 3, cooldownMs = 30_000) {
    this.name = name;
    this.threshold = threshold;
    this.cooldownMs = cooldownMs;
  }

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.failures >= this.threshold) {
      if (Date.now() - this.openedAt < this.cooldownMs) {
        throw new CircuitOpenError(this.name);
      }
      this.failures = 0;
    }
    try {
      const result = await fn();
      this.failures = 0;
      return result;
    } catch (err) {
      this.failures++;
      if (this.failures >= this.threshold) {
        this.openedAt = Date.now();
      }
      throw err;
    }
  }
}
