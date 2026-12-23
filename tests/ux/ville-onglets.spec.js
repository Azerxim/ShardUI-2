import { test, expect } from "@playwright/test";
import { apiGet, apiPost, blockExternalRequests, createSession, signIn, uniqueSuffix } from "./helpers.js";

// Fiches d'une ville et d'un quartier rangées en onglets, comme celle d'une civilisation : la présentation d'abord, la
// colonne de droite visible sur tous les onglets, l'adresse qui suit l'onglet, les liens vers une section intérieure
// (#batiments, #inventaire, #marches) qui ouvrent le bon onglet, et le lien court /ville/:id.
let civilisationId;
let ville;
let quartier;

test.beforeAll(async () => {
  const fondateur = await createSession("villeonglets");
  const [dimension] = await apiGet("/cartographie/dimensions/read");
  civilisationId = (await apiPost("/civilisations/create", fondateur.token, { title: `Rangement ${uniqueSuffix()}`, is_public: true })).civilisation.id;
  ville = await apiPost("/civilisations/villes/create", fondateur.token, {
    title: `Ordonne ${uniqueSuffix()}`, civilisation_id: civilisationId, dimension_id: dimension?.id ?? 1, x: 5, z: 5, is_capital: false, is_public: true,
    introduction: "Une ville bien tenue.",
  });
  quartier = (await apiPost("/civilisations/quartiers/create", fondateur.token, {
    title: `Rue rangée ${uniqueSuffix()}`, ville_id: ville.id, x: 6, z: 6, is_public: true, description: "Un quartier calme.",
  })).quartier;
});

test.beforeEach(async ({ page }) => {
  await blockExternalRequests(page);
});

test("la fiche d'une ville s'ouvre sur la présentation ; chaque onglet garde la colonne de droite", async ({ page }) => {
  await page.goto(`/civilisation/${civilisationId}/ville/${ville.id}`);
  const onglets = page.getByRole("tablist", { name: /Fiche de/ });
  await expect(onglets.getByRole("tab", { name: "Présentation" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel", { name: "Présentation" })).toContainText("Une ville bien tenue.");
  const colonne = page.getByRole("complementary", { name: "En bref" });
  await expect(colonne).toContainText("Habitants");

  await onglets.getByRole("tab", { name: "Quartiers" }).click();
  await expect(page).toHaveURL(/#quartiers$/);
  await expect(page.getByRole("tabpanel", { name: "Quartiers" })).toContainText(quartier.title);
  await onglets.getByRole("tab", { name: "Politique" }).click();
  await expect(page.getByRole("tabpanel", { name: "Politique" }).getByRole("heading", { name: "Gouvernement de la ville" })).toBeVisible();
  await expect(colonne).toContainText("Habitants");

  // Les chiffres clés mènent à leur onglet
  await colonne.getByRole("link", { name: /Habitants/ }).click();
  await expect(onglets.getByRole("tab", { name: "Bâtiments" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#batiments")).toBeVisible();
  // Elle reste à droite des bâtiments
  const droite = await colonne.boundingBox();
  const gauche = await page.locator("#batiments").boundingBox();
  expect(droite.x).toBeGreaterThanOrEqual(gauche.x + gauche.width);
  await colonne.getByRole("link", { name: /Magasin/ }).click();
  await expect(onglets.getByRole("tab", { name: "Commerces" })).toHaveAttribute("aria-selected", "true");
});

test("le lien court /ville/:id mène à la fiche, dans l'onglet de la section visée", async ({ page }) => {
  await page.goto(`/ville/${ville.id}#marches`);
  await expect(page).toHaveURL(new RegExp(`/civilisation/${civilisationId}/ville/${ville.id}#marches$`));
  await expect(page.getByRole("tab", { name: "Commerces" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#marches")).toBeVisible();

  await page.goto(`/ville/${ville.id}#batiments`);
  await expect(page.getByRole("tab", { name: "Bâtiments" })).toHaveAttribute("aria-selected", "true");
  // Ancien nom de l'onglet
  await page.goto(`/ville/${ville.id}#quartiers`);
  await page.goto(`/ville/${ville.id}#economie`);
  await expect(page.getByRole("tab", { name: "Bâtiments" })).toHaveAttribute("aria-selected", "true");
  // Un visiteur qui suit un lien vers l'inventaire apprend pourquoi il ne le voit pas
  await page.goto(`/ville/${ville.id}#inventaire`);
  await expect(page.locator("#inventaire")).toContainText("réservé aux membres");
});

test("la fiche d'un quartier est rangée en onglets", async ({ page }) => {
  await page.goto(`/quartier/${quartier.id}`);
  const onglets = page.getByRole("tablist", { name: /Fiche de/ });
  await expect(page.getByRole("tabpanel", { name: "Présentation" })).toContainText("Un quartier calme.");
  await page.getByRole("complementary", { name: "En bref" }).getByRole("link", { name: /Religion/ }).click();
  await expect(onglets.getByRole("tab", { name: "Religions" })).toHaveAttribute("aria-selected", "true");
  await onglets.getByRole("tab", { name: "Personnages" }).click();
  await expect(page).toHaveURL(/#personnages$/);
});

for (const largeur of [390, 1024]) test(`sur un écran de ${largeur} px, la fiche d'une ville ne défile pas de côté`, async ({ page }) => {
  await page.setViewportSize({ width: largeur, height: 844 });
  await page.goto(`/civilisation/${civilisationId}/ville/${ville.id}`);
  await expect(page.getByRole("tab", { name: "Historique" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false);
  const barre = page.getByRole("tablist", { name: /Fiche de/ });
  expect(await barre.evaluate((el) => el.scrollWidth > el.clientWidth + 1)).toBe(false);
});

test("un joueur crée un commerce depuis la ville : son siège y est placé", async ({ page, context }) => {
  const marchand = await createSession("marchandville");
  await signIn(context, marchand);
  await page.goto(`/civilisation/${civilisationId}/ville/${ville.id}#commerces`);
  await page.getByRole("button", { name: "Créer un commerce" }).click();
  const fenetre = page.locator("dialog[open]");
  await expect(fenetre).toContainText(`Créer un commerce à ${ville.title}`);
  const nom = `Échoppe ${uniqueSuffix()}`;
  await fenetre.getByPlaceholder("Nom du commerce").fill(nom);
  await fenetre.getByRole("button", { name: "Ajouter", exact: true }).click();
  const lien = page.getByRole("tabpanel", { name: "Commerces" }).getByRole("link", { name: new RegExp(nom) });
  await expect(lien).toContainText("Siège");
  await lien.click();
  await expect(page.getByRole("heading", { name: nom, level: 1 })).toBeVisible();
  await expect(page.locator("[id^=magasin-]")).toContainText("X 5 · Z 5");
});

test("un visiteur est invité à se connecter pour créer un commerce", async ({ page }) => {
  await page.goto(`/civilisation/${civilisationId}/ville/${ville.id}#commerces`);
  await page.getByRole("button", { name: "Créer un commerce" }).click();
  await expect(page.locator(".alerte")).toContainText("Connectez-vous pour créer un commerce");
});
