import { strict as assert } from "assert";
import sinon from "sinon";
import type { RedisClientType } from "@redis/client";
import { RedisSubmissionLockAdaptor } from "#src/adaptors/source/redis/SubmissionLock.adaptor.js";
import {
  ApplicationError,
  APPLICATION_ERROR_TYPES,
} from "#src/use-cases/common/ApplicationError.js";
import { logger } from "#src/infrastructure/logging/logger.js";

type RedisLockClient = Pick<RedisClientType, "set" | "del">;

describe("RedisSubmissionLockAdaptor", () => {
  const ttlMs = 60000;
  let redis: { set: sinon.SinonStub; del: sinon.SinonStub };
  let adaptor: RedisSubmissionLockAdaptor;

  beforeEach(() => {
    redis = { set: sinon.stub(), del: sinon.stub() };
    adaptor = new RedisSubmissionLockAdaptor(
      redis as unknown as RedisLockClient,
      ttlMs,
    );
  });

  afterEach(() => {
    sinon.restore();
  });

  it("acquires the lock with a single SET NX and expiry", async () => {
    redis.set.resolves("OK");

    const acquired = await adaptor.tryAcquire("session-id");

    assert.equal(acquired, true);
    assert.deepEqual(redis.set.getCall(0).args, [
      "inquests:submit-lock:session-id",
      "1",
      { condition: "NX", expiration: { type: "PX", value: ttlMs } },
    ]);
  });

  it("does not acquire the lock when it is already held", async () => {
    redis.set.resolves(null);

    assert.equal(await adaptor.tryAcquire("session-id"), false);
  });

  it("logs once and throws a sanitized ApplicationError when Redis fails", async () => {
    const logError = sinon.stub(logger, "logError");
    redis.set.rejects(new Error("connection refused"));

    const error = await adaptor
      .tryAcquire("session-id")
      .catch((err: unknown) => err);

    assert.ok(error instanceof ApplicationError);
    assert.equal(error.type, APPLICATION_ERROR_TYPES.UPSTREAM_UNAVAILABLE);
    assert.equal(error.operation, "submit_application");
    assert.equal((error as { cause?: unknown }).cause, undefined);
    assert.equal(logError.callCount, 1);
    assert.equal(
      logError.getCall(0).args[0].extraContext?.event,
      "outbound_api_request_failed",
    );
  });

  it("releases the lock by deleting the key", async () => {
    redis.del.resolves(1);

    await adaptor.release("session-id");

    assert.deepEqual(redis.del.getCall(0).args, [
      "inquests:submit-lock:session-id",
    ]);
  });

  it("logs and does not throw when releasing the lock fails", async () => {
    const logError = sinon.stub(logger, "logError");
    redis.del.rejects(new Error("connection refused"));

    await adaptor.release("session-id");

    assert.equal(logError.callCount, 1);
  });
});
