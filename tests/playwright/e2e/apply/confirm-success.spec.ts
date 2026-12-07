import { test, expect } from "../../fixtures/index.js";
import { copy, pageTitle } from "#tests/playwright/utils/copy.js";

const CS = "pages.apply.confirmSuccess";

test.describe("Apply - confirm success", () => {
  test("renders confirm success page header", async ({
    page,
    checkAccessibility,
  }) => {
    await page.goto("/apply/confirmation/success");

    const confirmSuccessHeading = await page.getByRole("heading", {
      level: 1,
      name: copy(`${CS}.heading`),
    });
    const caseRefHeading = page.getByText(copy(`${CS}.referenceLabel`));

    await expect(confirmSuccessHeading).toBeVisible();
    await expect(caseRefHeading).toBeVisible();

    await checkAccessibility();
  });

  test("sets the browser tab title from the page heading", async ({ page }) => {
    await page.goto("/apply/confirmation/success");

    await expect(page).toHaveTitle(pageTitle(copy(`${CS}.heading`)));
  });

  test("renders confirm success page content", async ({ page }) => {
    await page.goto("/apply/confirmation/success");

    const whatHappensNext = await page.getByRole("heading", {
      level: 2,
      name: copy(`${CS}.whatHappensNextHeading`),
    });

    await expect(whatHappensNext).toBeVisible();

    const emailConfirmMessage = page.getByText(copy(`${CS}.emailSent`));
    await expect(emailConfirmMessage).toBeVisible();

    const printMessage = page.getByText(copy(`${CS}.printCopy`));
    const whatHappensNextMessage = page.getByText(copy(`${CS}.reviewed`));

    await expect(printMessage).toBeVisible();
    await expect(whatHappensNextMessage).toBeVisible();
    await expect(
      page.getByRole("button", { name: copy(`${CS}.newApplicationButton`) }),
    ).toHaveAttribute("href", "/apply");
  });
});
