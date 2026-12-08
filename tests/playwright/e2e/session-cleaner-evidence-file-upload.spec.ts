import type { Page } from "@playwright/test";
import { test, type AuthorizeStep } from "../fixtures/index.js";
import {
  coronersLetterUpload,
  multiFileUpload,
  createTrackedUpload,
  expectTrackedUploadDeleted,
  expectTrackedUploadKept,
} from "../utils/uploads/index.js";
import {
  completeApplicationUpToClientDeclaration,
  goToUploadCoronersLetter,
  submitClientDeclaration,
} from "../utils/apply-journey.js";
import {
  goToClaimEvidence,
  goToFinalBillTemplate,
  submitPoaClaimWithEvidence,
} from "../utils/claim-journey.js";

const PDF_MIME_TYPE = "application/pdf";
const XLSX_MIME_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

type JourneyName = "coroners letter" | "claim evidence" | "final bill template";

interface UploadJourney {
  name: JourneyName;
  goToUploadPage: (page: Page, authorizeStep: AuthorizeStep) => Promise<void>;
  uploadFile: (page: Page, fileName: string) => Promise<void>;
  extension: string;
}

interface JourneyExit {
  description: string;
  leaveJourney: (page: Page) => Promise<void>;
  appliesTo: JourneyName[];
}

const ALL_JOURNEYS: JourneyName[] = [
  "coroners letter",
  "claim evidence",
  "final bill template",
];
const CLAIM_JOURNEYS: JourneyName[] = ["claim evidence", "final bill template"];

const UPLOAD_JOURNEYS: UploadJourney[] = [
  {
    name: "coroners letter",
    extension: "pdf",
    goToUploadPage: goToUploadCoronersLetter,
    uploadFile: async (page, fileName) => {
      await coronersLetterUpload(page).upload({
        name: fileName,
        mimeType: PDF_MIME_TYPE,
        buffer: Buffer.from("coroners letter content"),
      });
    },
  },
  {
    name: "claim evidence",
    extension: "pdf",
    goToUploadPage: goToClaimEvidence,
    uploadFile: async (page, fileName) => {
      await multiFileUpload(page, {
        routeBase: "/claim/evidence",
        mimeType: PDF_MIME_TYPE,
      }).upload(fileName);
    },
  },
  {
    name: "final bill template",
    extension: "xlsx",
    goToUploadPage: goToFinalBillTemplate,
    uploadFile: async (page, fileName) => {
      await multiFileUpload(page, {
        routeBase: "/claim/final-bill-template",
        mimeType: XLSX_MIME_TYPE,
      }).upload(fileName);
    },
  },
];

const JOURNEY_EXITS: JourneyExit[] = [
  {
    description: "goes to the home page",
    leaveJourney: async (page) => {
      await page.goto("/");
    },
    appliesTo: ALL_JOURNEYS,
  },
  {
    description: "starts a new application",
    leaveJourney: async (page) => {
      await page.goto("/apply/new-application");
    },
    appliesTo: ALL_JOURNEYS,
  },
  {
    description: "restarts the claim",
    leaveJourney: async (page) => {
      await page.goto("/claim");
    },
    appliesTo: CLAIM_JOURNEYS,
  },
  {
    description: "signs out",
    leaveJourney: async (page) => {
      await page.request.get("/auth/logout", { maxRedirects: 0 });
    },
    appliesTo: ALL_JOURNEYS,
  },
];

for (const journey of UPLOAD_JOURNEYS) {
  test.describe(`Unsubmitted ${journey.name} uploads`, () => {
    for (const journeyExit of JOURNEY_EXITS.filter(({ appliesTo }) =>
      appliesTo.includes(journey.name),
    )) {
      test(`are deleted when the provider ${journeyExit.description}`, async ({
        page,
        authorizeStep,
      }) => {
        const { fileId, fileName } = createTrackedUpload(journey.extension);

        await journey.goToUploadPage(page, authorizeStep);
        await journey.uploadFile(page, fileName);
        await journeyExit.leaveJourney(page);

        await expectTrackedUploadDeleted(page.request, fileId);
      });
    }
  });
}

test.describe("Submitted claim evidence uploads", () => {
  test("are kept when the provider goes to the home page after submitting", async ({
    page,
    authorizeStep,
  }) => {
    const { fileId, fileName } = createTrackedUpload("pdf");

    await submitPoaClaimWithEvidence(page, authorizeStep, {
      caseReference: "INQ-YYY-001",
      fileName,
    });
    await page.waitForURL("**/claim/confirmation/success");

    await page.goto("/");

    await expectTrackedUploadKept(page.request, fileId);
  });
});

test.describe("Submitted coroners letter uploads", () => {
  test("are kept when the provider goes to the home page after submitting", async ({
    page,
  }) => {
    const { fileId, fileName } = createTrackedUpload("pdf");

    await completeApplicationUpToClientDeclaration(page, {
      name: fileName,
      mimeType: PDF_MIME_TYPE,
      buffer: Buffer.from("coroners letter content"),
    });
    await submitClientDeclaration(page);
    await page.waitForURL("**/apply/confirmation/success");

    await page.goto("/");

    await expectTrackedUploadKept(page.request, fileId);
  });
});
