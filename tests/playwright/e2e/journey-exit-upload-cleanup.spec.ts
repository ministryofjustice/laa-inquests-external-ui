import type { Page } from "@playwright/test";
import { test } from "../fixtures/index.js";
import { coronersLetterUpload } from "../utils/coroners-letter-upload.js";
import { multiFileUpload } from "../utils/multi-file-upload.js";
import {
  goToFinalBillTemplate,
  searchAndSelectCase,
} from "../utils/claim-journey.js";
import {
  createIsolatedUpload,
  expectUploadDeleted,
  expectUploadKept,
} from "../utils/isolated-uploads.js";

const PDF_MIME_TYPE = "application/pdf";
const XLSX_MIME_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const IDLE_TIMEOUT_SECONDS = 1;
const MILLISECONDS_IN_A_SECOND = 1000;

type JourneyName = "coroners letter" | "claim evidence" | "final bill template";

interface UploadJourney {
  name: JourneyName;
  goToUploadPage: (
    page: Page,
    authorizeStep: (pageUrl: string) => Promise<void>,
  ) => Promise<void>;
  uploadFile: (page: Page, fileName: string) => Promise<void>;
  extension: string;
}

interface JourneyExit {
  description: string;
  leaveJourney: (page: Page) => Promise<void>;
  appliesTo: JourneyName[];
  // IDDS-529: set to true as each exit point is wired up (CP6, CP7).
  isWired: boolean;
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
    goToUploadPage: async (page, authorizeStep) => {
      await page.goto("/apply/office-accounts");
      await page.getByRole("radio").first().check();
      await page.getByRole("button", { name: "Continue" }).click();
      await page.waitForURL("**/apply/client-details/name-and-dob");
      await authorizeStep("/apply/upload-coroners-letter");
      await page.goto("/apply/upload-coroners-letter");
    },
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
    goToUploadPage: async (page, authorizeStep) => {
      await searchAndSelectCase(page, "INQ-YYY-001");
      await authorizeStep("/claim/evidence");
      await page.goto("/claim/evidence");
    },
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
    goToUploadPage: async (page) => {
      await goToFinalBillTemplate(page);
    },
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
    isWired: false,
  },
  {
    description: "starts a new application",
    leaveJourney: async (page) => {
      await page.goto("/apply/new-application");
    },
    appliesTo: ALL_JOURNEYS,
    isWired: false,
  },
  {
    description: "restarts the claim",
    leaveJourney: async (page) => {
      await page.goto("/claim");
    },
    appliesTo: CLAIM_JOURNEYS,
    isWired: false,
  },
  {
    description: "signs out",
    leaveJourney: async (page) => {
      await page.request.get("/auth/logout", { maxRedirects: 0 });
    },
    appliesTo: ALL_JOURNEYS,
    isWired: false,
  },
  {
    description: "is signed out after being idle",
    leaveJourney: async (page) => {
      // Re-seeding the session lifetime keeps the journey data but shortens the idle timeout.
      await page.request.get(
        `/auth/test-login?idleSeconds=${IDLE_TIMEOUT_SECONDS}`,
        { maxRedirects: 0 },
      );
      await page.waitForTimeout(
        (IDLE_TIMEOUT_SECONDS + 1) * MILLISECONDS_IN_A_SECOND,
      );
      await page.request.get("/", { maxRedirects: 0 });
    },
    appliesTo: ALL_JOURNEYS,
    isWired: false,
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
        test.fail(
          !journeyExit.isWired,
          "IDDS-529: exit point not wired up to discard uploads yet",
        );
        const { fileId, fileName } = createIsolatedUpload(journey.extension);

        await journey.goToUploadPage(page, authorizeStep);
        await journey.uploadFile(page, fileName);
        await journeyExit.leaveJourney(page);

        await expectUploadDeleted(page.request, fileId);
      });
    }
  });
}

test.describe("Submitted claim evidence uploads", () => {
  test("are kept when the provider goes to the home page after submitting", async ({
    page,
    authorizeStep,
  }) => {
    const { fileId, fileName } = createIsolatedUpload("pdf");

    await searchAndSelectCase(page, "INQ-YYY-001");
    await page.getByLabel("Payment on account (POA)").check();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.waitForURL("**/claim/subtype");
    await page.getByLabel("Profit cost").check();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.waitForURL("**/claim/total-cost");
    await authorizeStep("/claim/evidence");
    await page.goto("/claim/evidence");
    await multiFileUpload(page, {
      routeBase: "/claim/evidence",
      mimeType: PDF_MIME_TYPE,
    }).upload(fileName);
    await authorizeStep("/claim/check-your-answers");
    await page.goto("/claim/check-your-answers");
    await page
      .getByTestId("confirm-and-submit-form")
      .getByRole("button", { name: "Finish and submit claim" })
      .click();
    await page.waitForURL("**/claim/confirmation/success");

    await page.goto("/");

    await expectUploadKept(page.request, fileId);
  });
});
