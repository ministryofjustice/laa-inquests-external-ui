import { test, expect } from "../fixtures/index.js";
import { validateMojHeader } from "#tests/playwright/utils/govuk-validators.js";
import { PROVIDER_DISPLAY_NAME } from "#tests/playwright/constants/Provider.js";
import { copy, pageTitle } from "#tests/playwright/utils/copy.js";

test.describe("Home page", () => {
  test.beforeEach(async ({ page, checkAccessibility }) => {
    await page.goto("/auth/test-login");
    await page.waitForURL("/");
    await checkAccessibility();
  });

  test("should have the correct title", async ({ page }) => {
    await expect(page).toHaveTitle(pageTitle(copy("pages.home.title")));
  });

  test("should display correct navigation content", async ({ page }) => {
    await validateMojHeader(page);
  });

  test("should display the service name in service navigation", async ({
    page,
  }) => {
    const serviceNavigation = page.locator(".govuk-service-navigation");
    const serviceLink = serviceNavigation.getByRole("link", {
      name: "Legal aid at inquests",
    });

    await expect(serviceLink).toBeVisible();
    await expect(serviceLink).toHaveAttribute("href", "/");

    await expect(
      page.getByRole("banner").getByRole("link", {
        name: "Legal aid at inquests",
      }),
    ).toHaveCount(0);
  });

  test("should return home when the service name is clicked", async ({
    page,
  }) => {
    await page
      .getByRole("radio", {
        name: copy("pages.home.options.apply.label"),
      })
      .check();
    await page.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/apply");

    await page
      .locator(".govuk-service-navigation")
      .getByRole("link", {
        name: "Legal aid at inquests",
      })
      .click();

    await expect(page).toHaveURL("/");
    await expect(
      page.getByRole("heading", {
        name: copy("pages.home.title"),
      }),
    ).toBeVisible();
  });

  test("should display the Beta feedback banner with the survey link", async ({
    page,
  }) => {
    const banner = page.locator(".govuk-phase-banner");
    const feedbackLink = banner.getByRole("link", { name: "feedback" });

    await expect(banner).toBeVisible();
    await expect(banner.locator(".govuk-tag")).toHaveText("Beta");
    await expect(banner).toContainText(
      "This is a new service – your feedback (opens in new tab) will help us to improve it.",
    );

    await expect(feedbackLink).toHaveAttribute(
      "href",
      "https://www.smartsurvey.co.uk/t/WZA6Z8/",
    );
    await expect(feedbackLink).toHaveAttribute("target", "_blank");
  });

  test("should have the correct link for sign out button", async ({ page }) => {
    const signOutLink = page.getByRole("link", {
      name: copy("navigation.header.signOut"),
    });
    await expect(signOutLink).toHaveAttribute("href", "/auth/logout");
  });

  test("should have a single banner landmark", async ({ page }) => {
    await expect(page.getByRole("banner")).toHaveCount(1);
  });

  test("should not repeat the landmark type in the account navigation label", async ({
    page,
  }) => {
    const header = page.getByRole("banner");
    await expect(
      header.getByRole("navigation", { name: "Account", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: /navigation/i }),
    ).toHaveCount(0);
  });

  test("account name and sign out link should be in correct order", async ({
    page,
  }) => {
    const header = page.getByRole("banner");
    const navigation = header.getByRole("navigation", {
      name: "Account",
      exact: true,
    });
    const accountItems = navigation.locator(":scope > *");

    await expect(accountItems.nth(0)).toHaveText(PROVIDER_DISPLAY_NAME);
    await expect(accountItems.nth(1)).toHaveText(
      copy("navigation.header.signOut"),
    );
  });

  test("should display the authenticated user name in the header", async ({
    page,
  }) => {
    const header = page.getByRole("banner");
    const navigation = header.getByRole("navigation", {
      name: "Account",
      exact: true,
    });
    await expect(navigation.getByText(PROVIDER_DISPLAY_NAME)).toBeVisible();
  });

  test("should not present the authenticated user name as a link", async ({
    page,
  }) => {
    const header = page.getByRole("banner");
    const navigation = header.getByRole("navigation", {
      name: "Account",
      exact: true,
    });
    const navLinks = navigation.getByRole("link");

    await expect(navLinks).toHaveCount(1);
    await expect(navLinks.nth(0)).toHaveText(copy("navigation.header.signOut"));
  });

  test("should show error summary if you do not select a journey type", async ({
    page,
  }) => {
    const errorSummary = page.getByRole("alert");
    await expect(errorSummary).not.toBeVisible();

    const submitButton = page.getByRole("button", {
      name: copy("common.continue"),
    });
    await submitButton.click();

    await expect(errorSummary).toContainText(
      copy("forms.home.errors.NO_JOURNEY_SELECTED"),
    );
    await expect(errorSummary).toContainText(copy("common.errorSummaryTitle"));
  });

  test("should display a hint for each journey option", async ({ page }) => {
    await expect(
      page.getByRole("heading", { level: 1, name: copy("pages.home.title") }),
    ).toBeVisible();
    await expect(
      page.getByText(copy("pages.home.options.apply.hint")),
    ).toBeVisible();
    await expect(
      page.getByText(copy("pages.home.options.claim.hint")),
    ).toBeVisible();
  });

  test("should go to /apply if Apply selected", async ({ page }) => {
    const applyRadio = page.getByRole("radio", {
      name: copy("pages.home.options.apply.label"),
    });
    await applyRadio.check();

    const submitButton = page.getByRole("button", {
      name: copy("common.continue"),
    });
    await submitButton.click();

    await expect(page).toHaveURL("/apply");
  });

  test("should go to /claim if Claim selected", async ({ page }) => {
    const claimRadio = page.getByRole("radio", {
      name: copy("pages.home.options.claim.label"),
    });
    await claimRadio.check();

    const submitButton = page.getByRole("button", {
      name: copy("common.continue"),
    });
    await submitButton.click();

    await expect(page).toHaveURL("/claim");
  });

  test.describe("Footer", () => {
    test("navigates to the cookies page", async ({ page }) => {
      await page.goto("/");

      const cookiesLink = page.getByRole("link", {
        name: "Cookies",
        exact: true,
      });
      await expect(cookiesLink).toHaveAttribute("href", "/cookies");
      await cookiesLink.click();
      await expect(page).toHaveURL("/cookies");
    });

    test("navigates to the privacy page", async ({ page }) => {
      await page.goto("/");

      const privacyLink = page.getByRole("link", { name: "Privacy" });
      await expect(privacyLink).toHaveAttribute(
        "href",
        "https://assets.publishing.service.gov.uk/media/68c7f1b553f33f9d46e206a1/LAA_User_Privacy_Notice.pdf",
      );
    });
  });

  test.describe("RBAC functionality", () => {
    test.afterEach(async ({ page }) => {
      await page.goto("/auth/test-login");
    });
    test("shows only the Apply option for users with only the Applications Provider role", async ({
      page,
    }) => {
      await page.goto("/auth/test-login?role=application");
      const applyRadio = page.getByRole("radio", {
        name: copy("pages.home.options.apply.label"),
      });
      const claimRadio = page.getByRole("radio", {
        name: copy("pages.home.options.claim.label"),
      });

      await expect(applyRadio).toBeVisible();
      await expect(claimRadio).not.toBeVisible();
    });
    test("shows only the Claim option for users with only the Claims Provider role", async ({
      page,
    }) => {
      await page.goto("/auth/test-login?role=claims");
      const applyRadio = page.getByRole("radio", {
        name: copy("pages.home.options.apply.label"),
      });
      const claimRadio = page.getByRole("radio", {
        name: copy("pages.home.options.claim.label"),
      });

      await expect(applyRadio).not.toBeVisible();
      await expect(claimRadio).toBeVisible();
    });
  });
});
