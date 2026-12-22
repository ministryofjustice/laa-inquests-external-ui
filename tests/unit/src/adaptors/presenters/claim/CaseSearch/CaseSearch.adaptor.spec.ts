import { strict as assert } from "assert";
import { stubInterface, type StubbedInstance } from "ts-sinon";
import type { Request, Response } from "express";
import { CaseSearchAdaptor } from "#src/adaptors/presenters/claim/CaseSearch/CaseSearch.adaptor.js";
import { CaseSearchValidator } from "#src/adaptors/presenters/claim/CaseSearch/CaseSearch.validator.js";
import { CaseSearchFormatter } from "#src/adaptors/presenters/claim/CaseSearch/CaseSearch.formatter.js";
import { copyGroup } from "#tests/unit/helpers/copy.js";

const CASE_SEARCH_ERROR = copyGroup("forms.caseSearch.errors");
import type { SearchCasesPort } from "#src/ports/source/inquests-api/SearchCases.port.js";
import { SearchCasesUseCase } from "#src/use-cases/claim/SearchCases.useCase.js";
import { ListClaimsPort } from "#src/ports/source/inquests-api/ListClaims.port.js";
import { SelectCaseUseCase } from "#src/use-cases/claim/SelectCase.useCase.js";
import type { SessionHelper } from "#src/adaptors/presenters/utils/SessionHelper.js";

function stubRequest(): StubbedInstance<Request> {
  const requestStub = stubInterface<Request>();
  requestStub.session.save = ((callback: (err?: Error) => void): void => {
    callback();
  }) as Request["session"]["save"];
  return requestStub;
}

function buildAdaptor(
  searchCasesPort?: SearchCasesPort,
  listClaimsPort?: ListClaimsPort,
  selectCaseUseCase?: SelectCaseUseCase,
  sessionHelper: SessionHelper = stubInterface<SessionHelper>(),
) {
  const validator = new CaseSearchValidator();
  const searchCasesPortInstance =
    searchCasesPort ?? stubInterface<SearchCasesPort>();
  const listClaimsPortInstance =
    listClaimsPort ?? stubInterface<ListClaimsPort>();
  const caseSearchFormatter = new CaseSearchFormatter();
  const selectCaseUseCaseInstance =
    selectCaseUseCase ?? stubInterface<SelectCaseUseCase>();
  return new CaseSearchAdaptor(
    validator,
    searchCasesPortInstance,
    listClaimsPortInstance,
    sessionHelper,
    caseSearchFormatter,
    undefined,
    selectCaseUseCaseInstance,
  );
}

describe("CaseSearch adaptor", () => {
  describe("renderForm", () => {
    it("renders the case search form", () => {
      const adaptor = buildAdaptor();

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };

      adaptor.renderForm(requestStub, responseStub);

      assert.equal(responseStub.render.callCount, 1);
      const renderArgs = responseStub.render.getCall(0).args;
      assert.equal(renderArgs[0], "claim/case-search");
      assert.equal(
        (renderArgs[1] as unknown as Record<string, unknown>).csrfToken,
        "test-token",
      );
    });
  });

  describe("processForm", () => {
    it("re-renders form with error when case reference is empty", () => {
      const adaptor = buildAdaptor();

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.body = { "laa-reference": "" };

      adaptor.processForm(requestStub, responseStub);

      assert.equal(responseStub.render.callCount, 1);
      const renderArgs = responseStub.render.getCall(0).args;
      assert.equal(renderArgs[0], "claim/case-search");
      assert.deepEqual(
        (renderArgs[1] as unknown as Record<string, unknown>).errorSummaries,
        {
          laaReferenceInputError: {
            text: CASE_SEARCH_ERROR.MISSING_CASE_REFERENCE,
          },
        },
      );
      assert.equal(responseStub.redirect.callCount, 0);
    });

    it("saves the new reference field to the session", () => {
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.body = { "laa-reference": "ABC-12345" };
      requestStub.session.claim = {};

      adaptor.processForm(requestStub, responseStub);

      assert.equal(requestStub.session.claim.laaReference, "ABC-12345");
    });

    it("saves case reference to session and redirects to /claim/results when valid", () => {
      const adaptor = buildAdaptor();

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.body = { "laa-reference": "ABC-12345" };
      requestStub.session.claim = {};

      adaptor.processForm(requestStub, responseStub);

      assert.ok(requestStub.session.claim);
      assert.equal(requestStub.session.claim.laaReference, "ABC-12345");
      assert.equal(responseStub.redirect.callCount, 1);
      const [redirectUrl] = responseStub.redirect.getCall(0).args;
      assert.equal(redirectUrl, "/claim/results");
      assert.equal(requestStub.session.lastCompletedStepIndex, 1);
      assert.equal(responseStub.render.callCount, 0);
    });
  });

  describe("renderResults", () => {
    it("renders case search results when use case succeeds", async () => {
      const mockCase = {
        laaReference: "1",
        clientFirstName: "Jane",
        clientLastName: "Smith",
        clientDateOfBirth: "2000-01-01",
        dateSubmitted: "2026-06-30T15:59:32.622897",
        firmName: "test firm",
        firmCode: "0A123B",
        overallDecision: "GRANTED",
        officeId: "0U651L",
      };
      const searchCasesUseCase = stubInterface<SearchCasesUseCase>();
      searchCasesUseCase.execute.resolves([mockCase]);

      const validator = new CaseSearchValidator();
      const searchCasesPort = stubInterface<SearchCasesPort>();
      const listCasesPort = stubInterface<ListClaimsPort>();
      const formatter = new CaseSearchFormatter();
      const adaptor = new CaseSearchAdaptor(
        validator,
        searchCasesPort,
        listCasesPort,
        stubInterface<SessionHelper>(),
        formatter,
        searchCasesUseCase,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubRequest();
      requestStub.session.claim = { laaReference: "1" };
      requestStub.session.accessToken = "access-token-123";

      await adaptor.renderResults(requestStub, responseStub);

      assert.equal(
        searchCasesUseCase.execute.calledOnceWith(
          "1",
          "access-token-123",
          "GRANTED",
        ),
        true,
      );
      assert.equal(responseStub.render.callCount, 1);
      const renderArgs = responseStub.render.getCall(0).args;
      assert.equal(renderArgs[0], "claim/case-search-results");
    });

    it("uses the LAA reference from the session when searching", async () => {
      const searchCasesUseCase = stubInterface<SearchCasesUseCase>();
      searchCasesUseCase.execute.resolves([]);

      const adaptor = new CaseSearchAdaptor(
        new CaseSearchValidator(),
        stubInterface<SearchCasesPort>(),
        stubInterface<ListClaimsPort>(),
        stubInterface<SessionHelper>(),
        new CaseSearchFormatter(),
        searchCasesUseCase,
      );

      const requestStub = stubRequest();
      const responseStub = stubInterface<Response>();
      requestStub.session.claim = {
        laaReference: "CURRENT",
      };
      requestStub.session.accessToken = "access-token-123";

      await adaptor.renderResults(requestStub, responseStub);

      assert.equal(
        searchCasesUseCase.execute.calledOnceWith(
          "CURRENT",
          "access-token-123",
          "GRANTED",
        ),
        true,
      );
    });

    it("stores the formatted client details in the session", async () => {
      const mockCase = {
        laaReference: "1",
        clientFirstName: "Jane",
        clientLastName: "Smith",
        clientDateOfBirth: "2000-01-01",
        dateSubmitted: "2026-06-30T15:59:32.622897",
        firmName: "test firm",
        firmCode: "0A123B",
        overallDecision: "GRANTED",
        officeId: "0U651L",
      };
      const searchCasesUseCase = stubInterface<SearchCasesUseCase>();
      searchCasesUseCase.execute.resolves([mockCase]);

      const adaptor = new CaseSearchAdaptor(
        new CaseSearchValidator(),
        stubInterface<SearchCasesPort>(),
        stubInterface<ListClaimsPort>(),
        stubInterface<SessionHelper>(),
        new CaseSearchFormatter(),
        searchCasesUseCase,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubRequest();
      requestStub.session.claim = { laaReference: "1" };
      requestStub.session.accessToken = "access-token-123";

      await adaptor.renderResults(requestStub, responseStub);

      assert.deepEqual(requestStub.session.claim.searchResults, [
        {
          laaReference: "1",
          clientName: "Jane Smith",
          clientFirstName: "Jane",
          clientLastName: "Smith",
          dateOfBirth: "01/01/2000",
          officeId: "0U651L",
        },
      ]);
    });

    it("renders a selection error summary when the selectionError query flag is set", async () => {
      const searchCasesUseCase = stubInterface<SearchCasesUseCase>();
      searchCasesUseCase.execute.resolves([]);
      const adaptor = new CaseSearchAdaptor(
        new CaseSearchValidator(),
        stubInterface<SearchCasesPort>(),
        stubInterface<ListClaimsPort>(),
        stubInterface<SessionHelper>(),
        new CaseSearchFormatter(),
        searchCasesUseCase,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubRequest();
      requestStub.query = { selectionError: "true" };
      requestStub.session.claim = { laaReference: "1" };

      await adaptor.renderResults(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, unknown>;
      assert.deepEqual(viewModel.errorSummaries, {
        selectionError: { text: CASE_SEARCH_ERROR.SELECTION_FAILED },
      });
    });

    it("does not render a selection error summary when the selectionError query flag is absent", async () => {
      const searchCasesUseCase = stubInterface<SearchCasesUseCase>();
      searchCasesUseCase.execute.resolves([]);
      const adaptor = new CaseSearchAdaptor(
        new CaseSearchValidator(),
        stubInterface<SearchCasesPort>(),
        stubInterface<ListClaimsPort>(),
        stubInterface<SessionHelper>(),
        new CaseSearchFormatter(),
        searchCasesUseCase,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubRequest();
      requestStub.query = {};
      requestStub.session.claim = { laaReference: "1" };

      await adaptor.renderResults(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, unknown>;
      assert.equal(viewModel.errorSummaries, undefined);
    });

    it("saves the session before rendering the results", async () => {
      const searchCasesUseCase = stubInterface<SearchCasesUseCase>();
      searchCasesUseCase.execute.resolves([]);
      const adaptor = new CaseSearchAdaptor(
        new CaseSearchValidator(),
        stubInterface<SearchCasesPort>(),
        stubInterface<ListClaimsPort>(),
        stubInterface<SessionHelper>(),
        new CaseSearchFormatter(),
        searchCasesUseCase,
      );

      const calls: string[] = [];
      const responseStub = stubInterface<Response>();
      responseStub.render.callsFake(() => {
        calls.push("render");
      });
      const requestStub = stubInterface<Request>();
      requestStub.session.claim = { laaReference: "1" };
      requestStub.session.save = ((callback: (err?: Error) => void): void => {
        calls.push("save");
        callback();
      }) as Request["session"]["save"];

      await adaptor.renderResults(requestStub, responseStub);

      assert.deepEqual(calls, ["save", "render"]);
    });

    it("propagates a use-case rejection unchanged", async () => {
      const searchCasesUseCase = stubInterface<SearchCasesUseCase>();
      const useCaseError = new Error("upstream unavailable");
      searchCasesUseCase.execute.rejects(useCaseError);

      const validator = new CaseSearchValidator();
      const searchCasesPort = stubInterface<SearchCasesPort>();
      const listClaimsPort = stubInterface<ListClaimsPort>();
      const adaptor = new CaseSearchAdaptor(
        validator,
        searchCasesPort,
        listClaimsPort,
        stubInterface<SessionHelper>(),
        new CaseSearchFormatter(),
        searchCasesUseCase,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      requestStub.session.claim = { laaReference: "1" };
      requestStub.session.accessToken = "access-token-123";

      await assert.rejects(
        () => adaptor.renderResults(requestStub, responseStub),
        (error: unknown) => {
          assert.equal(error, useCaseError);
          return true;
        },
      );
      assert.equal(responseStub.render.callCount, 0);
    });

    it("renders results with null firm name as empty string", async () => {
      const mockCase = {
        laaReference: "2",
        clientFirstName: "John",
        clientLastName: "Doe",
        clientDateOfBirth: "1990-05-15",
        dateSubmitted: "2026-06-30T10:00:00.000000",
        firmName: null,
        firmCode: "0B456C",
        overallDecision: "GRANTED",
        officeId: "0U651L",
      };
      const searchCasesUseCase = stubInterface<SearchCasesUseCase>();
      searchCasesUseCase.execute.resolves([mockCase]);

      const validator = new CaseSearchValidator();
      const searchCasesPort = stubInterface<SearchCasesPort>();
      const listClaimsPort = stubInterface<ListClaimsPort>();
      const formatter = new CaseSearchFormatter();
      const adaptor = new CaseSearchAdaptor(
        validator,
        searchCasesPort,
        listClaimsPort,
        stubInterface<SessionHelper>(),
        formatter,
        searchCasesUseCase,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubRequest();
      requestStub.session.claim = { laaReference: "2" };
      requestStub.session.accessToken = "access-token-123";

      await adaptor.renderResults(requestStub, responseStub);

      const renderArgs = responseStub.render.getCall(0).args;
      const rows = (
        renderArgs[1] as unknown as { cases: { firmNameAndCode: string }[] }
      ).cases;
      assert.equal(rows[0].firmNameAndCode, "0B456C");
    });

    it("renders results with empty cases array when API returns no results", async () => {
      const searchCasesUseCase = stubInterface<SearchCasesUseCase>();
      searchCasesUseCase.execute.resolves([]);

      const validator = new CaseSearchValidator();
      const searchCasesPort = stubInterface<SearchCasesPort>();
      const listClaimsPort = stubInterface<ListClaimsPort>();
      const adaptor = new CaseSearchAdaptor(
        validator,
        searchCasesPort,
        listClaimsPort,
        stubInterface<SessionHelper>(),
        new CaseSearchFormatter(),
        searchCasesUseCase,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubRequest();
      requestStub.session.claim = { laaReference: "UNKNOWN-123" };
      requestStub.session.accessToken = "access-token-123";

      await adaptor.renderResults(requestStub, responseStub);

      assert.equal(responseStub.render.callCount, 1);
      const renderArgs = responseStub.render.getCall(0).args;
      assert.equal(renderArgs[0], "claim/case-search-results");
      const cases = (renderArgs[1] as unknown as { cases: unknown[] }).cases;
      assert.deepEqual(cases, []);
    });
  });

  describe("selectCase", () => {
    const storedClient = {
      laaReference: "12345",
      clientName: "Jane Smith",
      clientFirstName: "Jane",
      clientLastName: "Smith",
      dateOfBirth: "01/01/2000",
    };
    const storedSearchResult = { ...storedClient, officeId: "0U651L" };

    it("saves the case reference to session and redirects to /claim/type", async () => {
      const selectCaseUseCase = stubInterface<SelectCaseUseCase>();
      selectCaseUseCase.execute.resolves({
        status: "ALLOWED",
        client: storedClient,
        officeId: "0U651L",
      });
      const adaptor = buildAdaptor(
        stubInterface<SearchCasesPort>(),
        stubInterface<ListClaimsPort>(),
        selectCaseUseCase,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubRequest();
      requestStub.params = { laaReference: "12345" };
      requestStub.session.claim = { searchResults: [storedSearchResult] };

      await adaptor.selectCase(requestStub, responseStub);

      assert.equal(requestStub.session.claim.laaReference, "12345");
      assert.equal(responseStub.redirect.callCount, 1);
      const [redirectUrl] = responseStub.redirect.getCall(0).args;
      assert.equal(redirectUrl, "/claim/type");
      assert.equal(requestStub.session.lastCompletedStepIndex, 3);
    });

    it("saves the selected client details from the session results", async () => {
      const selectCaseUseCase = stubInterface<SelectCaseUseCase>();
      selectCaseUseCase.execute.resolves({
        status: "ALLOWED",
        client: storedClient,
        officeId: "0U651L",
      });
      const adaptor = buildAdaptor(
        stubInterface<SearchCasesPort>(),
        stubInterface<ListClaimsPort>(),
        selectCaseUseCase,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubRequest();
      requestStub.params = { laaReference: "12345" };
      requestStub.session.claim = { searchResults: [storedSearchResult] };

      await adaptor.selectCase(requestStub, responseStub);

      assert.deepEqual(requestStub.session.claim.client, storedClient);
    });

    it("saves the office of the selected case to session", async () => {
      const selectCaseUseCase = stubInterface<SelectCaseUseCase>();
      selectCaseUseCase.execute.resolves({
        status: "ALLOWED",
        client: storedClient,
        officeId: "0U651L",
      });
      const adaptor = buildAdaptor(
        stubInterface<SearchCasesPort>(),
        stubInterface<ListClaimsPort>(),
        selectCaseUseCase,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubRequest();
      requestStub.params = { laaReference: "12345" };
      requestStub.session.claim = { searchResults: [storedSearchResult] };

      await adaptor.selectCase(requestStub, responseStub);

      assert.equal(requestStub.session.claim.officeId, "0U651L");
    });

    it("saves the session before redirecting to /claim/type", async () => {
      const selectCaseUseCase = stubInterface<SelectCaseUseCase>();
      selectCaseUseCase.execute.resolves({
        status: "ALLOWED",
        client: storedClient,
        officeId: "0U651L",
      });
      const adaptor = buildAdaptor(
        stubInterface<SearchCasesPort>(),
        stubInterface<ListClaimsPort>(),
        selectCaseUseCase,
      );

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

    describe("when the provider has uploaded claim files", () => {
      const uploadedFiles = {
        evidenceFiles: [{ id: "evidence-id-1", fileName: "a.pdf" }],
        finalBillCostTemplate: {
          costTemplateId: "template-id-1",
          costTemplateFilename: "template.xlsx",
        },
      };

      const selectCaseWithUploads = async (
        result: Awaited<ReturnType<SelectCaseUseCase["execute"]>>,
        previouslySelectedReference?: string,
      ): Promise<{
        requestStub: StubbedInstance<Request>;
        responseStub: StubbedInstance<Response>;
        sessionHelper: StubbedInstance<SessionHelper>;
      }> => {
        const selectCaseUseCase = stubInterface<SelectCaseUseCase>();
        selectCaseUseCase.execute.resolves(result);
        const sessionHelper = stubInterface<SessionHelper>();
        sessionHelper.removeJourneyFiles.callsFake(async (req: Request) => {
          req.session.claim = {
            ...req.session.claim,
            evidenceFiles: undefined,
            finalBillCostTemplate: undefined,
          };
          await Promise.resolve();
        });
        const adaptor = buildAdaptor(
          stubInterface<SearchCasesPort>(),
          stubInterface<ListClaimsPort>(),
          selectCaseUseCase,
          sessionHelper,
        );
        const responseStub = stubInterface<Response>();
        const requestStub = stubRequest();
        requestStub.params = { laaReference: "12345" };
        requestStub.session.claim = {
          searchResults: [storedSearchResult],
          client:
            previouslySelectedReference === undefined
              ? undefined
              : { ...storedClient, laaReference: previouslySelectedReference },
          ...uploadedFiles,
        };

        await adaptor.selectCase(requestStub, responseStub);

        return { requestStub, responseStub, sessionHelper };
      };

      [
        {
          status: "ALLOWED" as const,
          redirectUrl: "/claim/type",
        },
        {
          status: "BLOCKED" as const,
          redirectUrl: "/claim/cannot-claim",
        },
      ].forEach(({ status, redirectUrl }) => {
        it(`deletes the uploads of the previously selected case when a different case is selected and is ${status}`, async () => {
          const { requestStub, responseStub, sessionHelper } =
            await selectCaseWithUploads(
              { status, client: storedClient, officeId: "0U651L" },
              "OTHER-CASE",
            );

          assert.ok(
            sessionHelper.removeJourneyFiles.calledOnceWithExactly(
              requestStub,
              "CLAIM",
            ),
          );
          assert.equal(requestStub.session.claim?.evidenceFiles, undefined);
          assert.equal(
            requestStub.session.claim?.finalBillCostTemplate,
            undefined,
          );
          assert.equal(requestStub.session.claim?.laaReference, "12345");
          assert.deepEqual(responseStub.redirect.firstCall.args, [redirectUrl]);
        });
      });

      [
        {
          description: "the same case is selected again",
          result: {
            status: "ALLOWED" as const,
            client: storedClient,
            officeId: "0U651L",
          },
          previouslySelectedReference: "12345",
        },
        {
          description: "no case had been selected before",
          result: {
            status: "ALLOWED" as const,
            client: storedClient,
            officeId: "0U651L",
          },
          previouslySelectedReference: undefined,
        },
        {
          description: "the selected case is not found",
          result: { status: "NOT_FOUND" as const },
          previouslySelectedReference: "OTHER-CASE",
        },
      ].forEach(({ description, result, previouslySelectedReference }) => {
        it(`keeps the uploads when ${description}`, async () => {
          const { requestStub, sessionHelper } = await selectCaseWithUploads(
            result,
            previouslySelectedReference,
          );

          assert.equal(sessionHelper.removeJourneyFiles.callCount, 0);
          assert.deepEqual(
            requestStub.session.claim?.evidenceFiles,
            uploadedFiles.evidenceFiles,
          );
        });
      });
    });

    it("does not save client details when the selected case is not found", async () => {
      const selectCaseUseCase = stubInterface<SelectCaseUseCase>();
      selectCaseUseCase.execute.resolves({ status: "NOT_FOUND" });
      const adaptor = buildAdaptor(
        stubInterface<SearchCasesPort>(),
        stubInterface<ListClaimsPort>(),
        selectCaseUseCase,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      requestStub.params = { laaReference: "does-not-exist" };
      requestStub.session.claim = { searchResults: [] };

      await adaptor.selectCase(requestStub, responseStub);

      assert.equal(requestStub.session.claim.client, undefined);
      assert.equal(requestStub.session.claim.laaReference, undefined);
    });

    it("redirects to the results page with a selection error when the selected case is not found", async () => {
      const selectCaseUseCase = stubInterface<SelectCaseUseCase>();
      selectCaseUseCase.execute.resolves({ status: "NOT_FOUND" });
      const adaptor = buildAdaptor(
        stubInterface<SearchCasesPort>(),
        stubInterface<ListClaimsPort>(),
        selectCaseUseCase,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      requestStub.params = { laaReference: "does-not-exist" };
      requestStub.session.claim = { searchResults: [] };

      await adaptor.selectCase(requestStub, responseStub);

      assert.equal(responseStub.redirect.callCount, 1);
      const [redirectUrl] = responseStub.redirect.getCall(0).args;
      assert.equal(redirectUrl, "/claim/results?selectionError=true");
      assert.equal(requestStub.session.lastCompletedStepIndex, 1);
    });
  });
});
