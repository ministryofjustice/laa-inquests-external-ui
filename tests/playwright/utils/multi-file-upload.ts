import type { Locator, Page } from "@playwright/test";
import { expect, test } from "../fixtures/index.js";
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
        page.getByRole("button", { name: `Delete ${fileName}` }),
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
