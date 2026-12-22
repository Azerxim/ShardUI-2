import { test, expect } from "@playwright/test";
import { blockExternalRequests } from "./helpers.js";

// Pages téléchargées à la demande (src/App.jsx) : fichier manquant (services/version.js, FiletErreur) et ancres
const FICHIER = "**/src/pages/religions/ReligionsPage.jsx*";

test("une page dont le fichier manque affiche un message, puis se recharge", async ({ page }) => {
  await blockExternalRequests(page);
  await page.route(FICHIER, (route) => route.abort());
  await page.goto("/religions");
  const message = page.getByRole("alert").filter({ hasText: "Cette page n'a pas pu s'afficher" });
  await expect(message).toBeVisible();
  await page.unroute(FICHIER);
  await message.getByRole("button", { name: "Recharger la page" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /religions/i })).toBeVisible();
});

test("un lien vers une ancre mène à la bonne section", async ({ page }) => {
  await blockExternalRequests(page);
  await page.goto("/#temps-rp");
  await expect(page.locator("#temps-rp")).toBeInViewport();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
});
