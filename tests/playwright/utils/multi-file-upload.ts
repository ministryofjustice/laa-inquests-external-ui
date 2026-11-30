import type { Locator, Page } from "@playwright/test";
import { expect } from "../fixtures/index.js";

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

// Drives the MOJ multi-file upload widget on a page whose upload/delete routes live under routeBase.
export function multiFileUpload(
  page: Page,
  { routeBase, mimeType }: MultiFileUploadConfig,
): MultiFileUploadHelper {
  const deleteButton = (name: string): Locator =>
    page.getByRole("button", { name: `Delete ${name}` });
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

    // Screen reader users hear the newly focused control, then the polite status message.
    expectDeleteAnnounced: async (name, focused) => {
      await expect(status()).toHaveText(
        `${name} has been deleted successfully`,
      );
      await expect(focused).toBeFocused();
    },
  };
}
