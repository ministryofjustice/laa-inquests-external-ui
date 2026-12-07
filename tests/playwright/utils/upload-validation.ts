import { test, expect } from "../fixtures/index.js";
import { copy } from "./copy.js";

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
