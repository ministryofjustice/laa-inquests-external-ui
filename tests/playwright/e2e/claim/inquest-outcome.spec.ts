import { test, expect } from "../../fixtures/index.js";
import {
  copy,
  copyGroup,
  errorTitlePrefix,
  pageTitle,
} from "#tests/playwright/utils/copy.js";
import { validateCSRFToken } from "../../utils/govuk-validators.js";

const INQUEST_OUTCOME = "pages.claim.inquestOutcome";
const INQUEST_OUTCOME_ERROR = copyGroup("forms.inquestOutcome.errors");
const OUTCOME_CODES = [
  "ACCIDENT_OR_MISADVENTURE",
  "ALCOHOL_OR_DRUGS_RELATED",
  "INDUSTRIAL_DISEASE",
  "NARRATIVE_CONCLUSION",
  "NATURAL_CAUSES",
  "OPEN_CONCLUSION",
  "ROAD_TRAFFIC_COLLISION",
  "STILLBIRTH",
  "SUICIDE",
  "UNLAWFUL_OR_LAWFUL_KILLING",
];
const outcomeText = (code: string): string =>
  copy(`${INQUEST_OUTCOME}.options.${code}.text`);
const outcomeHint = (code: string): string =>
  copy(`${INQUEST_OUTCOME}.options.${code}.hint`);

test.describe("Claim - inquest outcome", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/claim/inquest-outcome");
  });

  test("renders back link to end date", async ({
    page,
    checkAccessibility,
  }) => {
    const backLink = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });

    await expect(backLink).toBeVisible();
    await expect(backLink).toHaveAttribute("href", "/claim/last-working-date");

    await checkAccessibility();
  });

  test("renders page heading and the select all hint", async ({ page }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: copy(`${INQUEST_OUTCOME}.heading`),
      }),
    ).toBeVisible();
    await expect(
      page
        .getByTestId("inquest-outcome-form")
        .getByText(copy(`${INQUEST_OUTCOME}.hint`), { exact: true }),
    ).toBeVisible();
  });

  test("sets the browser tab title from the page heading", async ({ page }) => {
    await expect(page).toHaveTitle(
      pageTitle(copy(`${INQUEST_OUTCOME}.heading`)),
    );
  });

  test("renders every outcome option with its hint", async ({ page }) => {
    const form = page.getByTestId("inquest-outcome-form");

    for (const code of OUTCOME_CODES) {
      await expect(
        form.getByLabel(outcomeText(code), { exact: true }),
      ).toBeVisible();
      await expect(form.getByText(outcomeHint(code))).toBeVisible();
    }
  });

  test("includes a csrf token in the form", async ({ page }) => {
    await validateCSRFToken(page.getByTestId("inquest-outcome-form"));
  });

  test("renders continue button", async ({ page }) => {
    const continueButton = page
      .getByTestId("inquest-outcome-form")
      .getByRole("button", { name: copy("common.continue") });

    await expect(continueButton).toBeVisible();
    await expect(continueButton).toHaveAttribute("type", "submit");
  });

  test("shows validation error when submitted without a selection", async ({
    page,
    checkAccessibility,
  }) => {
    const form = page.getByTestId("inquest-outcome-form");

    await form.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/inquest-outcome");
    await expect(page).toHaveTitle(errorTitlePrefix());
    await expect(
      page.getByRole("link", {
        name: INQUEST_OUTCOME_ERROR.MISSING_SELECTION,
      }),
    ).toBeVisible();

    await checkAccessibility();
  });

  test("continues to funding post-inquest when outcomes are selected", async ({
    page,
  }) => {
    const form = page.getByTestId("inquest-outcome-form");

    await form
      .getByLabel(outcomeText("NATURAL_CAUSES"), { exact: true })
      .check();
    await form
      .getByLabel(outcomeText("OPEN_CONCLUSION"), { exact: true })
      .check();
    await form.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/funding-post-inquest");
  });

  test("keeps the previously selected outcomes marked when returning", async ({
    page,
  }) => {
    const form = page.getByTestId("inquest-outcome-form");

    await form.getByLabel(outcomeText("SUICIDE"), { exact: true }).check();
    await form.getByRole("button", { name: copy("common.continue") }).click();
    await expect(page).toHaveURL("/claim/funding-post-inquest");

    await page.goto("/claim/inquest-outcome");

    await expect(
      page
        .getByTestId("inquest-outcome-form")
        .getByLabel(outcomeText("SUICIDE"), { exact: true }),
    ).toBeChecked();
  });
});
