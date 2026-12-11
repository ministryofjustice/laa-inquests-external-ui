import { test, expect } from "../../fixtures/index.js";
import { copy, pageTitle } from "#tests/playwright/utils/copy.js";

const CASE_SEARCH = "pages.claim.caseSearch";
const CANNOT_CLAIM = "pages.claim.cannotClaim";
import type { Page } from "@playwright/test";

async function searchAndSelect(page: Page, caseReference: string) {
  await page.goto("/claim/search");
  await page
    .getByTestId("case-search-form")
    .getByLabel(copy(`${CASE_SEARCH}.caseReferenceLabel`))
    .fill(caseReference);
  await page
    .getByTestId("case-search-form")
    .getByRole("button", { name: copy("common.continue") })
    .click();
  await page.waitForURL("**/claim/results");
  await page
    .getByRole("table")
    .getByRole("row")
    .nth(1)
    .getByRole("link")
    .click();
}

test.describe("Claim - cannot make a claim (entry block)", () => {
  test("takes a blocked provider to the cannot-claim page", async ({
    page,
  }) => {
    await searchAndSelect(page, "force-blocked");

    await expect(page).toHaveURL("/claim/cannot-claim");
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: copy(`${CANNOT_CLAIM}.title`),
      }),
    ).toBeVisible();
    await expect(page).toHaveTitle(pageTitle(copy(`${CANNOT_CLAIM}.title`)));
  });

  test("shows the application reference and pending review message", async ({
    page,
  }) => {
    await searchAndSelect(page, "force-blocked");

    await expect(page.getByText("INQ-YYY-BLOCKED")).toBeVisible();
    await expect(
      page.getByText(copy(`${CANNOT_CLAIM}.pendingReviewBody`)),
    ).toBeVisible();
    await expect(
      page.getByText(copy(`${CANNOT_CLAIM}.cannotSubmitBody`)),
    ).toBeVisible();
  });

  test("provides a Back to search link to /claim/search", async ({ page }) => {
    await searchAndSelect(page, "force-blocked");

    const backToSearch = page.getByRole("button", {
      name: copy(`${CANNOT_CLAIM}.backToSearch`),
    });
    await expect(backToSearch).toBeVisible();
    await expect(backToSearch).toHaveAttribute("href", "/claim/search");

    await backToSearch.click();
    await expect(page).toHaveURL("/claim/search");
  });

  test("has no accessibility violations", async ({
    page,
    checkAccessibility,
  }) => {
    await searchAndSelect(page, "force-blocked");

    await checkAccessibility();
  });

  test("allows a non-blocked case to enter the claim flow", async ({
    page,
  }) => {
    await searchAndSelect(page, "INQ-YYY-001");

    await expect(page).toHaveURL("/claim/type");
  });
});
