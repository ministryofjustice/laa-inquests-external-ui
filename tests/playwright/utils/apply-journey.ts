import type { Page } from "@playwright/test";
import type { AuthorizeStep } from "../fixtures/index.js";
import { copy } from "./copy.js";

export async function goToUploadCoronersLetter(
  page: Page,
  authorizeStep: AuthorizeStep,
): Promise<void> {
  await page.goto("/apply/office-accounts");
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: copy("common.continue") }).click();
  await page.waitForURL("**/apply/client-details/name-and-dob");
  await authorizeStep("/apply/upload-coroners-letter");
  await page.goto("/apply/upload-coroners-letter");
}
