import { strict as assert } from "assert";
import { stubInterface, type StubbedInstance } from "ts-sinon";
import type { Request, Response } from "express";
import { CaseSearchAdaptor } from "#src/adaptors/presenters/claim/CaseSearch/CaseSearch.adaptor.js";
import { CaseSearchValidator } from "#src/adaptors/presenters/claim/CaseSearch/CaseSearch.validator.js";
import { CaseSearchFormatter } from "#src/adaptors/presenters/claim/CaseSearch/CaseSearch.formatter.js";
import type { SearchCasesPort } from "#src/ports/source/inquests-api/SearchCases.port.js";
import type { ListClaimsPort } from "#src/ports/source/inquests-api/ListClaims.port.js";
import { SelectCaseUseCase } from "#src/use-cases/claim/SelectCase.useCase.js";
import type { SessionHelper } from "#src/adaptors/presenters/utils/SessionHelper.js";

const storedClient = {
  laaReference: "12345",
  clientName: "Jane Smith",
  clientFirstName: "Jane",
  clientLastName: "Smith",
  dateOfBirth: "01/01/2000",
};
const storedSearchResult = { ...storedClient, officeId: "0U651L" };

function stubRequest(): StubbedInstance<Request> {
  const requestStub = stubInterface<Request>();
  requestStub.session.save = ((callback: (err?: Error) => void): void => {
    callback();
  }) as Request["session"]["save"];
  return requestStub;
}

function buildAdaptor(selectCaseUseCase: SelectCaseUseCase) {
  return new CaseSearchAdaptor(
    new CaseSearchValidator(),
    stubInterface<SearchCasesPort>(),
    stubInterface<ListClaimsPort>(),
    stubInterface<SessionHelper>(),
    new CaseSearchFormatter(),
    undefined,
    selectCaseUseCase,
  );
}

describe("CaseSearch adaptor - selectCase claim block", () => {
  it("redirects to /claim/type when the claim is not blocked", async () => {
    const selectCaseUseCase = stubInterface<SelectCaseUseCase>();
    selectCaseUseCase.execute.resolves({
      status: "ALLOWED",
      client: storedClient,
      officeId: "0U651L",
    });
    const adaptor = buildAdaptor(selectCaseUseCase);

    const responseStub = stubInterface<Response>();
    const requestStub = stubRequest();
    requestStub.params = { laaReference: "12345" };
    requestStub.session.claim = { searchResults: [storedSearchResult] };
    requestStub.session.accessToken = "access-token-123";

    await adaptor.selectCase(requestStub, responseStub);

    assert.equal(
      selectCaseUseCase.execute.calledOnceWith(
        "12345",
        [storedSearchResult],
        "access-token-123",
      ),
      true,
    );
    assert.equal(responseStub.redirect.callCount, 1);
    const [redirectUrl] = responseStub.redirect.getCall(0).args;
    assert.equal(redirectUrl, "/claim/type");
    assert.equal(requestStub.session.lastCompletedStepIndex, 3);
    assert.notEqual(requestStub.session.claimBlocked, true);
  });

  it("redirects to /claim/cannot-claim and flags the session when blocked", async () => {
    const selectCaseUseCase = stubInterface<SelectCaseUseCase>();
    selectCaseUseCase.execute.resolves({
      status: "BLOCKED",
      client: storedClient,
      officeId: "0U651L",
    });
    const adaptor = buildAdaptor(selectCaseUseCase);

    const responseStub = stubInterface<Response>();
    const requestStub = stubRequest();
    requestStub.params = { laaReference: "12345" };
    requestStub.session.claim = { searchResults: [storedSearchResult] };
    requestStub.session.accessToken = "access-token-123";

    await adaptor.selectCase(requestStub, responseStub);

    assert.equal(requestStub.session.claim.laaReference, "12345");
    assert.equal(requestStub.session.claim.claimBlocked, true);
    assert.equal(responseStub.redirect.callCount, 1);
    const [redirectUrl] = responseStub.redirect.getCall(0).args;
    assert.equal(redirectUrl, "/claim/cannot-claim");
    assert.equal(requestStub.session.lastCompletedStepIndex, 2);
  });

  it("saves the session before redirecting to /claim/cannot-claim", async () => {
    const selectCaseUseCase = stubInterface<SelectCaseUseCase>();
    selectCaseUseCase.execute.resolves({
      status: "BLOCKED",
      client: storedClient,
      officeId: "0U651L",
    });
    const adaptor = buildAdaptor(selectCaseUseCase);

    const calls: string[] = [];
    const responseStub = stubInterface<Response>();
    responseStub.redirect.callsFake(() => {
      calls.push("redirect");
    });
    const requestStub = stubInterface<Request>();
    requestStub.params = { laaReference: "12345" };
    requestStub.session.claim = { searchResults: [storedSearchResult] };
    requestStub.session.save = ((callback: (err?: Error) => void): void => {
      calls.push("save");
      callback();
    }) as Request["session"]["save"];

    await adaptor.selectCase(requestStub, responseStub);

    assert.deepEqual(calls, ["save", "redirect"]);
  });

  it("redirects back to the results with a selection error when the selected case is not found", async () => {
    const selectCaseUseCase = stubInterface<SelectCaseUseCase>();
    selectCaseUseCase.execute.resolves({ status: "NOT_FOUND" });
    const adaptor = buildAdaptor(selectCaseUseCase);

    const responseStub = stubInterface<Response>();
    const requestStub = stubInterface<Request>();
    requestStub.params = { laaReference: "does-not-exist" };
    requestStub.session.claim = { searchResults: [] };
    requestStub.session.accessToken = "access-token-123";

    await adaptor.selectCase(requestStub, responseStub);

    assert.equal(requestStub.session.claim.client, undefined);
    assert.equal(responseStub.redirect.callCount, 1);
    const [redirectUrl] = responseStub.redirect.getCall(0).args;
    assert.equal(redirectUrl, "/claim/results?selectionError=true");
  });

  it("propagates a use-case rejection unchanged", async () => {
    const selectCaseUseCase = stubInterface<SelectCaseUseCase>();
    const useCaseError = new Error("upstream unavailable");
    selectCaseUseCase.execute.rejects(useCaseError);
    const adaptor = buildAdaptor(selectCaseUseCase);

    const responseStub = stubInterface<Response>();
    const requestStub = stubInterface<Request>();
    requestStub.params = { laaReference: "12345" };
    requestStub.session.claim = { searchResults: [storedSearchResult] };
    requestStub.session.accessToken = "access-token-123";

    await assert.rejects(
      () => adaptor.selectCase(requestStub, responseStub),
      (error: unknown) => {
        assert.equal(error, useCaseError);
        return true;
      },
    );
    assert.equal(responseStub.redirect.callCount, 0);
  });
});
