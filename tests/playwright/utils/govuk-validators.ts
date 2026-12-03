import type { Page, Locator } from "playwright-core";
import { expect } from "../fixtures/index.js";
import { PROVIDER_DISPLAY_NAME } from "#tests/playwright/constants/Provider.js";
import { copy } from "./copy.js";

export async function validateHeader(
  page: Page,
  headerText: string,
  headingLevel: number,
): Promise<void> {
  const heading = page.getByRole("heading", {
    level: headingLevel,
    name: headerText,
  });
  await expect(heading).toBeVisible();
}

export async function validateBackButton(
  page: Page,
  previousUrl: string,
): Promise<void> {
  const backButton = page.getByRole("link", {
    name: copy("common.back"),
    exact: true,
  });
  await expect(backButton).toBeVisible();
  await expect(backButton).toHaveAttribute("href", previousUrl);
  await expect(page.locator("main .govuk-back-link")).toHaveCount(0);
  await expect(
    page.locator(".govuk-width-container > .govuk-back-link"),
  ).toHaveCount(1);
}

export async function validateCSRFToken(form: Locator): Promise<void> {
  const csrfToken = form.locator("input[name='_csrf']");
  await expect(csrfToken).toBeHidden();
  await expect(csrfToken).not.toBeEmpty();
}

export async function validateContinueButton(form: Locator): Promise<void> {
  const continueButton = form.getByRole("button", {
    name: copy("common.continue"),
  });

  await expect(continueButton).toBeVisible();
  await expect(continueButton).toHaveText(copy("common.continue"));
  await expect(continueButton).toHaveAttribute("type", "submit");
}

export async function validateFormAttributes(
  form: Locator,
  action: string,
): Promise<void> {
  await expect(form).toHaveAttribute("method", "post");
  await expect(form).toHaveAttribute("action", action);
}

export async function continueToNextPage(
  form: Locator,
  page: Page,
): Promise<void> {
  const continueButton = form.getByRole("button", {
    name: copy("common.continue"),
  });
  await continueButton.click();
  await page.waitForLoadState("domcontentloaded");
}

export async function validateYesNoRadioWithConditionalInput(
  form: Locator,
  inputLabelText: string,
): Promise<void> {
  const yesRadioLabel = form.getByLabel("Yes");
  const noRadioLabel = form.getByLabel("No");
  const yesInputLabel = form.getByLabel(inputLabelText);
  await expect(yesRadioLabel).toBeVisible();
  await expect(noRadioLabel).toBeVisible();
  await expect(yesInputLabel).toBeHidden();

  await yesRadioLabel.click();
  await expect(yesInputLabel).toBeVisible();
}

export async function validateMojHeader(page: Page): Promise<void> {
  await expect(page.getByRole("banner")).toHaveCount(1);
  const header = page.getByRole("banner");
  await expect(header).toBeVisible();

  // Validate Legal Aid Agency organization label
  const laaLink = header.getByRole("link", {
    name: copy("navigation.header.organisationLabel"),
  });
  await expect(laaLink).toBeVisible();

  const serviceLink = page
    .locator(".govuk-service-navigation")
    .getByRole("link", { name: "Legal aid at inquests" });
  await expect(serviceLink).toBeVisible();

  // Validate account navigation
  const navigation = header.getByRole("navigation", {
    name: copy("navigation.header.accountNavigationLabel"),
    exact: true,
  });
  await expect(navigation).toBeVisible();

  await expect(navigation.getByText(PROVIDER_DISPLAY_NAME)).toBeVisible();
  await expect(
    navigation.getByRole("link", { name: PROVIDER_DISPLAY_NAME }),
  ).toHaveCount(0);

  // Validate sign out link
  const signOutLink = navigation.getByRole("link", {
    name: copy("navigation.header.signOut"),
  });
  await expect(signOutLink).toBeVisible();
}
