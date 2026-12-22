import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("[D9] Playwright abre la aplicación y axe la analiza", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "es-ES");

  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
});
