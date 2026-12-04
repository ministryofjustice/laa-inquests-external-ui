import { strict as assert } from "assert";
import { InMemorySubmissionLockAdaptor } from "#src/adaptors/source/memory/SubmissionLock.adaptor.js";

describe("InMemorySubmissionLockAdaptor", () => {
  it("allows only one holder per key until the lock is released", async () => {
    const adaptor = new InMemorySubmissionLockAdaptor();

    assert.equal(await adaptor.tryAcquire("session-id"), true);
    assert.equal(await adaptor.tryAcquire("session-id"), false);
    assert.equal(await adaptor.tryAcquire("other-session-id"), true);

    await adaptor.release("session-id");

    assert.equal(await adaptor.tryAcquire("session-id"), true);
  });
});
