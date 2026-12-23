import { test, expect } from "@playwright/test";
import { apiPost, blockExternalRequests, createSession, signIn, uniqueSuffix } from "./helpers.js";

// Changement de page sans recharger le site (src/services/navigation.js, components/layout/NavigationInterne.jsx)
test.describe.configure({ mode: "serial" });

const suffixe = uniqueSuffix();
let roi;
let nord;

test.beforeAll(async () => {
  roi = await createSession("nav");
  nord = (await apiPost("/civilisations/create", roi.token, { title: `Nordmark ${suffixe}`, is_public: true })).civilisation.id;
  await apiPost("/civilisations/create", roi.token, { title: `Sudmark ${suffixe}`, is_public: true });
});

test.beforeEach(async ({ page, context }) => {
  await blockExternalRequests(page);
  await page.route(/mcapi\.us/, (route) => route.fulfill({
    json: { status: "success", online: true, players: { now: 18, max: 100, sample: [] }, server: { name: "Paper" } },
  }));
  await signIn(context, roi);
});

// Une marque posée sur la fenêtre disparaît au premier rechargement
const marquer = (page) => page.evaluate(() => { window.sansRecharger = true; });
const marquee = (page) => page.evaluate(() => window.sansRecharger === true);
// L'ancienne page reste affichée jusqu'à l'arrivée de la nouvelle : on attend le titre voulu
const h1 = (page, nom) => page.locator("main.container").getByRole("heading", { level: 1, name: nom });

test("d'une page à l'autre, le site n'est pas rechargé et l'état du serveur reste affiché", async ({ page }) => {
  let releves = 0;
  page.on("request", (requete) => { if (requete.url().includes("mcapi.us")) releves += 1; });
  await page.goto("/codex");
  await expect(page.locator("#player")).toHaveText("18");
  const avant = releves;
  await marquer(page);
  await page.locator(".navbar").getByRole("link", { name: /^Ma civilisation/ }).click();
  await expect(h1(page, `Nordmark ${suffixe}`)).toBeVisible();
  await expect(page).toHaveTitle(new RegExp(`Nordmark ${suffixe}`));
  await expect(page.locator("#player")).toHaveText("18");
  expect(releves).toBe(avant);
  expect(await marquee(page)).toBe(true);
});

test("d'une fiche à une autre du même genre, puis en arrière : chaque fiche a ses données", async ({ page }) => {
  await page.goto(`/civilisation/${nord}`);
  await expect(h1(page, `Nordmark ${suffixe}`)).toBeVisible();
  await marquer(page);
  await page.locator(".navbar").getByRole("button", { name: "Menu" }).click();
  await page.locator("#panneau-menu").getByRole("link", { name: `Sudmark ${suffixe}` }).click();
  await expect(h1(page, `Sudmark ${suffixe}`)).toBeVisible();
  await expect(page.locator("#panneau-menu")).not.toBeInViewport();
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`/civilisation/${nord}$`));
  await expect(h1(page, `Nordmark ${suffixe}`)).toBeVisible();
  expect(await marquee(page)).toBe(true);
});

test("on arrive en haut de page, et on retrouve sa place en revenant en arrière", async ({ page }) => {
  await page.goto("/codex");
  await marquer(page);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight)).toBeGreaterThan(3000);
  await page.evaluate(() => window.scrollTo(0, 1500));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(1500);
  await page.locator(".navbar").getByRole("link", { name: /^Ma civilisation/ }).click();
  await expect(h1(page, `Nordmark ${suffixe}`)).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await page.goBack();
  await expect(page).toHaveURL(/\/codex/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(1400);
  expect(await page.evaluate(() => window.scrollY)).toBeLessThan(1600);
  expect(await marquee(page)).toBe(true);
});

test("un lien vers un onglet d'une autre page l'ouvre ; Ctrl + clic ouvre un nouvel onglet", async ({ page, context }) => {
  await page.goto("/mon-royaume");
  await marquer(page);
  const economie = page.getByRole("navigation", { name: "Raccourcis de la civilisation" }).getByRole("link", { name: "Économie" });
  const [autre] = await Promise.all([context.waitForEvent("page"), economie.click({ modifiers: ["ControlOrMeta"] })]);
  await autre.close();
  await expect(page).toHaveURL(/\/mon-royaume$/);
  await economie.click();
  await expect(page).toHaveURL(/#economie$/);
  await expect(page.getByRole("tab", { name: "Économie" })).toHaveAttribute("aria-selected", "true");
  expect(await marquee(page)).toBe(true);
});

test("tant que la page suivante n'est pas reçue, l'ancienne reste et un filet le signale", async ({ page }) => {
  let repondre;
  const attente = new Promise((resolve) => { repondre = resolve; });
  await page.route("**/src/pages/calendrier/CalendrierPage.jsx*", async (route) => { await attente; await route.continue(); });
  await page.goto("/codex");
  await marquer(page);
  await page.locator(".navbar").getByRole("button", { name: "Menu" }).click();
  await page.locator("#panneau-menu").getByRole("link", { name: "Calendrier" }).click();
  await expect(page.locator(".filet-navigation")).toBeAttached();
  await expect(page.locator(".navbar")).toBeAttached();
  repondre();
  await expect(page).toHaveTitle("Calendrier - Tetrago");
  await expect(page.locator(".filet-navigation")).toHaveCount(0);
  expect(await marquee(page)).toBe(true);
});
