import type { Locator, Page } from "@playwright/test";
import { expect } from "../../fixtures/index.js";
import { copy } from "../copy.js";

export interface CoronersLetterFile {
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

interface MultiFileUploadConfig {
  routeBase: string;
  mimeType: string;
}

interface MultiFileUploadHelper {
  status: () => Locator;
  upload: (name: string) => Promise<void>;
  remove: (name: string) => Promise<void>;
  expectDeleteAnnounced: (name: string, focused: Locator) => Promise<void>;
}

export function multiFileUpload(
  page: Page,
  { routeBase, mimeType }: MultiFileUploadConfig,
): MultiFileUploadHelper {
  const deleteButton = (name: string): Locator =>
    page.getByRole("button", {
      name: `${copy("common.delete")} ${name}`,
    });
  const status = (): Locator =>
    page.locator(".moj-multi-file-upload").getByRole("status");

  return {
    status,

    upload: async (name) => {
      await Promise.all([
        page.waitForResponse(
          (r) =>
            r.url().includes(`${routeBase}/upload`) &&
            r.request().method() === "POST" &&
            r.status() === 201,
        ),
        page.setInputFiles("#documents", {
          name,
          mimeType,
          buffer: Buffer.from("fake file content"),
        }),
      ]);
      await expect(deleteButton(name)).toBeVisible();
    },

    remove: async (name) => {
      const [response] = await Promise.all([
        page.waitForResponse(
          (r) =>
            r.url().includes(`${routeBase}/delete`) &&
            r.request().method() === "POST",
        ),
        deleteButton(name).click(),
      ]);
      expect(response.status()).toBe(200);
    },

    expectDeleteAnnounced: async (name, focused) => {
      await expect(status()).toHaveText(
        copy("common.fileUpload.deleted", { filename: name }),
      );
      await expect(focused).toBeFocused();
    },
  };
}
