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
  changeFinalBillToNilBill,
  goToClaimEvidence,
  goToFinalBillTemplate,
  searchAndSelectCase,
  submitClaimFromCheckYourAnswers,
  submitPoaClaimWithEvidence,
} from "../utils/claim-journey.js";

const PDF_MIME_TYPE = "application/pdf";
const CLAIM_CASE_REFERENCE = "INQ-YYY-001";
const DIFFERENT_CASE_SEARCH_TERM = "force-rejected";
const XLSX_MIME_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

interface UploadJourney {
  name: string;
  goToUploadPage: (page: Page, authorizeStep: AuthorizeStep) => Promise<void>;
  uploadFile: (page: Page, fileName: string) => Promise<void>;
  extension: string;
}

interface JourneyExit {
  description: string;
  leaveJourney: (page: Page) => Promise<void>;
}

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
  },
  {
    description: "starts a new application",
    leaveJourney: async (page) => {
      await page.goto("/apply/new-application");
    },
  },
  {
    description: "restarts the claim",
    leaveJourney: async (page) => {
      await page.goto("/claim");
    },
  },
  {
    description: "signs out",
    leaveJourney: async (page) => {
      await page.request.get("/auth/logout", { maxRedirects: 0 });
    },
  },
];

for (const journey of UPLOAD_JOURNEYS) {
  test.describe(`Unsubmitted ${journey.name} uploads`, () => {
    for (const journeyExit of JOURNEY_EXITS) {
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

test.describe("Claim uploads that are not part of the submitted claim", () => {
  const uploadFinalBillTemplate = async (
    page: Page,
    fileName: string,
  ): Promise<void> => {
    await goToFinalBillTemplate(page);
    await multiFileUpload(page, {
      routeBase: "/claim/final-bill-template",
      mimeType: XLSX_MIME_TYPE,
    }).upload(fileName);
  };

  test("a final bill template is deleted when the claim is submitted as a payment on account, and the evidence is kept", async ({
    page,
    authorizeStep,
  }) => {
    const template = createTrackedUpload("xlsx");
    const evidence = createTrackedUpload("pdf");

    await uploadFinalBillTemplate(page, template.fileName);
    await submitPoaClaimWithEvidence(page, authorizeStep, {
      caseReference: "INQ-YYY-001",
      fileName: evidence.fileName,
    });
    await page.waitForURL("**/claim/confirmation/success");

    await expectTrackedUploadDeleted(page.request, template.fileId);
    await expectTrackedUploadKept(page.request, evidence.fileId);
  });

  test("a final bill template is deleted when the claim is submitted as a nil bill", async ({
    page,
    authorizeStep,
  }) => {
    const template = createTrackedUpload("xlsx");

    await uploadFinalBillTemplate(page, template.fileName);
    await changeFinalBillToNilBill(page, authorizeStep);
    await submitClaimFromCheckYourAnswers(page, authorizeStep);
    await page.waitForURL("**/claim/confirmation/success");

    await expectTrackedUploadDeleted(page.request, template.fileId);
  });
});

test.describe("Claim evidence uploads when the provider selects a case again", () => {
  const uploadClaimEvidence = async (
    page: Page,
    authorizeStep: AuthorizeStep,
    fileName: string,
  ): Promise<void> => {
    await goToClaimEvidence(page, authorizeStep);
    await multiFileUpload(page, {
      routeBase: "/claim/evidence",
      mimeType: PDF_MIME_TYPE,
    }).upload(fileName);
  };

  test("are deleted when a different case is selected", async ({
    page,
    authorizeStep,
  }) => {
    const { fileId, fileName } = createTrackedUpload("pdf");

    await uploadClaimEvidence(page, authorizeStep, fileName);
    await searchAndSelectCase(page, DIFFERENT_CASE_SEARCH_TERM);

    await expectTrackedUploadDeleted(page.request, fileId);
  });

  test("are kept when the same case is selected again", async ({
    page,
    authorizeStep,
  }) => {
    const { fileId, fileName } = createTrackedUpload("pdf");

    await uploadClaimEvidence(page, authorizeStep, fileName);
    await searchAndSelectCase(page, CLAIM_CASE_REFERENCE);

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
