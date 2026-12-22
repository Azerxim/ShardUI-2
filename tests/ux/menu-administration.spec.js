import { test, expect } from "@playwright/test";
import { blockExternalRequests, createSession, makeAdmin, makeModerateur, signIn } from "./helpers.js";

// Les liens d'administration sont dans le panneau du compte, plus dans le menu de navigation : clé rouge pour les
// administrateurs seuls, clé jaune pour les modérateurs RP aussi.
test.describe.configure({ mode: "serial" });

let admin;
let moderateur;

test.beforeAll(async () => {
  admin = await createSession("admin-menu");
  makeAdmin(admin.account.username);
  moderateur = await createSession("modo-menu");
  makeModerateur(moderateur.account.username);
});

test.beforeEach(async ({ page }) => {
  await blockExternalRequests(page);
});

const ouvrirCompte = async (page) => {
  await page.locator(".navbar").getByRole("button", { name: "Mon compte" }).click();
  const panneau = page.locator("#panneau-compte");
  await expect(panneau).toBeInViewport();
  return panneau;
};

test("un administrateur trouve toute l'administration dans son compte, plus dans le menu", async ({ page, context }) => {
  await signIn(context, admin);
  await page.goto("/");
  const panneau = await ouvrirCompte(page);
  await expect(panneau.getByText("Administration", { exact: true })).toBeVisible();
  for (const [nom, href] of [["Utilisateurs", "/users"], ["API", "https://api.tetrago.fr"], ["Dimensions", "/admin/dimensions"],
    ["Statistiques du monde", "/admin/monde"], ["Bâtiments des Ouvrages Tempérance", "/admin/score-rp"], ["Tableau de bord RP", "/moderation"], ["Espèces et classes", "/admin/personnages"]]) {
    await expect(panneau.getByRole("link", { name: nom })).toHaveAttribute("href", href);
  }
  await page.keyboard.press("Escape");

  await page.locator(".navbar").getByRole("button", { name: "Menu" }).click();
  const menu = page.locator("#panneau-menu");
  await expect(menu).toBeInViewport();
  await expect(menu.getByText("Administration", { exact: true })).toHaveCount(0);
  await expect(menu.locator('a[href="/moderation"], a[href="/admin/dimensions"]')).toHaveCount(0);
});

test("un modérateur RP n'y voit que ses liens", async ({ page, context }) => {
  await signIn(context, moderateur);
  await page.goto("/");
  const panneau = await ouvrirCompte(page);
  await expect(panneau.getByText("Administration", { exact: true })).toBeVisible();
  await expect(panneau.getByRole("link", { name: "Tableau de bord RP" })).toBeVisible();
  await expect(panneau.getByRole("link", { name: "Espèces et classes" })).toBeVisible();
  await expect(panneau.locator('a[href="/users"], a[href="/admin/dimensions"], a[href="/admin/monde"], a[href="/admin/score-rp"]')).toHaveCount(0);
});
