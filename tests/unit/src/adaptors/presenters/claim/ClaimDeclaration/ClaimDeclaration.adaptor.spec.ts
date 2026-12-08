import { strict as assert } from "assert";
import { stubInterface } from "ts-sinon";
import type { Request, Response } from "express";
import { ValidateBeforeYouStartDeclarationUseCase } from "#src/use-cases/common/validateDeclaration/ValidateBeforeYouStartDeclaration.useCase.js";
import { ClaimDeclarationAdaptor } from "#src/adaptors/source/inquests-api/claim/ClaimDeclaration/ClaimDeclaration.adaptor.js";
import type { SessionFileCleaner } from "#src/adaptors/presenters/utils/SessionFileCleaner.js";
import { copy } from "#tests/unit/helpers/copy.js";

function buildAdaptor(
  sessionFileCleaner: SessionFileCleaner = stubInterface<SessionFileCleaner>(),
) {
  const validateClaimDeclarationUseCase =
    new ValidateBeforeYouStartDeclarationUseCase();
  return new ClaimDeclarationAdaptor(
    validateClaimDeclarationUseCase,
    sessionFileCleaner,
  );
}

describe("ClaimDeclaration adaptor", () => {
  describe("renderForm", () => {
    it("renders the claim declaration form", async () => {
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };

      await adaptor.renderForm(requestStub, responseStub);

      assert.equal(responseStub.render.callCount, 1);
      const renderArgs = responseStub.render.getCall(0).args;
      assert.equal(renderArgs[0], "claim/claim-declaration");
      assert.equal(
        (renderArgs[1] as unknown as Record<string, unknown>).csrfToken,
        "test-token",
      );
    });

    it("clears the form data and deletes unsubmitted evidence files before rendering", async () => {
      const sessionFileCleaner = stubInterface<SessionFileCleaner>();
      const adaptor = buildAdaptor(sessionFileCleaner);
      const responseStub = stubInterface<Response>();
      responseStub.locals = { csrfToken: "test-token" };
      const requestStub = stubInterface<Request>();

      await adaptor.renderForm(requestStub, responseStub);

      assert.ok(
        sessionFileCleaner.clearFormDataAndDeleteEvidenceFiles.calledOnceWith(
          requestStub,
        ),
      );
      assert.ok(
        sessionFileCleaner.clearFormDataAndDeleteEvidenceFiles.calledBefore(
          responseStub.render,
        ),
      );
    });
  });

  describe("processForm", () => {
    it("re-renders form with error when claim declaration is not checked", () => {
      const adaptor = buildAdaptor();

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.body = { "claim-declaration-confirmation": "" };

      adaptor.processForm(requestStub, responseStub);

      assert.equal(responseStub.render.callCount, 1);
      const renderArgs = responseStub.render.getCall(0).args;
      assert.equal(renderArgs[0], "claim/claim-declaration");
      assert.deepEqual(
        (renderArgs[1] as unknown as Record<string, unknown>).errorSummaries,
        {
          noDeclarationConfirmation: {
            text: copy(
              "forms.beforeYouStartDeclaration.errors.NO_CONFIRMATION",
            ),
          },
        },
      );
      assert.equal(responseStub.redirect.callCount, 0);
    });

    it("saves claim declaration confirmation to session and redirects to /claim/search when valid", () => {
      const adaptor = buildAdaptor();

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.body = { "claim-declaration-confirmation": "true" };

      adaptor.processForm(requestStub, responseStub);

      assert.equal(requestStub.session.claimDeclaration, true);
      assert.equal(responseStub.redirect.callCount, 1);
      const [redirectUrl] = responseStub.redirect.getCall(0).args;
      assert.equal(redirectUrl, "/claim/search");
      assert.equal(responseStub.render.callCount, 0);
    });
  });
});
