import { test, expect } from "@playwright/test";
import { apiGet, apiPost, blockExternalRequests, createSession, uniqueSuffix } from "./helpers.js";

// Fiche d'une civilisation rangée en onglets : la présentation d'abord, la colonne de droite (chiffres clés,
// gouvernement) visible sur tous les onglets, l'adresse qui suit l'onglet, et les liens vers une section intérieure
// (#score-rp, #elections…) qui ouvrent le bon onglet.
let civilisationId;
let ville;

test.beforeAll(async () => {
  const fondateur = await createSession("onglets");
  const [dimension] = await apiGet("/cartographie/dimensions/read");
  civilisationId = (await apiPost("/civilisations/create", fondateur.token, { title: `Onglets ${uniqueSuffix()}`, is_public: true, description: "Un royaume rangé." })).civilisation.id;
  ville = await apiPost("/civilisations/villes/create", fondateur.token, {
    title: `Rangeval ${uniqueSuffix()}`, civilisation_id: civilisationId, dimension_id: dimension?.id ?? 1, x: 0, z: 0, is_capital: false, is_public: true,
  });
});

test.beforeEach(async ({ page }) => {
  await blockExternalRequests(page);
});

test("la fiche s'ouvre sur la présentation ; chaque onglet garde la colonne de droite", async ({ page }) => {
  await page.goto(`/civilisation/${civilisationId}`);
  const onglets = page.getByRole("tablist", { name: /Fiche de/ });
  await expect(onglets.getByRole("tab", { name: "Présentation" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel", { name: "Présentation" })).toContainText("Un royaume rangé.");
  await expect(page.locator("#score-rp")).toBeHidden();
  const colonne = page.getByRole("complementary", { name: "En bref" });
  await expect(colonne).toContainText("Habitants");

  await onglets.getByRole("tab", { name: "Villes" }).click();
  await expect(page).toHaveURL(/#villes$/);
  await expect(page.getByRole("tabpanel", { name: "Villes" })).toContainText(ville.title);
  await expect(page.getByRole("tabpanel", { name: "Présentation" })).toBeHidden();
  await expect(colonne).toContainText("Habitants");

  // Clavier : flèche droite vers l'onglet suivant
  await onglets.getByRole("tab", { name: "Villes" }).press("ArrowRight");
  await expect(onglets.getByRole("tab", { name: "Économie" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#score-rp")).toBeVisible();
});

test("un lien vers une section ouvre son onglet", async ({ page }) => {
  await page.goto(`/civilisation/${civilisationId}#score-rp`);
  await expect(page.getByRole("tab", { name: "Économie" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#score-rp")).toBeVisible();

  await page.goto(`/civilisation/${civilisationId}#historique`);
  await expect(page.getByRole("tab", { name: "Historique" })).toHaveAttribute("aria-selected", "true");

  // Les chiffres clés de la colonne mènent au score, dans l'onglet Économie
  await page.goto(`/civilisation/${civilisationId}`);
  await page.getByRole("complementary", { name: "En bref" }).getByRole("link", { name: /Habitants/ }).click();
  await expect(page.getByRole("tab", { name: "Économie" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#score-rp")).toBeVisible();
});

test("sur téléphone, les onglets passent à la ligne sans faire défiler la page de côté", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/civilisation/${civilisationId}`);
  await expect(page.getByRole("tab", { name: "Historique" })).toBeVisible();
  const deborde = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  expect(deborde).toBe(false);
});
