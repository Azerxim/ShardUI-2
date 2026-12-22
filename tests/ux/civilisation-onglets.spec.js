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

  // Le gouvernement est dans « Politique », les alliances et les guerres dans « Diplomatie »
  await onglets.getByRole("tab", { name: "Politique" }).click();
  await expect(page.getByRole("tabpanel", { name: "Politique" }).getByRole("heading", { name: /Gouvernement de/ })).toBeVisible();
  await onglets.getByRole("tab", { name: "Diplomatie" }).click();
  await expect(page.getByRole("tabpanel", { name: "Diplomatie" }).getByRole("heading", { name: "Alliances" })).toBeVisible();
  await expect(page.getByRole("tabpanel", { name: "Diplomatie" }).getByRole("heading", { name: "Guerres" })).toBeVisible();
  await expect(colonne).not.toContainText("Gouvernement");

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

for (const largeur of [390, 1024]) test(`sur un écran de ${largeur} px, les onglets passent à la ligne sans barre de défilement`, async ({ page }) => {
  await page.setViewportSize({ width: largeur, height: 844 });
  await page.goto(`/civilisation/${civilisationId}`);
  await expect(page.getByRole("tab", { name: "Historique" })).toBeVisible();
  const deborde = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  expect(deborde).toBe(false);
  // Les onglets passent à la ligne : aucune barre de défilement dans la barre d'onglets
  const barre = page.getByRole("tablist", { name: /Fiche de/ });
  expect(await barre.evaluate((el) => el.scrollWidth > el.clientWidth + 1)).toBe(false);
});
