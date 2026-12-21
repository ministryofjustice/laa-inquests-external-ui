import { test, expect } from "../../fixtures/index.js";
import type { Page } from "@playwright/test";
import {
  testFilenameUploadErrors,
  multiFileUpload,
  testContinueDuringUpload,
} from "../../utils/uploads/index.js";
import { goToUploadClaimCostTemplate } from "../../utils/claim-journey.js";
import {
  copy,
  errorTitlePrefix,
  escapeRegExp,
  pageTitle,
} from "../../utils/copy.js";
import { CLAIM_COST_TEMPLATE_MAX_FILE_SIZE_MB } from "#src/infrastructure/locales/constants.js";

const TEMPLATE = "pages.claim.uploadClaimCostTemplate";
const TEMPLATE_ERRORS = "forms.uploadClaimCostTemplate.errors";
const templateError = (code: string, filename: string): string =>
  copy(`${TEMPLATE_ERRORS}.${code}`, { filename });
const tooLarge = (filename: string): string =>
  copy(`${TEMPLATE_ERRORS}.FILE_TOO_LARGE`, {
    filename,
    maxSize: CLAIM_COST_TEMPLATE_MAX_FILE_SIZE_MB,
  });

const xlsxMimeType =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const templateUpload = (page: Page) =>
  multiFileUpload(page, {
    routeBase: "/claim/upload-claim-cost-template",
    mimeType: xlsxMimeType,
  });

test.describe("Claim - upload claim cost template", () => {
  test.beforeEach(async ({ page }) => {
    await goToUploadClaimCostTemplate(page);
  });

  testFilenameUploadErrors(
    "cost-template.xlsx",
    xlsxMimeType,
    TEMPLATE_ERRORS,
    ".moj-multi-file-upload__error",
  );

  testContinueDuringUpload({
    routeBase: "/claim/upload-claim-cost-template",
    formTestId: "upload-claim-cost-template-form",
    nextUrl: "/claim/upload-evidence",
    fileName: "cost-template.xlsx",
    mimeType: xlsxMimeType,
  });

  test("sets the browser tab title from the page heading", async ({ page }) => {
    await expect(page).toHaveTitle(pageTitle(copy(`${TEMPLATE}.heading`)));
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

  test("renders page heading and guidance content", async ({ page }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: copy(`${TEMPLATE}.heading`),
      }),
    ).toBeVisible();

    for (const key of ["intro", "fileFormat", "invalidCharactersWarning"]) {
      await expect(page.getByText(copy(`${TEMPLATE}.${key}`))).toBeVisible();
    }
    await expect(
      page.getByText(
        copy(`${TEMPLATE}.fileLimits`, {
          maxSize: CLAIM_COST_TEMPLATE_MAX_FILE_SIZE_MB,
        }),
      ),
    ).toBeVisible();

    for (const key of ["letters", "numbers", "spaces", "characters"]) {
      await expect(
        page.getByRole("listitem").filter({
          hasText: new RegExp(
            `^${escapeRegExp(copy(`common.fileUpload.claimEvidence.allowedCharacters.${key}`))}$`,
          ),
        }),
      ).toBeVisible();
    }

    await expect(page.locator(".govuk-warning-text")).toContainText(
      copy(`${TEMPLATE}.rejectionWarning`),
    );

    await expect(page.locator("#documents")).toHaveAttribute("accept", ".xlsx");
  });

  test("renders the upload section with MOJ multi file upload", async ({
    page,
  }) => {
    const multiFileUpload = page.locator(
      '[data-module="moj-multi-file-upload"]',
    );

    await expect(multiFileUpload).toBeVisible();

    await expect(
      page
        .locator("label[for='documents']")
        .filter({ hasText: copy(`${TEMPLATE}.uploadLabel`) }),
    ).toBeVisible();
  });

  test("shows the uploaded files guidance until a file is uploaded, and again once it is deleted", async ({
    page,
  }) => {
    const uploadedFilesHeading = page.getByRole("heading", {
      level: 2,
      name: copy("common.fileUpload.claimEvidence.uploadedFiles.heading"),
    });
    const guidance = page.getByText(
      copy("common.fileUpload.claimEvidence.uploadedFiles.placeholder"),
    );

    await expect(uploadedFilesHeading).toHaveCount(1);
    await expect(guidance).toBeVisible();

    await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/claim/upload-claim-cost-template/upload") &&
          r.request().method() === "POST" &&
          r.status() === 201,
      ),
      page.setInputFiles("#documents", {
        name: "cost-template.xlsx",
        mimeType: xlsxMimeType,
        buffer: Buffer.from("fake spreadsheet content"),
      }),
    ]);

    await expect(guidance).toBeHidden();
    await expect(uploadedFilesHeading).toHaveCount(1);

    await page.reload();

    await expect(guidance).toBeHidden();
    await expect(uploadedFilesHeading).toHaveCount(1);

    await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/claim/upload-claim-cost-template/delete") &&
          r.request().method() === "POST" &&
          r.status() === 200,
      ),
      page.getByRole("button", { name: /Delete cost-template\.xlsx/i }).click(),
    ]);

    await expect(guidance).toBeVisible();
    await expect(uploadedFilesHeading).toHaveCount(1);
  });

  test("renders continue button", async ({ page }) => {
    const form = page.getByTestId("upload-claim-cost-template-form");
    const continueButton = form.getByRole("button", {
      name: copy("common.continue"),
    });

    await expect(continueButton).toBeVisible();
    await expect(continueButton).toHaveAttribute("type", "submit");
  });

  test("stays on claim cost template page and shows error when continue is clicked without an upload", async ({
    page,
  }) => {
    await page
      .getByTestId("upload-claim-cost-template-form")
      .getByRole("button", { name: copy("common.continue") })
      .click();

    await expect(page).toHaveURL("/claim/upload-claim-cost-template");
    await expect(page.locator(".govuk-error-summary")).toContainText(
      copy(`${TEMPLATE_ERRORS}.FILE_REQUIRED`),
    );
  });

  test("clears the file-required error after a successful JS upload", async ({
    page,
  }) => {
    await page
      .getByTestId("upload-claim-cost-template-form")
      .getByRole("button", { name: copy("common.continue") })
      .click();

    await expect(page.locator(".govuk-error-summary")).toContainText(
      copy(`${TEMPLATE_ERRORS}.FILE_REQUIRED`),
    );
    await expect(page).toHaveTitle(errorTitlePrefix());

    await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/claim/upload-claim-cost-template/upload") &&
          r.request().method() === "POST" &&
          r.status() === 201,
      ),
      page.setInputFiles("#documents", {
        name: "cost-template.xlsx",
        mimeType: xlsxMimeType,
        buffer: Buffer.from("fake spreadsheet content"),
      }),
    ]);

    await expect(page.locator(".govuk-error-summary")).toHaveCount(0);
    await expect(page.locator(".govuk-form-group--error")).toHaveCount(0);
    await expect(page.locator("#documents")).not.toHaveClass(
      /govuk-file-upload--error/,
    );
    await expect(page).not.toHaveTitle(errorTitlePrefix());
  });

  test("uploads the template using the multi-file uploader", async ({
    page,
  }) => {
    const [response] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/claim/upload-claim-cost-template/upload") &&
          r.request().method() === "POST",
      ),
      page.setInputFiles("#documents", {
        name: "cost-template.xlsx",
        mimeType: xlsxMimeType,
        buffer: Buffer.from("fake spreadsheet content"),
      }),
    ]);

    expect(response.status()).toBe(201);

    await page.reload();

    await expect(
      page
        .locator(".moj-multi-file-upload__message")
        .filter({ hasText: "cost-template.xlsx" })
        .first(),
    ).toBeVisible();
  });

  test("keeps the upload input visible but rejects a second file after reloading", async ({
    page,
  }) => {
    await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/claim/upload-claim-cost-template/upload") &&
          r.request().method() === "POST" &&
          r.status() === 201,
      ),
      page.setInputFiles("#documents", {
        name: "cost-template.xlsx",
        mimeType: xlsxMimeType,
        buffer: Buffer.from("fake spreadsheet content"),
      }),
    ]);

    await page.reload();

    await expect(page.locator("#documents")).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Delete cost-template\.xlsx/i }),
    ).toBeVisible();

    const [uploadResponse] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/claim/upload-claim-cost-template/upload") &&
          r.request().method() === "POST",
      ),
      page.setInputFiles("#documents", {
        name: "second-cost-template.xlsx",
        mimeType: xlsxMimeType,
        buffer: Buffer.from("another fake spreadsheet content"),
      }),
    ]);

    expect(uploadResponse.status()).not.toBe(201);
    await expect(
      page.locator(".moj-multi-file-upload__error").last(),
    ).toContainText(copy(`${TEMPLATE_ERRORS}.ONLY_ONE_FILE_ALLOWED`));
  });

  test("redirects to /claim/upload-evidence when continue is clicked with an uploaded file", async ({
    page,
  }) => {
    await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().includes("/claim/upload-claim-cost-template/upload") &&
          response.request().method() === "POST" &&
          response.status() === 201,
      ),
      page.setInputFiles("#documents", {
        name: "cost-template.xlsx",
        mimeType: xlsxMimeType,
        buffer: Buffer.from("fake spreadsheet content"),
      }),
    ]);

    await page
      .getByTestId("upload-claim-cost-template-form")
      .getByRole("button", { name: copy("common.continue") })
      .click();

    await expect(page).toHaveURL("/claim/upload-evidence");
  });

  test("deletes the uploaded template and shows the upload input again", async ({
    page,
  }) => {
    await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/claim/upload-claim-cost-template/upload") &&
          r.request().method() === "POST" &&
          r.status() === 201,
      ),
      page.setInputFiles("#documents", {
        name: "cost-template.xlsx",
        mimeType: xlsxMimeType,
        buffer: Buffer.from("fake spreadsheet content"),
      }),
    ]);

    const deleteButton = page.getByRole("button", {
      name: /Delete cost-template\.xlsx/i,
    });

    const [deleteResponse] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/claim/upload-claim-cost-template/delete") &&
          r.request().method() === "POST",
      ),
      deleteButton.click(),
    ]);

    expect(deleteResponse.status()).toBe(200);
    await expect(
      page
        .locator(".moj-multi-file-upload__message")
        .filter({ hasText: "cost-template.xlsx" }),
    ).toHaveCount(0);
    await expect(page.locator("#documents")).toBeVisible();
    await templateUpload(page).expectDeleteAnnounced(
      "cost-template.xlsx",
      page.locator("#documents"),
    );
  });

  test("deletes the uploaded template using AJAX after reloading the page", async ({
    page,
  }) => {
    await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/claim/upload-claim-cost-template/upload") &&
          r.request().method() === "POST" &&
          r.status() === 201,
      ),
      page.setInputFiles("#documents", {
        name: "cost-template.xlsx",
        mimeType: xlsxMimeType,
        buffer: Buffer.from("fake spreadsheet content"),
      }),
    ]);

    await page.reload();

    const deleteButton = page.getByRole("button", {
      name: /Delete cost-template\.xlsx/i,
    });

    const [deleteResponse] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/claim/upload-claim-cost-template/delete") &&
          r.request().method() === "POST",
      ),
      deleteButton.click(),
    ]);

    expect(deleteResponse.status()).toBe(200);
    await expect(
      page
        .locator(".moj-multi-file-upload__message")
        .filter({ hasText: "cost-template.xlsx" }),
    ).toHaveCount(0);
    await expect(page.locator("#documents")).toBeVisible();
    await templateUpload(page).expectDeleteAnnounced(
      "cost-template.xlsx",
      page.locator("#documents"),
    );
  });

  test("announces the deleted template", async ({
    page,
    checkAccessibility,
  }) => {
    const template = templateUpload(page);
    await template.upload("cost-template.xlsx");
    await expect(template.status()).toHaveAttribute("aria-live", "polite");
    await expect(template.status()).not.toContainText("deleted");

    await template.remove("cost-template.xlsx");

    await template.expectDeleteAnnounced(
      "cost-template.xlsx",
      page.locator("#documents"),
    );
    await checkAccessibility();
  });

  test("shows an error when uploading a second file while one is already uploaded", async ({
    page,
  }) => {
    await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/claim/upload-claim-cost-template/upload") &&
          r.request().method() === "POST" &&
          r.status() === 201,
      ),
      page.setInputFiles("#documents", {
        name: "cost-template.xlsx",
        mimeType: xlsxMimeType,
        buffer: Buffer.from("fake spreadsheet content"),
      }),
    ]);

    const [uploadResponse] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/claim/upload-claim-cost-template/upload") &&
          r.request().method() === "POST",
      ),
      page.setInputFiles("#documents", {
        name: "second-cost-template.xlsx",
        mimeType: xlsxMimeType,
        buffer: Buffer.from("another fake spreadsheet content"),
      }),
    ]);

    expect(uploadResponse.status()).not.toBe(201);
    await expect(
      page.locator(".moj-multi-file-upload__error").last(),
    ).toContainText(copy(`${TEMPLATE_ERRORS}.ONLY_ONE_FILE_ALLOWED`));
  });
  test("identifies the filename when the file exceeds 10MB", async ({
    page,
    checkAccessibility,
  }) => {
    const largeBuffer = Buffer.alloc(11 * 1024 * 1024);

    await page.setInputFiles("#documents", {
      name: "cost-template.xlsx",
      mimeType: xlsxMimeType,
      buffer: largeBuffer,
    });

    const errorSummary = page.locator(".moj-multi-file-upload__error");
    await expect(errorSummary).toBeVisible();
    await expect(errorSummary).toHaveText(tooLarge("cost-template.xlsx"));
    await checkAccessibility();
  });

  test("rejects a legacy .xls spreadsheet before uploading it", async ({
    page,
    checkAccessibility,
  }) => {
    const [response] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/claim/upload-claim-cost-template/upload") &&
          r.request().method() === "POST",
      ),
      page.setInputFiles("#documents", {
        name: "cost-template.xls",
        mimeType: "application/vnd.ms-excel",
        buffer: Buffer.from("legacy spreadsheet content"),
      }),
    ]);

    expect(response.status()).toBe(422);
    await expect(page.locator(".moj-multi-file-upload__error")).toHaveText(
      templateError("INVALID_FILE_TYPE", "cost-template.xls"),
    );
    await checkAccessibility();
  });

  test("shows a macro error when the API rejects a macro-enabled spreadsheet", async ({
    page,
    checkAccessibility,
  }) => {
    const [response] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/claim/upload-claim-cost-template/upload") &&
          r.request().method() === "POST",
      ),
      page.setInputFiles("#documents", {
        name: "macro-template.xlsx",
        mimeType: xlsxMimeType,
        buffer: Buffer.from("macro spreadsheet content"),
      }),
    ]);

    expect(response.status()).toBe(422);
    await expect(page.locator(".moj-multi-file-upload__error")).toHaveText(
      templateError("MACROS_NOT_ALLOWED", "macro-template.xlsx"),
    );
    await checkAccessibility();
  });

  test("shows an invalid file type error when the API rejects the file content", async ({
    page,
  }) => {
    const [response] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/claim/upload-claim-cost-template/upload") &&
          r.request().method() === "POST",
      ),
      page.setInputFiles("#documents", {
        name: "mismatch-template.xlsx",
        mimeType: xlsxMimeType,
        buffer: Buffer.from("not really a spreadsheet"),
      }),
    ]);

    expect(response.status()).toBe(422);
    await expect(page.locator(".moj-multi-file-upload__error")).toHaveText(
      templateError("INVALID_FILE_TYPE", "mismatch-template.xlsx"),
    );
  });

  test("clears a previous invalid-file-type error row when a valid file is uploaded next", async ({
    page,
  }) => {
    const [rejected] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/claim/upload-claim-cost-template/upload") &&
          r.request().method() === "POST",
      ),
      page.setInputFiles("#documents", {
        name: "mismatch-template.xlsx",
        mimeType: xlsxMimeType,
        buffer: Buffer.from("not really a spreadsheet"),
      }),
    ]);
    expect(rejected.status()).toBe(422);
    await expect(page.locator(".moj-multi-file-upload__error")).toHaveText(
      templateError("INVALID_FILE_TYPE", "mismatch-template.xlsx"),
    );

    const [accepted] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/claim/upload-claim-cost-template/upload") &&
          r.request().method() === "POST" &&
          r.status() === 201,
      ),
      page.setInputFiles("#documents", {
        name: "cost-template.xlsx",
        mimeType: xlsxMimeType,
        buffer: Buffer.from("fake spreadsheet content"),
      }),
    ]);
    expect(accepted.status()).toBe(201);

    await expect(page.locator(".moj-multi-file-upload__error")).toHaveCount(0);
    await expect(
      page
        .locator(".moj-multi-file-upload__message")
        .filter({ hasText: "cost-template.xlsx" }),
    ).toBeVisible();
  });

  test("clears a previous client-side too-large error row on the next attempt", async ({
    page,
  }) => {
    await page.setInputFiles("#documents", {
      name: "cost-template.xlsx",
      mimeType: xlsxMimeType,
      buffer: Buffer.alloc(11 * 1024 * 1024),
    });
    await expect(page.locator(".moj-multi-file-upload__error")).toHaveText(
      tooLarge("cost-template.xlsx"),
    );

    await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/claim/upload-claim-cost-template/upload") &&
          r.request().method() === "POST" &&
          r.status() === 201,
      ),
      page.setInputFiles("#documents", {
        name: "cost-template.xlsx",
        mimeType: xlsxMimeType,
        buffer: Buffer.from("fake spreadsheet content"),
      }),
    ]);

    await expect(page.locator(".moj-multi-file-upload__error")).toHaveCount(0);
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("shows a macro error in the error summary when the API rejects a macro-enabled spreadsheet", async ({
      page,
    }) => {
      await page.setInputFiles("#documents", {
        name: "macro-template.xlsx",
        mimeType: xlsxMimeType,
        buffer: Buffer.from("macro spreadsheet content"),
      });
      const [response] = await Promise.all([
        page.waitForResponse(
          (r) =>
            r.url().includes("/claim/upload-claim-cost-template/upload") &&
            r.request().method() === "POST",
        ),
        page
          .getByRole("button", {
            name: copy("common.fileUpload.claimEvidence.uploadFileButton"),
            exact: true,
          })
          .click(),
      ]);

      expect(response.status()).toBe(400);
      await expect(page.locator(".govuk-error-summary")).toContainText(
        templateError("MACROS_NOT_ALLOWED", "macro-template.xlsx"),
      );
    });
  });
});
