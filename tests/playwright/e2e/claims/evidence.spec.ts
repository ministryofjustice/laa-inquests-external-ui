import type { Page } from "@playwright/test";
import { CLAIM_EVIDENCE_ERROR } from "#src/infrastructure/locales/constants.js";
import { test, expect } from "../../fixtures/index.js";
import { testFilenameUploadErrors } from "../../utils/upload-validation.js";
import { searchAndSelectCase } from "../../utils/claim-journey.js";
import {
  multiFileUpload,
  testContinueDuringUpload,
} from "../../utils/multi-file-upload.js";
import { copy, errorTitlePrefix } from "../../utils/copy.js";

const evidenceUpload = (page: Page) =>
  multiFileUpload(page, {
    routeBase: "/claim/evidence",
    mimeType: "application/pdf",
  });

test.describe("Claim - evidence", () => {
  test.beforeEach(async ({ page, authorizeStep }) => {
    await searchAndSelectCase(page, "INQ-YYY-001");
    await authorizeStep("/claim/evidence");
    await page.goto("/claim/evidence");
  });

  testFilenameUploadErrors(
    "test-evidence.pdf",
    "application/pdf",
    "a JPG, PNG, BMP or PDF",
    ".moj-multi-file-upload__error",
  );

  testContinueDuringUpload({
    routeBase: "/claim/evidence",
    formTestId: "evidence-form",
    nextUrl: "/claim/check-your-answers",
    fileName: "test-evidence.pdf",
    mimeType: "application/pdf",
  });

  test("keeps Continue waiting until every queued file finishes", async ({
    page,
  }) => {
    const firstStarted = Promise.withResolvers<void>();
    const secondStarted = Promise.withResolvers<void>();
    const releaseFirst = Promise.withResolvers<void>();
    const releaseSecond = Promise.withResolvers<void>();
    let uploadCount = 0;

    await page.route("**/claim/evidence/upload*", async (route) => {
      uploadCount += 1;
      if (uploadCount === 1) {
        firstStarted.resolve();
        await releaseFirst.promise;
      } else {
        secondStarted.resolve();
        await releaseSecond.promise;
      }
      await route.continue();
    });

    const form = page.getByTestId("evidence-form");
    const status = form.getByRole("status");
    const continueButton = form.getByRole("button", { name: "Continue" });

    try {
      await page.setInputFiles("#documents", [
        {
          name: "first-evidence.pdf",
          mimeType: "application/pdf",
          buffer: Buffer.from("first file"),
        },
        {
          name: "second-evidence.pdf",
          mimeType: "application/pdf",
          buffer: Buffer.from("second file"),
        },
      ]);
      await firstStarted.promise;
      await continueButton.click();
      await expect(status).toContainText("Your files are still uploading");

      releaseFirst.resolve();
      await secondStarted.promise;
      await expect(status).toContainText("Your files are still uploading");
      await continueButton.click();
      await expect(page).toHaveURL("/claim/evidence");

      const secondResponse = page.waitForResponse(
        (response) =>
          response.url().includes("/claim/evidence/upload") &&
          response.request().method() === "POST",
      );
      releaseSecond.resolve();
      expect((await secondResponse).status()).toBe(201);
      await expect(
        page.getByRole("button", { name: "Delete second-evidence.pdf" }),
      ).toBeVisible();
      await expect(status).toBeEmpty();
      await expect(page).toHaveURL("/claim/evidence");
      await continueButton.click();
      await expect(page).toHaveURL("/claim/check-your-answers");
    } finally {
      releaseFirst.resolve();
      releaseSecond.resolve();
    }
  });

  test("prevents keyboard submission while an additional evidence file uploads", async ({
    page,
  }) => {
    await evidenceUpload(page).upload("existing-evidence.pdf");

    const uploadStarted = Promise.withResolvers<void>();
    const releaseUpload = Promise.withResolvers<void>();
    await page.route("**/claim/evidence/upload*", async (route) => {
      uploadStarted.resolve();
      await releaseUpload.promise;
      await route.continue();
    });

    const form = page.getByTestId("evidence-form");
    const continueButton = form.getByRole("button", { name: "Continue" });

    try {
      await page.setInputFiles("#documents", {
        name: "additional-evidence.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("additional evidence"),
      });
      await uploadStarted.promise;
      await continueButton.focus();
      await page.keyboard.press("Enter");

      await expect(page).toHaveURL("/claim/evidence");
      await expect(form.getByRole("status")).toContainText(
        "Your files are still uploading",
      );

      releaseUpload.resolve();
      await expect(
        page.getByRole("button", { name: "Delete additional-evidence.pdf" }),
      ).toBeVisible();
      await expect(form.getByRole("status")).toBeEmpty();
      await expect(page).toHaveURL("/claim/evidence");
      await continueButton.click();
      await expect(page).toHaveURL("/claim/check-your-answers");
    } finally {
      releaseUpload.resolve();
    }
  });

  test("stays on the page and shows the upload error after a pending upload fails", async ({
    page,
  }) => {
    const uploadStarted = Promise.withResolvers<void>();
    const releaseUpload = Promise.withResolvers<void>();
    await page.route("**/claim/evidence/upload*", async (route) => {
      uploadStarted.resolve();
      await releaseUpload.promise;
      await route.continue();
    });

    const form = page.getByTestId("evidence-form");
    const status = form.getByRole("status");

    try {
      await page.setInputFiles("#documents", {
        name: "mismatch-evidence.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("spreadsheet renamed to pdf"),
      });
      await uploadStarted.promise;
      await form.getByRole("button", { name: "Continue" }).click();
      await expect(status).toContainText("Your files are still uploading");

      releaseUpload.resolve();
      await expect(page.locator(".moj-multi-file-upload__error")).toHaveText(
        "mismatch-evidence.pdf must be a JPG, PNG, BMP or PDF",
      );
      await expect(status).toBeEmpty();
      await expect(page).toHaveURL("/claim/evidence");
    } finally {
      releaseUpload.resolve();
    }
  });

  test("renders back link to total cost", async ({
    page,
    checkAccessibility,
  }) => {
    const backLink = page.getByRole("link", { name: "Back", exact: true });

    await expect(backLink).toBeVisible();
    await expect(backLink).toHaveAttribute("href", "/claim/total-cost");
    await checkAccessibility();
  });

  test("renders page heading", async ({ page }) => {
    await expect(
      page.getByRole("heading", { level: 1, name: "Upload evidence" }),
    ).toBeVisible();
  });

  test("renders upload requirements and guidance content", async ({ page }) => {
    await expect(page.getByText("You can upload:")).toBeVisible();
    await expect(page.getByText(".jpg, .png, .pdf, .bmp")).toBeVisible();
    await expect(page.getByText("10mb max")).toBeVisible();

    await expect(
      page.getByText(
        "Examples of evidence include: a court order, court attendance notes, an evidence bundle.",
      ),
    ).toBeVisible();

    await expect(
      page.getByText(
        "When uploading evidence, make sure file names match the names used in the uploaded LAA cost claim evidence template",
      ),
    ).toBeVisible();

    await expect(
      page.getByText("for help and guidance, read", { exact: false }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", {
        name: "How to complete the LAA cost claim template and submit evidence",
      }),
    ).toHaveAttribute("href", "#");

    await expect(
      page.getByText(
        "You can upload all your files at once, or one at a time.",
      ),
    ).toBeVisible();
  });

  test("renders upload new files section with MOJ multi file upload", async ({
    page,
  }) => {
    const multiFileUpload = page.locator(
      "[data-module='moj-multi-file-upload']",
    );

    await expect(multiFileUpload).toBeVisible();
    await expect(multiFileUpload).toHaveAttribute(
      "data-moj-multi-file-upload-init",
      "",
    );

    await expect(
      page
        .locator("label[for='documents']")
        .filter({ hasText: "Upload new files" }),
    ).toBeVisible();
  });

  test("renders continue button", async ({ page }) => {
    const form = page.getByTestId("evidence-form");
    const continueButton = form.getByRole("button", {
      name: copy("common.continue"),
    });

    await expect(continueButton).toBeVisible();
    await expect(continueButton).toHaveAttribute("type", "submit");
  });

  test("stays on evidence page and shows error when continue is clicked without uploads", async ({
    page,
  }) => {
    await page
      .getByTestId("evidence-form")
      .getByRole("button", { name: copy("common.continue") })
      .click();

    await expect(page).toHaveURL("/claim/evidence");
    await expect(page.locator(".govuk-error-summary")).toContainText(
      "Minimum of one evidence file required",
    );
  });

  test("clears the minimum-upload error after a successful JS upload", async ({
    page,
  }) => {
    await page
      .getByTestId("evidence-form")
      .getByRole("button", { name: copy("common.continue") })
      .click();

    await expect(page.locator(".govuk-error-summary")).toContainText(
      CLAIM_EVIDENCE_ERROR.MINIMUM_ONE_FILE_REQUIRED,
    );
    await expect(page).toHaveTitle(errorTitlePrefix());

    await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/claim/evidence/upload") &&
          r.request().method() === "POST" &&
          r.status() === 201,
      ),
      page.setInputFiles("#documents", {
        name: "test-evidence.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("fake evidence content"),
      }),
    ]);

    await expect(page.locator(".govuk-error-summary")).toHaveCount(0);
    await expect(page.locator(".govuk-form-group--error")).toHaveCount(0);
    await expect(page.locator("#documents")).not.toHaveClass(
      /govuk-file-upload--error/,
    );
    await expect(page).not.toHaveTitle(errorTitlePrefix());
  });

  test("uploads evidence using multi-file uploader", async ({ page }) => {
    const [response] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/claim/evidence/upload") &&
          r.request().method() === "POST",
      ),
      page.setInputFiles("#documents", {
        name: "test-evidence.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("fake evidence content"),
      }),
    ]);

    expect(response.status()).toBe(201);

    await page.reload();

    await expect(
      page
        .locator(".moj-multi-file-upload__message")
        .filter({ hasText: "test-evidence.pdf" })
        .first(),
    ).toBeVisible();
  });

  test("shows an invalid file type error when the API rejects the file content", async ({
    page,
    checkAccessibility,
  }) => {
    const [response] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/claim/evidence/upload") &&
          r.request().method() === "POST",
      ),
      page.setInputFiles("#documents", {
        name: "mismatch-evidence.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("spreadsheet renamed to pdf"),
      }),
    ]);

    expect(response.status()).toBe(422);
    await expect(page.locator(".moj-multi-file-upload__error")).toHaveText(
      "mismatch-evidence.pdf must be a JPG, PNG, BMP or PDF",
    );
    await checkAccessibility();
  });

  test("redirects to /claim/check-your-answers when continue is clicked with an uploaded file", async ({
    page,
  }) => {
    await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().includes("/claim/evidence/upload") &&
          response.request().method() === "POST" &&
          response.status() === 201,
      ),
      page.setInputFiles("#documents", {
        name: "test-evidence.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("fake evidence content"),
      }),
    ]);

    await page
      .getByTestId("evidence-form")
      .getByRole("button", { name: copy("common.continue") })
      .click();

    await expect(page).toHaveURL("/claim/check-your-answers");
  });

  test("deletes uploaded evidence using javascript multi-file uploader", async ({
    page,
  }) => {
    await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/claim/evidence/upload") &&
          r.request().method() === "POST" &&
          r.status() === 201,
      ),
      page.setInputFiles("#documents", {
        name: "test-evidence.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("fake evidence content"),
      }),
    ]);

    const deleteButton = page.getByRole("button", {
      name: /Delete test-evidence\.pdf/i,
    });

    const [deleteResponse] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/claim/evidence/delete") &&
          r.request().method() === "POST",
      ),
      deleteButton.click(),
    ]);

    expect(deleteResponse.status()).toBe(200);
    await expect(
      page
        .locator(".moj-multi-file-upload__message")
        .filter({ hasText: "test-evidence.pdf" }),
    ).toHaveCount(0);
  });
  test("identifies the filename when the file exceeds 10MB", async ({
    page,
    checkAccessibility,
  }) => {
    const largeBuffer = Buffer.alloc(11 * 1024 * 1024);

    await page.setInputFiles("#documents", {
      name: "test-evidence.pdf",
      mimeType: "application/pdf",
      buffer: largeBuffer,
    });

    const errorSummary = page.locator(".moj-multi-file-upload__error");
    await expect(errorSummary).toBeVisible();
    await expect(errorSummary).toHaveText(
      "test-evidence.pdf must be smaller than 10MB",
    );
    await checkAccessibility();
  });
  test("keeps a previous file's error visible after a different file uploads successfully for claims evidence uploads", async ({
    page,
  }) => {
    await page.setInputFiles("#documents", {
      name: "too-big.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.alloc(11 * 1024 * 1024),
    });
    await expect(page.locator(".moj-multi-file-upload__error")).toHaveText(
      "too-big.pdf must be smaller than 10MB",
    );

    await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/claim/evidence/upload") &&
          r.request().method() === "POST" &&
          r.status() === 201,
      ),
      page.setInputFiles("#documents", {
        name: "test-evidence.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("fake evidence content"),
      }),
    ]);

    await expect(page.locator(".moj-multi-file-upload__error")).toHaveCount(1);
  });

  test.describe("screen reader feedback when deleting with JavaScript", () => {
    test("announces the deleted file name in the polite live region", async ({
      page,
      checkAccessibility,
    }) => {
      const evidence = evidenceUpload(page);
      await evidence.upload("test-evidence.pdf");
      await expect(evidence.status()).toHaveAttribute("aria-live", "polite");
      await expect(evidence.status()).not.toContainText("deleted");

      await evidence.remove("test-evidence.pdf");

      await evidence.expectDeleteAnnounced(
        "test-evidence.pdf",
        page.locator("#documents"),
      );
      await checkAccessibility();
    });

    test("moves focus to the next delete button after deleting a file", async ({
      page,
    }) => {
      const evidence = evidenceUpload(page);
      await evidence.upload("first-evidence.pdf");
      await evidence.upload("second-evidence.pdf");

      await evidence.remove("first-evidence.pdf");

      await evidence.expectDeleteAnnounced(
        "first-evidence.pdf",
        page.getByRole("button", { name: "Delete second-evidence.pdf" }),
      );
    });

    test("moves focus to the previous delete button after deleting the last file in the list", async ({
      page,
    }) => {
      const evidence = evidenceUpload(page);
      await evidence.upload("first-evidence.pdf");
      await evidence.upload("second-evidence.pdf");

      await evidence.remove("second-evidence.pdf");

      await evidence.expectDeleteAnnounced(
        "second-evidence.pdf",
        page.getByRole("button", { name: "Delete first-evidence.pdf" }),
      );
    });

    test("moves focus to the file input after deleting the only file", async ({
      page,
    }) => {
      const evidence = evidenceUpload(page);
      await evidence.upload("test-evidence.pdf");

      await evidence.remove("test-evidence.pdf");

      await evidence.expectDeleteAnnounced(
        "test-evidence.pdf",
        page.locator("#documents"),
      );
    });

    test("announces and moves focus when deleting a file listed on page load", async ({
      page,
    }) => {
      const evidence = evidenceUpload(page);
      await evidence.upload("test-evidence.pdf");
      await page.reload();

      await evidence.remove("test-evidence.pdf");

      await evidence.expectDeleteAnnounced(
        "test-evidence.pdf",
        page.locator("#documents"),
      );
    });
  });
});
