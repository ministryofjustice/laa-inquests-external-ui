/**
 * API Handlers for MSW
 *
 * These handlers intercept outgoing HTTP requests that the Express application makes
 * to external APIs and serve mock responses.
 */

import { delay, http, HttpResponse, passthrough } from "msw";
import { extractTrackedUploadFileId } from "#tests/playwright/utils/uploads/tracked-uploads.js";

// This is a UUID that exists in the coroners_letter table in the dev database
// It can be recreated by using the /applications/upload-coroners-letter endpoint in the dev environment
const coronersLetterId = "1c84c788-23c4-49e7-a07e-6b391f09c116";

const SUBMIT_APPLICATION_DELAY_MS = 500;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/v;
const coronersLetterFileName = "test_coroners_letter.pdf";
const evidenceFileId = "2f76cf9d-a90f-4f9c-8f27-bf22312c7138";
const evidenceFileName = "test-evidence.pdf";

// Sentinel claim evidence id used in E2E tests to trigger a 404 from the
// claim evidence download endpoint.
const NOT_FOUND_EVIDENCE_ID = "00000000-0000-0000-0000-000000000404";

// As a temporary measure, until we stop using mocks for e2e tests, this is used to populate the database
const bypassCreateApplicationMocks =
  process.env.PLAYWRIGHT_BYPASS_CREATE_APPLICATION_MOCKS === "true";

// Sentinel laaReference used in E2E tests to trigger a 422 response from the claim submit endpoint.
// The GET search handler returns a mock case with this numeric laaReference when the search term is "force-422".
const FORCE_422_LAA_REFERENCE = "INQ-YYY-422";
const FORCE_REJECTED_LAA_REFERENCE = "INQ-YYY-299";
// Sentinel laaReference used in E2E tests to trigger the "cannot make a claim"
// block. The GET claims handler returns an active final bill for this reference.
const FORCE_BLOCKED_LAA_REFERENCE = "INQ-YYY-BLOCKED";
const VIRUS_FILE_NAME = "virus.pdf";
// Matches the API's virus-check rejection, whose detail is a plain string.
const VIRUS_REJECTION_BODY = { detail: "Uploaded file failed virus check" };
// Sentinel file names that make the claim evidence upload return the API's
// file-check rejection, whose detail is an object with a code.
const FILE_CHECK_REJECTIONS: Record<string, { code: string; message: string }> =
  {
    "macro-template.xlsx": {
      code: "MACROS_NOT_ALLOWED",
      message: "Macro-enabled spreadsheets are not allowed",
    },
    "mismatch-template.xlsx": {
      code: "CONTENT_MISMATCH",
      message: "File content does not match its file extension",
    },
    "mismatch-evidence.pdf": {
      code: "CONTENT_MISMATCH",
      message: "File content does not match its file extension",
    },
  };

const fileIdsDeletedByTheApp = new Set<string>();

const recordDeletedFile = (fileId: string): void => {
  fileIdsDeletedByTheApp.add(fileId);
};

export const wasFileDeleted = (fileId: string): boolean =>
  fileIdsDeletedByTheApp.has(fileId);

export const apiHandlers = [
  http.get("*/applications/public-bodies", ({ request }) => {
    const authorization = request.headers.get("authorization");
    if (authorization === "Bearer FORCE_401") {
      return new HttpResponse(null, { status: 401 });
    }
    if (authorization === "Bearer FORCE_403") {
      return new HttpResponse(null, { status: 403 });
    }
    if (authorization === "Bearer FORCE_500") {
      return new HttpResponse(null, { status: 500 });
    }
    return HttpResponse.json([
      {
        publicBodyId: "DEPARTMENT_FOR_TRANSPORT",
        publicBodyDescription: "Department for Transport",
      },
      {
        publicBodyId: "MINISTRY_OF_JUSTICE",
        publicBodyDescription: "Ministry of Justice",
      },
      {
        publicBodyId: "MINISTRY_OF_DEFENCE",
        publicBodyDescription: "Ministry of Defence",
      },
    ]);
  }),
  http.get("*/applications/provider-offices/:firmCode", ({ request }) => {
    const authorization = request.headers.get("authorization");
    if (authorization === "Bearer FORCE_401") {
      return new HttpResponse(null, { status: 401 });
    }
    if (authorization === "Bearer FORCE_403") {
      return new HttpResponse(null, { status: 403 });
    }
    if (authorization === "Bearer FORCE_500") {
      return new HttpResponse(null, { status: 500 });
    }

    if (authorization === "Bearer OFFICE_ID_RESPONSE") {
      return HttpResponse.json([
        {
          officeId: "A001B",
          address: {
            addressLine1: "1 Test Street",
            addressLine2: "Suite 2",
            townOrCity: "London",
            county: "Greater London",
            postcode: "SW1A 1AA",
          },
        },
      ]);
    }

    return HttpResponse.json([
      {
        officeId: "A001B",
        address: {
          addressLine1: "1 Test Street",
          addressLine2: "Suite 2",
          townOrCity: "London",
          county: "Greater London",
          postcode: "SW1A 1AA",
        },
      },
      {
        officeId: "A002B",
        address: {
          addressLine1: "2 Test Street",
          addressLine2: null,
          townOrCity: "Manchester",
          county: null,
          postcode: "M1A 1AA",
        },
      },
      {
        officeId: "A003B",
        address: {
          addressLine1: "3 Test Street",
          addressLine2: "Suite 4",
          townOrCity: "Leeds",
          county: "West Yorkshire",
          postcode: "LS1 1AA",
        },
      },
    ]);
  }),
  http.get("*/applications/search", ({ request }) => {
    const url = new URL(request.url);
    const laaReference = url.searchParams.get("laa_reference");

    if (laaReference === "force-ineligible") {
      return HttpResponse.json([]);
    }

    if (laaReference === "force-rejected") {
      return HttpResponse.json([
        {
          laaReference: FORCE_REJECTED_LAA_REFERENCE,
          clientFirstName: "Force",
          clientLastName: "Rejected",
          clientDateOfBirth: "01/01/2000",
          dateSubmitted: "2026-01-01T00:00:00",
          firmName: "Test Firm",
          firmCode: "123",
          overallDecision: "GRANTED",
          officeId: "0U651L",
        },
      ]);
    }

    if (laaReference === "force-422") {
      return HttpResponse.json([
        {
          laaReference: FORCE_422_LAA_REFERENCE,
          clientFirstName: "Force",
          clientLastName: "422",
          clientDateOfBirth: "01/01/2000",
          dateSubmitted: "2026-01-01T00:00:00",
          firmName: "Test Firm",
          firmCode: "123",
          overallDecision: "GRANTED",
          officeId: "0U651L",
        },
      ]);
    }

    if (laaReference === "force-blocked") {
      return HttpResponse.json([
        {
          laaReference: FORCE_BLOCKED_LAA_REFERENCE,
          clientFirstName: "Force",
          clientLastName: "Blocked",
          clientDateOfBirth: "01/01/2000",
          dateSubmitted: "2026-01-01T00:00:00",
          firmName: "Test Firm",
          firmCode: "123",
          overallDecision: "GRANTED",
          officeId: "0U651L",
        },
      ]);
    }

    if (laaReference === "INQ-YYY-001") {
      return HttpResponse.json([
        {
          laaReference: "INQ-YYY-001",
          clientFirstName: "Seed",
          clientLastName: "Provider",
          clientDateOfBirth: "01-01-1990",
          dateSubmitted: "2026-08-06T13:41:38.089Z",
          firmName: "Seed",
          firmCode: "Seed",
          overallDecision: "GRANTED",
          officeId: "0U651L",
        },
      ]);
    }

    return HttpResponse.json([]);
  }),
  http.get("*/applications/:laaReference/claims", ({ request, params }) => {
    const { laaReference } = params;
    const url = new URL(request.url);
    const assessed = url.searchParams.get("assessed") === "true";

    if (laaReference === FORCE_BLOCKED_LAA_REFERENCE && !assessed) {
      return HttpResponse.json([
        { claimTypeId: "FINAL_BILL", statusId: "SUBMITTED" },
      ]);
    }

    return HttpResponse.json([]);
  }),
  http.post(
    `${process.env.INQUESTS_API_URL}/applications/upload-coroners-letter`,
    async ({ request }) => {
      const formData = await request.formData();
      const uploaded = formData.get("file");
      const officeId = formData.get("office_id");

      if (typeof officeId !== "string" || officeId === "") {
        return HttpResponse.json(
          { detail: [{ loc: ["body", "office_id"] }] },
          { status: 422 },
        );
      }

      const trackedFileId =
        uploaded instanceof File
          ? extractTrackedUploadFileId(uploaded.name)
          : undefined;

      if (uploaded instanceof File && uploaded.name === VIRUS_FILE_NAME) {
        return HttpResponse.json(
          { errorCode: "FILE_SCAN_FOUND_VIRUS" },
          { status: 422 },
        );
      } else if (trackedFileId !== undefined && uploaded instanceof File) {
        return HttpResponse.json(
          {
            coronersLetterId: trackedFileId,
            coronersLetterFileName: uploaded.name,
          },
          { status: 201 },
        );
      } else {
        return HttpResponse.json(
          {
            coronersLetterId,
            coronersLetterFileName:
              officeId === "A002B"
                ? "test_coroners_letter_A002B.pdf"
                : coronersLetterFileName,
          },
          { status: 201 },
        );
      }
    },
  ),
  http.delete(
    `${process.env.INQUESTS_API_URL}/applications/coroners-letter/:coronersLetterId`,
    ({ params }) => {
      recordDeletedFile(String(params.coronersLetterId));
      return new HttpResponse(null, { status: 204 });
    },
  ),

  http.post(
    `${process.env.INQUESTS_API_URL}/claims/evidence`,
    async ({ request }) => {
      const formData = await request.formData();
      const uploaded = formData.get("file");
      const claimEvidenceFileName =
        uploaded instanceof File ? uploaded.name : evidenceFileName;
      const officeId = formData.get("office_id");

      if (typeof officeId !== "string" || officeId === "") {
        return HttpResponse.json(
          { detail: [{ loc: ["body", "office_id"] }] },
          { status: 422 },
        );
      }

      if (
        uploaded instanceof File &&
        (uploaded.name === VIRUS_FILE_NAME || uploaded.name === "virus.xlsx")
      ) {
        return HttpResponse.json(VIRUS_REJECTION_BODY, { status: 422 });
      }

      const fileCheckRejection =
        uploaded instanceof File
          ? FILE_CHECK_REJECTIONS[uploaded.name]
          : undefined;
      if (fileCheckRejection !== undefined) {
        return HttpResponse.json(
          { detail: fileCheckRejection },
          { status: 422 },
        );
      }

      const claimEvidenceId =
        claimEvidenceFileName === evidenceFileName
          ? evidenceFileId
          : (extractTrackedUploadFileId(claimEvidenceFileName) ??
            crypto.randomUUID());

      return HttpResponse.json(
        {
          claimEvidenceId,
          claimEvidenceFileName,
        },
        { status: 201 },
      );
    },
  ),
  http.delete(
    `${process.env.INQUESTS_API_URL}/claims/evidence/:claimEvidenceId`,
    ({ params }) => {
      recordDeletedFile(String(params.claimEvidenceId));
      return new HttpResponse(null, { status: 204 });
    },
  ),
  http.get(
    `${process.env.INQUESTS_API_URL}/claims/evidence/:evidenceId`,
    ({ request, params }) => {
      const { evidenceId } = params;

      if (evidenceId === NOT_FOUND_EVIDENCE_ID) {
        return new HttpResponse(null, { status: 404 });
      }

      const url = new URL(request.url);
      const disposition =
        url.searchParams.get("disposition") === "inline"
          ? "inline"
          : "attachment";

      return new HttpResponse("mock evidence file content", {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `${disposition}; filename="${evidenceFileName}"`,
        },
      });
    },
  ),
  http.delete(`${process.env.INQUESTS_API_URL}/claims/:claimEvidenceId`, () => {
    return new HttpResponse(null, { status: 410 });
  }),
  http.get(`${process.env.INQUESTS_API_URL}/claims/:evidenceId`, () => {
    return new HttpResponse(null, { status: 410 });
  }),
  http.post("*/applications", async ({ request }) => {
    if (bypassCreateApplicationMocks) {
      return passthrough();
    }

    const body = (await request.json()) as {
      client?: { dateOfBirth?: unknown };
      deceased?: {
        deceasedDateOfBirth?: unknown;
        deceasedDateOfDeath?: unknown;
      };
    };

    // Matches the API: dates must be YYYY-MM-DD.
    const dates = [
      body.client?.dateOfBirth,
      body.deceased?.deceasedDateOfBirth,
      body.deceased?.deceasedDateOfDeath,
    ];
    if (
      dates.some(
        (date) => typeof date !== "string" || !ISO_DATE_PATTERN.test(date),
      )
    ) {
      return HttpResponse.json(
        { errorCode: "INVALID_DATE_FORMAT" },
        { status: 422 },
      );
    }

    await delay(SUBMIT_APPLICATION_DELAY_MS);
    return HttpResponse.json(
      {
        laaReference: "INQ-YYY-123",
      },
      { status: 201 },
    );
  }),
  http.post("*/applications/*/claim", async ({ request }) => {
    const url = new URL(request.url);
    const pathParts = url.pathname.split("/");
    const laaReference = pathParts[pathParts.indexOf("applications") + 1];
    const body = (await request.json()) as {
      claimEvidenceIds?: unknown;
      claimType?: unknown;
      lastWorkingDate?: unknown;
    };

    // Matches the API: a nil bill has no evidence, every other claim type needs some.
    if (
      body.claimType !== "NIL_BILL" &&
      (!Array.isArray(body.claimEvidenceIds) ||
        body.claimEvidenceIds.length === 0)
    ) {
      return HttpResponse.json(
        { errorCode: "MISSING_CLAIM_EVIDENCE" },
        { status: 422 },
      );
    }

    if (
      body.claimType === "FINAL_BILL" &&
      typeof body.lastWorkingDate !== "string"
    ) {
      return HttpResponse.json(
        { errorCode: "MISSING_COUNSEL_DETAILS" },
        { status: 422 },
      );
    }

    if (body.claimType !== "FINAL_BILL" && body.lastWorkingDate != null) {
      return HttpResponse.json(
        { errorCode: "COUNSEL_DETAILS_NOT_ALLOWED" },
        { status: 422 },
      );
    }

    if (laaReference === FORCE_422_LAA_REFERENCE) {
      return HttpResponse.json(
        { errorCode: "NET_TOTAL_HIGHER_THAN_GROSS_TOTAL" },
        { status: 422 },
      );
    }

    if (laaReference === FORCE_REJECTED_LAA_REFERENCE) {
      return HttpResponse.json(
        {
          claimReference: "INQC-TEST-0042",
          laaReference: "INQ-YYY-299",
          claimTypeId: "PAYMENT_ON_ACCOUNT",
          statusId: "REJECTED",
          submissionDate: "2026-07-07T12:25:08.407881",
          totalProfitCostNet: 1000,
          totalProfitCostGross: 1200,
          claimantId: "test@example.com",
          poaTypeId: "PROFIT_COST",
          rejectionReasons: [
            "MAX_POA_CLAIMS_EXCEEDED",
            "CLAIM_EXCEEDS_SUBSTANTIVE_COST_LIMIT",
            "UNLISTED_REJECTION_REASON_CODE",
          ],
        },
        { status: 201 },
      );
    }

    return HttpResponse.json(
      {
        claimReference: "INQC-TEST-0042",
        laaReference: "INQ-YYY-001",
        claimTypeId: "PAYMENT_ON_ACCOUNT",
        statusId: "SUBMITTED",
        submissionDate: "2026-07-07T12:25:08.407881",
        totalProfitCostNet: 1000,
        totalProfitCostGross: 1200,
        claimantId: "test@example.com",
        poaTypeId: "PROFIT_COST",
      },
      { status: 201 },
    );
  }),
];
