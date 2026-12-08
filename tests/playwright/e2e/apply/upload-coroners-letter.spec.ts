import { test, expect } from "../../fixtures/index.js";
import { testFilenameUploadErrors } from "../../utils/upload-validation.js";
import {
  copy,
  copyGroup,
  errorTitlePrefix,
  pageTitle,
} from "../../utils/copy.js";
import { coronersLetterUpload } from "../../utils/coroners-letter-upload.js";
import {
  validateHeader,
  validateBackButton,
  validateCSRFToken,
  validateContinueButton,
} from "../../utils/govuk-validators.js";
import {
  CORONERS_LETTER_MAX_FILE_SIZE_BYTES,
  CORONERS_LETTER_MAX_FILE_SIZE_MB,
} from "#src/infrastructure/locales/constants.js";

const CORONERS_LETTER = "pages.apply.coronersLetter";
const CORONERS_LETTER_ERROR = copyGroup("forms.coronersLetter.errors");

// The mock upload handler returns this fixed file name for any non-virus file.
const MOCK_UPLOADED_FILE_NAME = "test_coroners_letter.pdf";

test.describe("Apply - upload correspondence from the coroner", () => {
  test.beforeEach(async ({ page, authorizeStep }) => {
    await page.goto("/apply/office-accounts");
    await page.getByRole("radio").first().check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await expect(page).toHaveURL("/apply/client-details/name-and-dob");
    await authorizeStep("/apply/upload-coroners-letter");
    await page.goto("/apply/upload-coroners-letter");
  });

  testFilenameUploadErrors(
    "coroners-letter.pdf",
    "application/pdf",
    "forms.coronersLetter.errors",
    "#documents-error",
  );

  test("shows the server error page when the file upload fails", async ({
    page,
    checkAccessibility,
  }) => {
    await page.route(
      "**/apply/upload-coroners-letter/upload",
      async (route) => {
        await route.fulfill({
          status: 500,
          contentType: "text/html",
          body: '<!doctype html><html lang="en"><title>Service problem</title><main><h1>500</h1><p>Internal Server Error</p></main></html>',
        });
      },
    );
    const [errorPage] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().isNavigationRequest() &&
          response.url().endsWith("/apply/upload-coroners-letter/upload"),
      ),
      page.locator('input[type="file"][name="documents"]').setInputFiles({
        name: "coroners-letter.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("coroners letter content"),
      }),
      expect(page).toHaveURL("/apply/upload-coroners-letter/upload"),
    ]);
    expect(errorPage.status()).toBe(500);
    await expect(
      page.getByRole("heading", { name: "500", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText(copy("pages.error.internalServerError"), { exact: true }),
    ).toBeVisible();
    await checkAccessibility();
  });
  test("renders the page heading, back link and continue button", async ({
    page,
    checkAccessibility,
  }) => {
    await validateHeader(page, copy(`${CORONERS_LETTER}.title`), 1);
    await validateBackButton(page, "/apply/public-authority");
    await expect(page).toHaveTitle(pageTitle(copy(`${CORONERS_LETTER}.title`)));

    await expect(
      page.getByText(copy(`${CORONERS_LETTER}.intro`)),
    ).toBeVisible();
    await expect(
      page.getByText(
        copy(`${CORONERS_LETTER}.maxSizeIntro`, {
          maxSize: CORONERS_LETTER_MAX_FILE_SIZE_MB,
        }),
      ),
    ).toBeVisible();
    await expect(page.locator(".govuk-list--bullet li")).toHaveText([
      copy(`${CORONERS_LETTER}.fileTypes.pdf`),
      copy(`${CORONERS_LETTER}.fileTypes.jpeg`),
      copy(`${CORONERS_LETTER}.fileTypes.png`),
      copy(`${CORONERS_LETTER}.fileTypes.bmp`),
    ]);
    await expect(
      page.getByText(copy(`${CORONERS_LETTER}.filenameRule`)),
    ).toBeVisible();

    const continueForm = page.getByTestId("upload-coroners-letter-form");
    await validateCSRFToken(continueForm);
    await validateContinueButton(continueForm);

    await checkAccessibility();
  });

  test("renders the GOV.UK single file upload component", async ({
    page,
    checkAccessibility,
  }) => {
    const fileInput = page.locator('input[type="file"][name="documents"]');
    await expect(fileInput).toHaveCount(1);

    await expect(
      page.locator('[data-module="govuk-file-upload"]'),
    ).toHaveAttribute("data-govuk-file-upload-init", "");
    await expect(
      page.getByRole("button", {
        name: new RegExp(
          `${copy(`${CORONERS_LETTER}.uploadNewFile`)}.*${copy("common.fileUpload.chooseFile")}`,
        ),
      }),
    ).toBeVisible();
    await checkAccessibility();
  });

  test("hides the explicit Upload file button when JavaScript is active", async ({
    page,
  }) => {
    await expect(
      page.getByRole("button", {
        name: copy(`${CORONERS_LETTER}.uploadFileButton`),
        exact: true,
      }),
    ).toBeHidden();
    await expect(
      page.getByRole("button", { name: copy("common.continue"), exact: true }),
    ).toBeVisible();
  });

  test("prevents Continue while a coroner's letter is uploading", async ({
    page,
  }) => {
    const uploadStarted = Promise.withResolvers<void>();
    const releaseUpload = Promise.withResolvers<void>();
    await page.route(
      "**/apply/upload-coroners-letter/upload",
      async (route) => {
        uploadStarted.resolve();
        await releaseUpload.promise;
        await route.continue();
      },
    );

    const form = page.getByTestId("upload-coroners-letter-form");
    const continueButton = form.getByRole("button", { name: "Continue" });
    const observedState = Promise.withResolvers<{
      disabled: boolean;
      submitted: boolean;
    }>();
    await page.exposeFunction(
      "reportPendingCoronersLetterState",
      (state: { disabled: boolean; submitted: boolean }) => {
        observedState.resolve(state);
      },
    );
    await page.evaluate(() => {
      const input = document.querySelector<HTMLInputElement>(
        'input[type="file"][name="documents"]',
      );
      input?.addEventListener("change", () => {
        const form = document.querySelector<HTMLFormElement>(
          '[data-testid="upload-coroners-letter-form"]',
        );
        const button = form?.querySelector<HTMLButtonElement>(
          'button[type="submit"]',
        );
        const submitted = form?.dispatchEvent(
          new Event("submit", { bubbles: true, cancelable: true }),
        );
        Reflect.apply(
          Reflect.get(window, "reportPendingCoronersLetterState"),
          window,
          [{ disabled: button?.disabled, submitted }],
        );
      });
    });

    try {
      const selection = page.setInputFiles(
        'input[type="file"][name="documents"]',
        {
          name: "test-coroners-letter.pdf",
          mimeType: "application/pdf",
          buffer: Buffer.from("coroners letter content"),
        },
      );
      await uploadStarted.promise;
      expect(await observedState.promise).toEqual({
        disabled: true,
        submitted: false,
      });

      releaseUpload.resolve();
      await selection;
      await expect(page.getByTestId("uploaded-coroners-letter")).toBeVisible();
      await expect(page).toHaveURL("/apply/upload-coroners-letter");
      await expect(continueButton).toBeEnabled();
      await continueButton.click();
      await expect(page).toHaveURL("/apply/check-your-answers");
    } finally {
      releaseUpload.resolve();
    }
  });

  test("uploads on file selection and only proceeds when Continue is clicked", async ({
    page,
  }) => {
    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().includes("/apply/upload-coroners-letter/upload") &&
          response.request().method() === "POST",
      ),
      page.locator('input[type="file"][name="documents"]').setInputFiles({
        name: "test-coroners-letter.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("coroners letter content"),
      }),
    ]);

    expect(response.request().isNavigationRequest()).toBe(true);
    expect(response.status()).toBe(302);
    await expect(page).toHaveURL("/apply/upload-coroners-letter");
    await expect(page.getByTestId("uploaded-coroners-letter")).toBeVisible();
    await page
      .getByRole("button", { name: copy("common.continue"), exact: true })
      .click();
    await expect(page).toHaveURL("/apply/check-your-answers");
    await expect(
      page.getByTestId("coroners-letter-summary-list"),
    ).toContainText(MOCK_UPLOADED_FILE_NAME);
  });

  test("sends the selected office ID when uploading a letter", async ({
    page,
    authorizeStep,
  }) => {
    await page.goto("/apply/office-accounts");
    await page
      .getByRole("radio", { name: /2 Test Street, Manchester/ })
      .check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await expect(page).toHaveURL("/apply/client-details/name-and-dob");

    await authorizeStep("/apply/upload-coroners-letter");
    await page.goto("/apply/upload-coroners-letter");
    await page.locator('input[type="file"][name="documents"]').setInputFiles({
      name: "coroners-letter.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("coroners letter content"),
    });

    await expect(page.getByTestId("uploaded-coroners-letter")).toContainText(
      "test_coroners_letter_A002B.pdf",
    );
  });

  test("preserves the uploaded filename and allows deletion after returning to the page", async ({
    page,
  }) => {
    const file = {
      name: "test-coroners-letter.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("coroners letter content"),
    };
    const fileInput = page.locator('input[type="file"][name="documents"]');
    await fileInput.setInputFiles(file);
    await expect(page.getByTestId("uploaded-coroners-letter")).toBeVisible();
    const uploadedFile = page.getByTestId("uploaded-coroners-letter");
    await expect(uploadedFile).toContainText(MOCK_UPLOADED_FILE_NAME);
    await expect(fileInput).toBeDisabled();
    await page.goto("/apply/public-authority");
    await page.goto("/apply/upload-coroners-letter");
    await expect(uploadedFile).toContainText(MOCK_UPLOADED_FILE_NAME);
    await expect(
      uploadedFile.getByRole("heading", {
        name: copy(`${CORONERS_LETTER}.uploadedFiles`),
        level: 2,
      }),
    ).toBeVisible();
    await expect(uploadedFile.locator(".govuk-summary-list__row")).toHaveCount(
      1,
    );
    await expect(fileInput).toBeDisabled();
    await uploadedFile
      .getByRole("button", {
        name: copy(`${CORONERS_LETTER}.deleteFileAriaLabel`, {
          filename: MOCK_UPLOADED_FILE_NAME,
        }),
        exact: true,
      })
      .click();
    await expect(uploadedFile).toBeHidden();
    await expect(fileInput).toBeEnabled();
    await fileInput.setInputFiles(file);
    await expect(page.getByTestId("uploaded-coroners-letter")).toBeVisible();
    await page
      .getByRole("button", { name: copy("common.continue"), exact: true })
      .click();
    await expect(page).toHaveURL("/apply/check-your-answers");
    await expect(
      page.getByTestId("coroners-letter-summary-list"),
    ).toContainText(MOCK_UPLOADED_FILE_NAME);
  });

  test.describe("when uploading coroner's letter without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test.beforeEach(async ({ page }) => {
      await page.goto("/apply/upload-coroners-letter");
    });

    test("renders separate CSRF-protected upload and Continue forms", async ({
      page,
    }) => {
      const uploadForm = page.locator(
        'form[data-module="coroners-letter-upload"]',
      );
      await expect(uploadForm).toHaveAttribute("method", "post");
      await expect(uploadForm).toHaveAttribute(
        "enctype",
        "multipart/form-data",
      );
      await expect(uploadForm.locator('input[name="_csrf"]')).toHaveCount(1);
      await expect(uploadForm.locator('input[name="_csrf"]')).toHaveValue(/.+/);
      await expect(uploadForm.locator('input[name="uploadMode"]')).toHaveValue(
        "html",
      );
      await expect(
        uploadForm.getByLabel(copy(`${CORONERS_LETTER}.uploadNewFile`), {
          exact: true,
        }),
      ).toHaveAttribute("name", "documents");
      await expect(
        uploadForm.getByRole("button", {
          name: copy(`${CORONERS_LETTER}.uploadFileButton`),
          exact: true,
        }),
      ).toBeVisible();
      await expect(
        uploadForm.getByRole("button", {
          name: copy("common.continue"),
          exact: true,
        }),
      ).toHaveCount(0);

      const continueForm = page.getByTestId("upload-coroners-letter-form");
      await expect(continueForm).toHaveAttribute(
        "action",
        "/apply/upload-coroners-letter",
      );
      await expect(continueForm).toHaveAttribute("method", "post");
      await expect(continueForm.locator('input[name="_csrf"]')).toHaveCount(1);
      await expect(continueForm.locator('input[name="_csrf"]')).toHaveValue(
        /.+/,
      );
      await validateContinueButton(continueForm);
    });

    test("renders a linked validation error when Continue is clicked without an upload", async ({
      page,
    }) => {
      await page
        .getByRole("button", { name: copy("common.continue"), exact: true })
        .click();
      await expect(page).toHaveURL("/apply/upload-coroners-letter");
      const errorSummary = page.getByRole("alert");
      await expect(errorSummary).toContainText(
        CORONERS_LETTER_ERROR.NO_FILE_CHOSEN,
      );
      await expect(errorSummary.getByRole("link")).toHaveAttribute(
        "href",
        "#documents",
      );
      await expect(page.locator("#documents")).toHaveAttribute(
        "aria-describedby",
        /documents-error/,
      );
      await expect(page.locator("#documents-error")).toContainText(
        CORONERS_LETTER_ERROR.NO_FILE_CHOSEN,
      );
    });

    test("uploads a file before Continue proceeds to check your answers", async ({
      page,
    }) => {
      await page.locator('input[type="file"]').setInputFiles({
        name: "test-coroners-letter.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("coroners letter content"),
      });
      await page
        .getByRole("button", {
          name: copy(`${CORONERS_LETTER}.uploadFileButton`),
          exact: true,
        })
        .click();
      await expect(page).toHaveURL("/apply/upload-coroners-letter");
      await page
        .getByRole("button", { name: copy("common.continue"), exact: true })
        .click();
      await expect(page).toHaveURL("/apply/check-your-answers");
      await expect(
        page.getByTestId("coroners-letter-summary-list"),
      ).toContainText(MOCK_UPLOADED_FILE_NAME);
    });

    test("shows the uploaded filename on the upload page", async ({ page }) => {
      await page
        .getByLabel(copy(`${CORONERS_LETTER}.uploadNewFile`), { exact: true })
        .setInputFiles({
          name: "test-coroners-letter.pdf",
          mimeType: "application/pdf",
          buffer: Buffer.from("coroners letter content"),
        });
      await page
        .getByRole("button", {
          name: copy(`${CORONERS_LETTER}.uploadFileButton`),
          exact: true,
        })
        .click();

      await expect(page).toHaveURL("/apply/upload-coroners-letter");
      const uploadedFile = page.getByTestId("uploaded-coroners-letter");
      await expect(
        uploadedFile.getByRole("heading", {
          name: copy(`${CORONERS_LETTER}.uploadedFiles`),
          level: 2,
        }),
      ).toBeVisible();
      await expect(
        uploadedFile.locator(".govuk-summary-list__row"),
      ).toHaveCount(1);
      await expect(
        uploadedFile
          .locator(".govuk-summary-list")
          .getByText(MOCK_UPLOADED_FILE_NAME, { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", {
          name: copy(`${CORONERS_LETTER}.deleteFileAriaLabel`, {
            filename: MOCK_UPLOADED_FILE_NAME,
          }),
          exact: true,
        }),
      ).toBeVisible();
    });

    test("deletes the uploaded file and allows another upload", async ({
      page,
    }) => {
      const file = {
        name: "test-coroners-letter.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("coroners letter content"),
      };
      const input = page.locator('input[type="file"][name="documents"]');
      await input.setInputFiles(file);
      await page
        .getByRole("button", {
          name: copy(`${CORONERS_LETTER}.uploadFileButton`),
          exact: true,
        })
        .click();
      await page
        .getByRole("button", {
          name: copy(`${CORONERS_LETTER}.deleteFileAriaLabel`, {
            filename: MOCK_UPLOADED_FILE_NAME,
          }),
          exact: true,
        })
        .click();
      await expect(page.getByTestId("uploaded-coroners-letter")).toBeHidden();
      await expect(input).toBeEnabled();
      await input.setInputFiles(file);
      await page
        .getByRole("button", {
          name: copy(`${CORONERS_LETTER}.uploadFileButton`),
          exact: true,
        })
        .click();
      await expect(page.getByTestId("uploaded-coroners-letter")).toContainText(
        MOCK_UPLOADED_FILE_NAME,
      );
    });

    test("can upload after an upload validation error without losing its CSRF token", async ({
      page,
    }) => {
      await page
        .getByRole("button", {
          name: copy(`${CORONERS_LETTER}.uploadFileButton`),
          exact: true,
        })
        .click();
      await expect(page.getByRole("alert")).toContainText(
        CORONERS_LETTER_ERROR.NO_FILE_CHOSEN,
      );
      const uploadForm = page.locator(
        'form[data-module="coroners-letter-upload"]',
      );
      await expect(uploadForm.locator('input[name="_csrf"]')).toHaveValue(/.+/);
      await uploadForm.locator('input[type="file"]').setInputFiles({
        name: "test-coroners-letter.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("coroners letter content"),
      });
      await page
        .getByRole("button", {
          name: copy(`${CORONERS_LETTER}.uploadFileButton`),
          exact: true,
        })
        .click();
      await expect(page).toHaveURL("/apply/upload-coroners-letter");
      await page
        .getByRole("button", { name: copy("common.continue"), exact: true })
        .click();
      await expect(page).toHaveURL("/apply/check-your-answers");
      await expect(
        page.getByTestId("coroners-letter-summary-list"),
      ).toContainText(MOCK_UPLOADED_FILE_NAME);
    });
  });

  test("shows one uploaded-file summary row with Delete button", async ({
    page,
    checkAccessibility,
  }) => {
    const uploadedFile = page.getByTestId("uploaded-coroners-letter");
    await expect(uploadedFile).toBeHidden();
    await page.locator('input[type="file"][name="documents"]').setInputFiles({
      name: "test-coroners-letter.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("coroners letter content"),
    });

    await expect(
      uploadedFile.getByRole("heading", {
        name: copy(`${CORONERS_LETTER}.uploadedFiles`),
        level: 2,
      }),
    ).toBeVisible();
    const row = uploadedFile.locator(".govuk-summary-list__row");
    await expect(row).toHaveCount(1);
    await expect(row.locator("[data-uploaded-filename]")).toHaveText(
      MOCK_UPLOADED_FILE_NAME,
    );
    await expect(
      row.getByRole("button", {
        name: copy(`${CORONERS_LETTER}.deleteFileAriaLabel`, {
          filename: MOCK_UPLOADED_FILE_NAME,
        }),
        exact: true,
      }),
    ).toBeVisible();

    const guidance = await page
      .getByText(copy(`${CORONERS_LETTER}.filenameRule`))
      .boundingBox();
    const uploadedFilesHeading = await page
      .getByRole("heading", {
        name: copy(`${CORONERS_LETTER}.uploadedFiles`),
        level: 2,
      })
      .boundingBox();
    const uploadLabel = await page
      .locator("label.govuk-label[for='documents']")
      .boundingBox();

    expect(guidance).not.toBeNull();
    expect(uploadedFilesHeading).not.toBeNull();
    expect(uploadLabel).not.toBeNull();
    expect(guidance!.y).toBeLessThan(uploadedFilesHeading!.y);
    expect(uploadedFilesHeading!.y).toBeLessThan(uploadLabel!.y);
    await checkAccessibility();
  });

  test("stays on the page and shows an error when continue is clicked without an upload", async ({
    page,
  }) => {
    const errorSummary = page.getByRole("alert");
    await expect(errorSummary).not.toBeVisible();

    await page
      .getByTestId("upload-coroners-letter-form")
      .getByRole("button", { name: copy("common.continue") })
      .click();

    await expect(page).toHaveURL("/apply/upload-coroners-letter");
    await expect(errorSummary).toBeVisible();
    await expect(errorSummary).toContainText(copy("common.errorSummaryTitle"));
    await expect(errorSummary).toContainText(
      CORONERS_LETTER_ERROR.NO_FILE_CHOSEN,
    );
  });

  test("clears the no-file-chosen error after a successful JS upload", async ({
    page,
  }) => {
    const errorSummary = page.getByRole("alert");

    await page
      .getByTestId("upload-coroners-letter-form")
      .getByRole("button", { name: copy("common.continue") })
      .click();

    await expect(errorSummary).toContainText(
      CORONERS_LETTER_ERROR.NO_FILE_CHOSEN,
    );
    await expect(page).toHaveTitle(errorTitlePrefix());

    await coronersLetterUpload(page).upload();

    await expect(errorSummary).not.toBeVisible();
    await expect(page.locator(".govuk-form-group--error")).toHaveCount(0);
    await expect(
      page.locator('input[type="file"][name="documents"]'),
    ).not.toHaveClass(/govuk-file-upload--error/);
    await expect(page).not.toHaveTitle(errorTitlePrefix());
  });

  test("shows the automatically uploaded coroner's letter in the summary list", async ({
    page,
  }) => {
    await coronersLetterUpload(page).upload();

    await expect(
      page
        .getByTestId("uploaded-coroners-letter")
        .locator("[data-uploaded-filename]"),
    ).toHaveText(MOCK_UPLOADED_FILE_NAME);
  });

  test("redirects to check your answers when continue is clicked with an uploaded file", async ({
    page,
  }) => {
    const coronersLetter = coronersLetterUpload(page);
    await coronersLetter.upload();
    await coronersLetter.clickContinue();

    await expect(page).toHaveURL("/apply/check-your-answers");
  });

  test("deletes an automatically uploaded coroner's letter using the Delete form", async ({
    page,
  }) => {
    await coronersLetterUpload(page).upload();

    const deleteButton = page.getByRole("button", {
      name: new RegExp(
        `${copy("common.delete")} ${MOCK_UPLOADED_FILE_NAME}`,
        "i",
      ),
    });

    const [deleteResponse] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().includes("/apply/upload-coroners-letter/upload") &&
          response.request().method() === "POST",
      ),
      deleteButton.click(),
    ]);

    expect(deleteResponse.status()).toBe(302);
    await expect(page.getByTestId("uploaded-coroners-letter")).toBeHidden();
    await expect(
      page.locator('input[type="file"][name="documents"]'),
    ).toBeEnabled();
  });
  test("rejects a file one byte over 10MB in the browser before sending an upload request and identifies the filename", async ({
    page,
    checkAccessibility,
  }) => {
    await page.goto("/apply/upload-coroners-letter");
    const largeBuffer = Buffer.alloc(CORONERS_LETTER_MAX_FILE_SIZE_BYTES + 1);
    const uploadRequests: string[] = [];
    page.on("request", (request) => {
      if (
        request.method() === "POST" &&
        request.url().includes("/apply/upload-coroners-letter/upload")
      ) {
        uploadRequests.push(request.url());
      }
    });

    await page.setInputFiles('input[type="file"][name="documents"]', {
      name: "coroners-letter.pdf",
      mimeType: "application/pdf",
      buffer: largeBuffer,
    });

    const errorSummary = page.locator("#documents-error");
    await expect(errorSummary).toBeVisible();
    await expect(errorSummary).toHaveText(
      copy("forms.coronersLetter.errors.FILE_TOO_LARGE", {
        filename: "coroners-letter.pdf",
        maxSize: CORONERS_LETTER_MAX_FILE_SIZE_MB,
      }),
    );
    expect(uploadRequests).toHaveLength(0);
    await expect(
      page.getByRole("button", { name: copy("common.continue"), exact: true }),
    ).toBeEnabled();
    await checkAccessibility();
  });

  test("rejects an invalid filename in the browser without sending a request and allows a valid upload afterwards", async ({
    page,
  }) => {
    const uploadRequests: string[] = [];
    page.on("request", (request) => {
      if (
        request.method() === "POST" &&
        request.url().includes("/apply/upload-coroners-letter/upload")
      ) {
        uploadRequests.push(request.url());
      }
    });
    const input = page.locator('input[type="file"][name="documents"]');
    await input.setInputFiles({
      name: "invalid'name.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("coroners letter content"),
    });

    await expect(page.locator("#documents-error")).toContainText(
      copy("common.fileUpload.invalidFileName", {
        filename: "invalid'name.pdf",
      }),
    );
    expect(uploadRequests).toHaveLength(0);
    await expect(input).toBeEnabled();
    await expect(
      page.getByRole("button", { name: copy("common.continue"), exact: true }),
    ).toBeEnabled();

    const response = page.waitForResponse(
      (response) =>
        response.url().includes("/apply/upload-coroners-letter/upload") &&
        response.request().method() === "POST",
    );
    await input.setInputFiles({
      name: "coroners-letter.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("coroners letter content"),
    });
    expect((await response).status()).toBe(302);
    await expect(page.getByTestId("uploaded-coroners-letter")).toBeVisible();
    await expect(page.locator("#documents-error")).toHaveCount(0);
    expect(uploadRequests).toHaveLength(1);
  });

  test("allows a file of exactly 10MB with accepted filename punctuation through browser validation", async ({
    page,
  }) => {
    const response = page.waitForResponse(
      (response) =>
        response.url().includes("/apply/upload-coroners-letter/upload") &&
        response.request().method() === "POST",
    );
    await page.locator('input[type="file"][name="documents"]').setInputFiles({
      name: "coroners-letter! (final)_1.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.alloc(CORONERS_LETTER_MAX_FILE_SIZE_BYTES),
    });

    expect((await response).status()).toBe(302);
    await expect(page.getByTestId("uploaded-coroners-letter")).toBeVisible();
    await expect(page.locator("#documents-error")).toHaveCount(0);
  });
});
