import { test, expect } from "../../fixtures/index.js";

export function testFilenameUploadErrors(
  validFileName: string,
  validMimeType: string,
  allowedTypeMessage: string,
  errorSelector: string,
): void {
  const cases = [
    {
      condition: "invalid filename",
      name: `invalid'name.${validFileName.split(".").at(-1)}`,
      mimeType: validMimeType,
      buffer: Buffer.from("file content"),
      message: `invalid'name.${validFileName.split(".").at(-1)} has an invalid filename. Filenames should only include the letters a-z and A-Z, numbers 0-9, spaces, and the characters .!()_-`,
    },
    {
      condition: "invalid file type",
      name: "file1.exe",
      mimeType: "application/octet-stream",
      buffer: Buffer.from("invalid file content"),
      message: `file1.exe must be ${allowedTypeMessage}`,
    },
    {
      condition: "empty file",
      name: validFileName,
      mimeType: validMimeType,
      buffer: Buffer.alloc(0),
      message: `${validFileName} is empty`,
    },
    {
      condition: "virus",
      name: `virus.${validFileName.split(".").at(-1)}`,
      mimeType: validMimeType,
      buffer: Buffer.from("mock virus content"),
      message: `virus.${validFileName.split(".").at(-1)} contains a virus`,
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

      await expect(page.locator(errorSelector)).toContainText(upload.message);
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
