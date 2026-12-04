import type { SubmissionLockPort } from "#src/ports/source/SubmissionLock.port.js";

// For local runs without Redis. Locks are per process, so not for production.
export class InMemorySubmissionLockAdaptor implements SubmissionLockPort {
  readonly #heldKeys = new Set<string>();

  async tryAcquire(key: string): Promise<boolean> {
    if (this.#heldKeys.has(key)) {
      return await Promise.resolve(false);
    }
    this.#heldKeys.add(key);
    return await Promise.resolve(true);
  }

  async release(key: string): Promise<void> {
    this.#heldKeys.delete(key);
    await Promise.resolve();
  }
}
