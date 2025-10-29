import { setTimeout as sleep } from "timers/promises";

export type BackoffStrategy = {
  readonly baseDelayMs: number;
  readonly maxDelayMs: number;
  readonly maxAttempts: number;
};

export const DEFAULT_BACKOFF: BackoffStrategy = {
  baseDelayMs: 1000,
  maxDelayMs: 8000,
  maxAttempts: 4,
};

type Task<T> = () => Promise<T>;

/**
 * Serialises outbound requests for a provider and applies simple exponential backoff.
 */
export class RateLimiter {
  private lastExecution = 0;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly minIntervalMs: number) {}

  async schedule<T>(task: Task<T>): Promise<T> {
    const run = async () => {
      const now = Date.now();
      const wait = Math.max(0, this.minIntervalMs - (now - this.lastExecution));
      if (wait > 0) {
        await sleep(wait);
      }
      const result = await task();
      this.lastExecution = Date.now();
      return result;
    };
    this.queue = this.queue.then(run, run);
    return (this.queue as Promise<T>);
  }
}

export async function withBackoff<T>(
  fn: () => Promise<T>,
  strategy: BackoffStrategy = DEFAULT_BACKOFF,
  shouldRetry: (error: unknown) => boolean = () => false,
): Promise<T> {
  let attempt = 0;
  let delay = strategy.baseDelayMs;

  while (true) {
    try {
      return await fn();
    } catch (error) {
      attempt += 1;
      if (attempt >= strategy.maxAttempts || !shouldRetry(error)) {
        throw error;
      }
      await sleep(Math.min(delay, strategy.maxDelayMs));
      delay *= 2;
    }
  }
}
