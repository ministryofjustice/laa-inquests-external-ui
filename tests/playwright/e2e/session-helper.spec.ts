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
  goToUploadEvidence,
  goToUploadClaimCostTemplate,
  searchAndSelectCase,
  submitPoaClaimWithEvidence,
} from "../utils/claim-journey.js";

const PDF_MIME_TYPE = "application/pdf";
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
  upload: UploadJourney;
  leaveJourney: (page: Page) => Promise<void>;
}

const CORONERS_LETTER_UPLOAD: UploadJourney = {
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
};

const CLAIM_EVIDENCE_UPLOAD: UploadJourney = {
  name: "claim evidence file",
  extension: "pdf",
  goToUploadPage: goToUploadEvidence,
  uploadFile: async (page, fileName) => {
    await multiFileUpload(page, {
      routeBase: "/claim/upload-evidence",
      mimeType: PDF_MIME_TYPE,
    }).upload(fileName);
  },
};

const CLAIM_COST_TEMPLATE_UPLOAD: UploadJourney = {
  name: "claim cost template",
  extension: "xlsx",
  goToUploadPage: goToUploadClaimCostTemplate,
  uploadFile: async (page, fileName) => {
    await multiFileUpload(page, {
      routeBase: "/claim/upload-claim-cost-template",
      mimeType: XLSX_MIME_TYPE,
    }).upload(fileName);
  },
};

// The clean-up logic is shared, so each exit is tested once and the upload types are spread across them.
const JOURNEY_EXITS: JourneyExit[] = [
  {
    description: "goes to the home page",
    upload: CLAIM_COST_TEMPLATE_UPLOAD,
    leaveJourney: async (page) => {
      await page.goto("/");
    },
  },
  {
    description: "starts a new application",
    upload: CORONERS_LETTER_UPLOAD,
    leaveJourney: async (page) => {
      await page.goto("/apply/new-application");
    },
  },
  {
    description: "restarts the claim",
    upload: CLAIM_EVIDENCE_UPLOAD,
    leaveJourney: async (page) => {
      await page.goto("/claim");
    },
  },
  {
    description: "signs out",
    upload: CORONERS_LETTER_UPLOAD,
    leaveJourney: async (page) => {
      await page.request.get("/auth/logout", { maxRedirects: 0 });
    },
  },
];

test.describe("Unsubmitted uploads", () => {
  for (const { description, upload, leaveJourney } of JOURNEY_EXITS) {
    test(`deletes a ${upload.name} when the provider ${description}`, async ({
      page,
      authorizeStep,
    }) => {
      const { fileId, fileName } = createTrackedUpload(upload.extension);

      await upload.goToUploadPage(page, authorizeStep);
      await upload.uploadFile(page, fileName);
      await leaveJourney(page);

      await expectTrackedUploadDeleted(page.request, fileId);
    });
  }
});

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
  const uploadClaimCostTemplate = async (
    page: Page,
    fileName: string,
  ): Promise<void> => {
    await goToUploadClaimCostTemplate(page);
    await multiFileUpload(page, {
      routeBase: "/claim/upload-claim-cost-template",
      mimeType: XLSX_MIME_TYPE,
    }).upload(fileName);
  };

  test("a claim cost template is deleted when the claim is submitted as a payment on account, and the evidence is kept", async ({
    page,
    authorizeStep,
  }) => {
    const template = createTrackedUpload("xlsx");
    const evidence = createTrackedUpload("pdf");

    await uploadClaimCostTemplate(page, template.fileName);
    await submitPoaClaimWithEvidence(page, authorizeStep, {
      caseReference: "INQ-YYY-001",
      fileName: evidence.fileName,
    });
    await page.waitForURL("**/claim/confirmation/success");

    await expectTrackedUploadDeleted(page.request, template.fileId);
    await expectTrackedUploadKept(page.request, evidence.fileId);
  });
});

test.describe("Claim evidence uploads when the provider selects a case again", () => {
  const uploadClaimEvidence = async (
    page: Page,
    authorizeStep: AuthorizeStep,
    fileName: string,
  ): Promise<void> => {
    await goToUploadEvidence(page, authorizeStep);
    await multiFileUpload(page, {
      routeBase: "/claim/upload-evidence",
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
