import type { Locator, Page } from "@playwright/test";
import { expect } from "../fixtures/index.js";
import { copy } from "./copy.js";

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
