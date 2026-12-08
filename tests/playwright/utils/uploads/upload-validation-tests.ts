import { test, expect } from "../../fixtures/index.js";
import { copy } from "../copy.js";

export function testFilenameUploadErrors(
  validFileName: string,
  validMimeType: string,
  errorsPrefix: string,
  errorSelector: string,
): void {
  const cases = [
    {
      condition: "invalid filename",
      name: `invalid'name.${validFileName.split(".").at(-1)}`,
      mimeType: validMimeType,
      buffer: Buffer.from("file content"),
      message: () =>
        copy("common.fileUpload.invalidFileName", {
          filename: `invalid'name.${validFileName.split(".").at(-1)}`,
        }),
    },
    {
      condition: "invalid file type",
      name: "file1.exe",
      mimeType: "application/octet-stream",
      buffer: Buffer.from("invalid file content"),
      message: () =>
        copy(`${errorsPrefix}.INVALID_FILE_TYPE`, {
          filename: "file1.exe",
        }),
    },
    {
      condition: "empty file",
      name: validFileName,
      mimeType: validMimeType,
      buffer: Buffer.alloc(0),
      message: () =>
        copy(`${errorsPrefix}.FILE_IS_EMPTY`, {
          filename: validFileName,
        }),
    },
    {
      condition: "virus",
      name: `virus.${validFileName.split(".").at(-1)}`,
      mimeType: validMimeType,
      buffer: Buffer.from("mock virus content"),
      message: () =>
        copy(`${errorsPrefix}.FILE_SCAN_FOUND_VIRUS`, {
          filename: `virus.${validFileName.split(".").at(-1)}`,
        }),
    },
  ];

  for (const upload of cases) {
    test(`identifies the filename for an ${upload.condition} error`, async ({
      page,
      checkAccessibility,
    }) => {
      await page.setInputFiles('input[type="file"][name="documents"]', {
        name: upload.name,
        mimeType: upload.mimeType,
        buffer: upload.buffer,
      });

      await expect(page.locator(errorSelector)).toContainText(upload.message());
      await checkAccessibility();
    });
  }

  test("shows a filename containing HTML as text without injecting elements", async ({
    page,
  }) => {
    const extension = validFileName.split(".").at(-1);
    const hostileName = `<img src=x onerror=alert(1)>.${extension}`;

    await page.setInputFiles('input[type="file"][name="documents"]', {
      name: hostileName,
      mimeType: validMimeType,
      buffer: Buffer.from("file content"),
    });

    await expect(page.locator(errorSelector)).toContainText(hostileName);
    await expect(page.locator('main img[src="x"]')).toHaveCount(0);
  });
}

export function testContinueDuringUpload({
  routeBase,
  formTestId,
  nextUrl,
  fileName,
  mimeType,
}: {
  routeBase: string;
  formTestId: string;
  nextUrl: string;
  fileName: string;
  mimeType: string;
}): void {
  test("requires another Continue click after an upload finishes", async ({
    page,
    checkAccessibility,
  }) => {
    const uploadStarted = Promise.withResolvers<void>();
    const releaseUpload = Promise.withResolvers<void>();
    await page.route(`**${routeBase}/upload*`, async (route) => {
      uploadStarted.resolve();
      await releaseUpload.promise;
      await route.continue();
    });

    const form = page.getByTestId(formTestId);
    const continueButton = form.getByRole("button", {
      name: copy("common.continue"),
    });
    const status = form.getByRole("status");
    let continueRequests = 0;
    page.on("request", (request) => {
      if (
        new URL(request.url()).pathname === routeBase &&
        request.method() === "POST"
      ) {
        continueRequests += 1;
      }
    });

    try {
      await page.setInputFiles("#documents", {
        name: fileName,
        mimeType,
        buffer: Buffer.from("fake file content"),
      });
      await uploadStarted.promise;
      await continueButton.click();

      await expect(page).toHaveURL(routeBase);
      await expect(status).toHaveText(copy("common.uploadInProgress"));
      await expect(page.locator(".govuk-error-summary")).toHaveCount(0);
      expect(continueRequests).toBe(0);
      await checkAccessibility({ waitForNetworkIdle: false });

      const uploadResponse = page.waitForResponse(
        (response) =>
          response.url().includes(`${routeBase}/upload`) &&
          response.request().method() === "POST",
      );
      releaseUpload.resolve();
      expect((await uploadResponse).status()).toBe(201);
      await expect(
        page.getByRole("button", {
          name: `${copy("common.delete")} ${fileName}`,
        }),
      ).toBeVisible();
      await expect(status).toBeEmpty();
      await expect(page).toHaveURL(routeBase);
      expect(continueRequests).toBe(0);

      await continueButton.click();
      await expect(page).toHaveURL(nextUrl);
    } finally {
      releaseUpload.resolve();
    }
  });
}
