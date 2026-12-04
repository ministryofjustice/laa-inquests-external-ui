import type { RedisClientType } from "@redis/client";
import type { SubmissionLockPort } from "#src/ports/source/SubmissionLock.port.js";
import {
  ApplicationError,
  APPLICATION_ERROR_TYPES,
} from "#src/use-cases/common/ApplicationError.js";
import { logger } from "#src/infrastructure/logging/logger.js";
import { SUBMISSION_LOCK_KEY_PREFIX } from "#src/infrastructure/locales/constants.js";

const OPERATION = "submit_application";

export class RedisSubmissionLockAdaptor implements SubmissionLockPort {
  readonly #redis: Pick<RedisClientType, "set" | "del">;
  readonly #ttlMs: number;

  constructor(redis: Pick<RedisClientType, "set" | "del">, ttlMs: number) {
    this.#redis = redis;
    this.#ttlMs = ttlMs;
  }

  async tryAcquire(key: string): Promise<boolean> {
    const startedAt = Date.now();
    try {
      const reply = await this.#redis.set(this.#lockKey(key), "1", {
        condition: "NX",
        expiration: { type: "PX", value: this.#ttlMs },
      });
      return reply === "OK";
    } catch (err) {
      this.#logFailure(err, "SET", startedAt);
      throw new ApplicationError(
        APPLICATION_ERROR_TYPES.UPSTREAM_UNAVAILABLE,
        OPERATION,
        true,
      );
    }
  }

  async release(key: string): Promise<void> {
    const startedAt = Date.now();
    try {
      await this.#redis.del(this.#lockKey(key));
    } catch (err) {
      // Not rethrown: the lock expires on its own after the TTL.
      this.#logFailure(err, "DEL", startedAt);
    }
  }

  #lockKey(key: string): string {
    return `${SUBMISSION_LOCK_KEY_PREFIX}:${key}`;
  }

  #logFailure(err: unknown, method: "SET" | "DEL", startedAt: number): void {
    logger.logError({
      functionName: "submission_lock_adaptor",
      message: "Submission lock request failed",
      err,
      extraContext: {
        event: "outbound_api_request_failed",
        operation: OPERATION,
        upstream_method: method,
        duration_ms: Date.now() - startedAt,
        failure_type: "network",
        retryable: true,
      },
    });
  }
}
