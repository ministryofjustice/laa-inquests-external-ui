import { assert } from "chai";
import { stubInterface } from "ts-sinon";
import type { Request, Response } from "express";
import { HomeAdaptor } from "#src/adaptors/presenters/home/Home.adaptor.js";
import type { SessionFileCleaner } from "#src/adaptors/presenters/utils/SessionFileCleaner.js";
import en from "#src/infrastructure/locales/en.json" with { type: "json" };

describe("Home adaptor", () => {
  describe("renderHome", () => {
    it("clears form data, deletes unsubmitted evidence files and renders the home page", async () => {
      const sessionFileCleaner = stubInterface<SessionFileCleaner>();
      const adaptor = new HomeAdaptor(sessionFileCleaner);
      const requestStub = stubInterface<Request>();
      const responseStub = stubInterface<Response>();

      await adaptor.renderHome(requestStub, responseStub);

      assert.isTrue(
        sessionFileCleaner.clearFormDataAndDeleteEvidenceFiles.calledOnceWith(
          requestStub,
        ),
      );
      assert.isTrue(
        sessionFileCleaner.clearFormDataAndDeleteEvidenceFiles.calledBefore(
          responseStub.render,
        ),
      );
      assert.equal(responseStub.render.getCall(0).args[0], "main/index");
    });
  });

  describe("processForm", () => {
    it("redirects to /apply if Apply selected", () => {
      const requestStub = stubInterface<Request>();
      const responseStub = stubInterface<Response>();
      const adaptor = new HomeAdaptor(stubInterface<SessionFileCleaner>());

      requestStub.body = { "what-do-you-want-to-do-option": "Apply" };
      adaptor.processForm(requestStub, responseStub);

      assert.equal(responseStub.redirect.callCount, 1);
      const redirectArgs = responseStub.redirect.getCall(0).args;
      assert.equal(redirectArgs[0] as unknown as string, "/apply");
    });

    it("redirects to /claim if Claim selected", () => {
      const requestStub = stubInterface<Request>();
      const responseStub = stubInterface<Response>();
      const adaptor = new HomeAdaptor(stubInterface<SessionFileCleaner>());

      requestStub.body = { "what-do-you-want-to-do-option": "Claim" };
      adaptor.processForm(requestStub, responseStub);

      assert.equal(responseStub.redirect.callCount, 1);
      const redirectArgs = responseStub.redirect.getCall(0).args;
      assert.equal(redirectArgs[0] as unknown as string, "/claim");
    });

    it("renders error message if nothing selected", () => {
      const requestStub = stubInterface<Request>();
      const responseStub = stubInterface<Response>();
      const adaptor = new HomeAdaptor(stubInterface<SessionFileCleaner>());

      requestStub.body = { "what-do-you-want-to-do-option": undefined };
      adaptor.processForm(requestStub, responseStub);

      assert.equal(responseStub.redirect.callCount, 0);
      assert.equal(responseStub.render.callCount, 1);
      const renderArgs = responseStub.render.getCall(0).args;
      assert.equal(renderArgs[0], "main/index");
      assert.deepInclude(renderArgs[1], {
        errorSummaries: {
          noJourneySelected: {
            text: en.forms.home.errors.NO_JOURNEY_SELECTED,
          },
        },
      });
    });
  });
});
