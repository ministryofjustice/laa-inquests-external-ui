import type { Page } from "@playwright/test";
import { CLAIM_EVIDENCE_MAX_FILE_SIZE_MB } from "#src/infrastructure/locales/constants.js";
import { test, expect } from "../../fixtures/index.js";
import {
  testFilenameUploadErrors,
  multiFileUpload,
  testContinueDuringUpload,
} from "../../utils/uploads/index.js";
import { goToClaimEvidence } from "../../utils/claim-journey.js";
import { copy, errorTitlePrefix, pageTitle } from "../../utils/copy.js";
import {
  createTrackedUpload,
  expectTrackedUploadDeleted,
} from "../../utils/uploads/tracked-uploads.js";

const EVIDENCE = "pages.claim.evidence";
const UPLOAD = "pages.claim.upload";
const EVIDENCE_ERRORS = "forms.claimEvidence.errors";
const tooLarge = (filename: string): string =>
  copy(`${EVIDENCE_ERRORS}.FILE_TOO_LARGE`, {
    filename,
    maxSize: CLAIM_EVIDENCE_MAX_FILE_SIZE_MB,
  });

const evidenceUpload = (page: Page) =>
  multiFileUpload(page, {
    routeBase: "/claim/evidence",
    mimeType: "application/pdf",
  });

test.describe("Claim - evidence", () => {
  test.beforeEach(async ({ page, authorizeStep }) => {
    await goToClaimEvidence(page, authorizeStep);
  });

  testFilenameUploadErrors(
    "test-evidence.pdf",
    "application/pdf",
    EVIDENCE_ERRORS,
    ".moj-multi-file-upload__error",
  );

  testContinueDuringUpload({
    routeBase: "/claim/evidence",
    formTestId: "evidence-form",
    nextUrl: "/claim/check-your-answers",
    fileName: "test-evidence.pdf",
    mimeType: "application/pdf",
  });

  test("groups upload results below the upload field", async ({
    page,
    checkAccessibility,
  }) => {
    const uploaded = page.getByTestId("uploaded-files");
    const unsuccessful = page.getByTestId("unsuccessful-files");
    const upload = evidenceUpload(page);
    await expect(uploaded).toBeHidden();
    await expect(unsuccessful).toBeHidden();

    await page.setInputFiles("#documents", {
      name: "too-big.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.alloc(11 * 1024 * 1024),
    });
    await expect(unsuccessful).toContainText(tooLarge("too-big.pdf"));
    await expect(uploaded).toBeHidden();

    await upload.upload("test-evidence.pdf");
    await page.setInputFiles("#documents", {
      name: "mismatch-evidence.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("file the API rejects"),
    });
    await expect(unsuccessful).toContainText(
      copy(`${EVIDENCE_ERRORS}.INVALID_FILE_TYPE`, {
        filename: "mismatch-evidence.pdf",
      }),
    );

    await expect(
      uploaded.getByRole("heading", {
        level: 3,
        name: copy(`${UPLOAD}.uploadedFiles`),
      }),
    ).toBeVisible();
    await expect(
      unsuccessful.getByRole("heading", {
        level: 3,
        name: copy(`${UPLOAD}.unsuccessfulFiles`),
      }),
    ).toBeVisible();
    await expect(uploaded).toContainText("test-evidence.pdf");
    await expect(uploaded.locator(".moj-multi-file-upload__error")).toHaveCount(
      0,
    );
    await expect(unsuccessful).not.toContainText("test-evidence.pdf");
    const ordered = await page
      .locator(".moj-multi-file-upload")
      .evaluate((root) => {
        const uploadField = root.querySelector(
          ".moj-multi-file-upload__dropzone",
        );
        const success = root.querySelector('[data-testid="uploaded-files"]');
        const failure = root.querySelector(
          '[data-testid="unsuccessful-files"]',
        );
        return (
          uploadField !== null &&
          success !== null &&
          failure !== null &&
          Boolean(
            uploadField.compareDocumentPosition(success) &
            Node.DOCUMENT_POSITION_FOLLOWING,
          ) &&
          Boolean(
            success.compareDocumentPosition(failure) &
            Node.DOCUMENT_POSITION_FOLLOWING,
          )
        );
      });
    expect(ordered).toBe(true);
    await checkAccessibility();

    await upload.remove("test-evidence.pdf");
    await expect(uploaded).toBeHidden();
    await expect(unsuccessful).toContainText(tooLarge("too-big.pdf"));

    await upload.upload("test-evidence.pdf");
    await page.reload();
    await expect(uploaded).toContainText("test-evidence.pdf");
    await expect(unsuccessful).toBeHidden();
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
        copy(`${EVIDENCE_ERRORS}.INVALID_FILE_TYPE`),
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
    const backLink = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });

    await expect(backLink).toBeVisible();
    await expect(backLink).toHaveAttribute("href", "/claim/total-cost");
    await checkAccessibility();
  });

  test("renders page heading", async ({ page }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: copy(`${EVIDENCE}.heading`),
      }),
    ).toBeVisible();
  });

  test("sets the browser tab title from the page heading", async ({ page }) => {
    await expect(page).toHaveTitle(pageTitle(copy(`${EVIDENCE}.heading`)));
  });

  test("renders upload requirements and guidance content", async ({ page }) => {
    await expect(page.getByText(copy(`${UPLOAD}.canUpload`))).toBeVisible();
    await expect(page.getByText(copy(`${EVIDENCE}.fileTypes`))).toBeVisible();
    await expect(
      page.getByText(
        copy(`${UPLOAD}.maxSize`, { maxSize: CLAIM_EVIDENCE_MAX_FILE_SIZE_MB }),
      ),
    ).toBeVisible();

    await expect(page.getByText(copy(`${EVIDENCE}.examples`))).toBeVisible();

    await expect(
      page.getByText(copy(`${EVIDENCE}.fileNameMatch`)),
    ).toBeVisible();

    await expect(
      page.getByText(
        copy(`${EVIDENCE}.help`, { link: copy(`${UPLOAD}.guidanceLinkText`) }),
      ),
    ).toBeVisible();
    await expect(
      page.getByRole("link", {
        name: copy(`${UPLOAD}.guidanceLinkText`),
      }),
    ).toHaveAttribute("href", "#");

    await expect(page.getByText(copy(`${EVIDENCE}.uploadAll`))).toBeVisible();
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
        .filter({ hasText: copy(`${UPLOAD}.uploadNewFiles`) }),
    ).toBeVisible();
  });

  test("renders the drop zone texts the upload script adds", async ({
    page,
  }) => {
    const dropzone = page.locator(".moj-multi-file-upload__upload");

    await expect(dropzone).toContainText(
      copy("common.fileUpload.dropzoneHint"),
    );
    await expect(
      dropzone.getByText(copy("common.fileUpload.dropzoneButton"), {
        exact: true,
      }),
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
    checkAccessibility,
  }) => {
    await page
      .getByTestId("evidence-form")
      .getByRole("button", { name: copy("common.continue") })
      .click();

    await expect(page).toHaveURL("/claim/evidence");
    const expectedError = copy(`${EVIDENCE_ERRORS}.MINIMUM_ONE_FILE_REQUIRED`);
    await expect(page.getByRole("link", { name: expectedError })).toBeVisible();
    await expect(page.locator("#documents-error")).toContainText(expectedError);
    await checkAccessibility();
  });

  test("clears the minimum-upload error after a successful JS upload", async ({
    page,
  }) => {
    await page
      .getByTestId("evidence-form")
      .getByRole("button", { name: copy("common.continue") })
      .click();

    await expect(page.locator(".govuk-error-summary")).toContainText(
      copy(`${EVIDENCE_ERRORS}.MINIMUM_ONE_FILE_REQUIRED`),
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
    const uploadError = page.locator(".moj-multi-file-upload__error");
    await expect(uploadError).toHaveText(
      copy(`${EVIDENCE_ERRORS}.INVALID_FILE_TYPE`, {
        filename: "mismatch-evidence.pdf",
      }),
    );
    await expect(uploadError).not.toContainText("mismatch-evidence.pdf");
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
    const { fileId, fileName } = createTrackedUpload("pdf");
    await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/claim/evidence/upload") &&
          r.request().method() === "POST" &&
          r.status() === 201,
      ),
      page.setInputFiles("#documents", {
        name: fileName,
        mimeType: "application/pdf",
        buffer: Buffer.from("fake evidence content"),
      }),
    ]);

    const deleteButton = page.getByRole("button", {
      name: `${copy("common.delete")} ${fileName}`,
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
    await expectTrackedUploadDeleted(page.request, fileId);
    await expect(
      page
        .locator(".moj-multi-file-upload__message")
        .filter({ hasText: fileName }),
    ).toHaveCount(0);
  });
  test("does not include the filename when the file is too large", async ({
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
    await expect(errorSummary).toHaveText(tooLarge("test-evidence.pdf"));
    await expect(errorSummary).not.toContainText("test-evidence.pdf");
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
      tooLarge("too-big.pdf"),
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
        page.getByRole("button", {
          name: `${copy("common.delete")} second-evidence.pdf`,
        }),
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
        page.getByRole("button", {
          name: `${copy("common.delete")} first-evidence.pdf`,
        }),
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

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("shows an error when upload is clicked without choosing a file", async ({
      page,
    }) => {
      await page
        .getByRole("button", {
          name: copy(`${UPLOAD}.uploadFileButton`),
          exact: true,
        })
        .click();

      const expectedError = copy(`${EVIDENCE_ERRORS}.NO_FILE_CHOSEN`);
      await expect(page).toHaveURL("/claim/evidence/upload");
      await expect(
        page.getByRole("link", { name: expectedError }),
      ).toBeVisible();
      await expect(page.locator("#documents-error")).toContainText(
        expectedError,
      );
    });
  });
});
