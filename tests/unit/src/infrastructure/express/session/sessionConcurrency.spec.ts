import { strict as assert } from "assert";
import sinon from "sinon";
import type { Request } from "express";
import {
  destroySession,
  reloadSession,
} from "#src/infrastructure/express/session/sessionConcurrency.js";

const buildRequestWithSessionMethod = (
  method: "reload" | "destroy",
  error?: Error,
): { req: Request; stub: sinon.SinonStub } => {
  const stub = sinon.stub().callsFake((callback: (err?: unknown) => void) => {
    callback(error);
  });
  return { req: { session: { [method]: stub } } as unknown as Request, stub };
};

describe("sessionConcurrency", () => {
  [
    { name: "reloadSession", method: "reload" as const, run: reloadSession },
    { name: "destroySession", method: "destroy" as const, run: destroySession },
  ].forEach(({ name, method, run }) => {
    describe(`${name}()`, () => {
      it(`calls session.${method} on the session store`, async () => {
        const { req, stub } = buildRequestWithSessionMethod(method);

        await run(req);

        assert.equal(stub.callCount, 1);
      });

      it(`rejects with the store error when session.${method} fails`, async () => {
        const storeError = new Error("store failure");
        const { req } = buildRequestWithSessionMethod(method, storeError);

        await assert.rejects(run(req), storeError);
      });
    });
  });
});
