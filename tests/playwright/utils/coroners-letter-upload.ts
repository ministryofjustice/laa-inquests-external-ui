import type { Page } from "@playwright/test";
import { copy } from "./copy.js";

interface CoronersLetterFile {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

interface CoronersLetterUploadHelper {
  upload: (file?: CoronersLetterFile) => Promise<void>;
  clickContinue: () => Promise<void>;
}

const UPLOAD_ROUTE = "/apply/upload-coroners-letter";

const DEFAULT_FILE: CoronersLetterFile = {
  name: "dummy-coroners-letter.pdf",
  mimeType: "application/pdf",
  buffer: Buffer.from("dummy coroners letter content"),
};

export function coronersLetterUpload(page: Page): CoronersLetterUploadHelper {
  return {
    upload: async (file = DEFAULT_FILE) => {
      await Promise.all([
        page.waitForResponse(
          (r) =>
            r.url().includes(`${UPLOAD_ROUTE}/upload`) &&
            r.request().method() === "POST" &&
            r.status() === 302,
        ),
        page.setInputFiles('input[type="file"][name="documents"]', file),
      ]);
    },

    clickContinue: async () => {
      await page
        .getByTestId("upload-coroners-letter-form")
        .getByRole("button", { name: copy("common.continue") })
        .click();
    },
  };
}
