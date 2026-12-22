import { test, expect } from "@playwright/test";
import { API_URL, apiGet, blockExternalRequests, createSession, makeAdmin, signIn, uniqueSuffix, choisir } from "./helpers.js";

// Bâtiments du score RP (administrateurs) : taux généraux, bâtiments ajoutés, modifiés, retirés et rétablis
// (Shard-API score_rp/admin.py). Le catalogue est partagé par toute l'API de test : chaque test remet tout en place.
test.describe.configure({ mode: "serial" });

let admin;
let joueur;
const cle = `moulin_${uniqueSuffix()}`.replace(/[^a-z0-9_]/g, "");

const api = async (method, path, token, body) => {
  const response = await fetch(`${API_URL}${path}`, { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: response.status, data: await response.json().catch(() => ({})) };
};

test.beforeAll(async () => {
  admin = await createSession("intendant");
  makeAdmin(admin.account.username);
  admin.user = { ...admin.user, is_admin: true };
  joueur = await createSession("maitre-oeuvre");
});

test.beforeEach(async ({ page }) => {
  await blockExternalRequests(page);
});

test("la page et ses routes sont réservées aux administrateurs", async ({ page, context }) => {
  expect((await api("GET", "/score-rp/admin/catalogue", joueur.token)).status).toBe(403);
  expect((await api("PUT", "/score-rp/admin/reglages", joueur.token, { valeurs: { places_par_source: 5 } })).status).toBe(403);
  await signIn(context, joueur);
  await page.goto("/admin/score-rp");
  await expect(page.getByText("Seuls les administrateurs gèrent les bâtiments des Ouvrages Tempérance.")).toBeVisible();
});

test("l'administrateur ajoute un bâtiment à bonus, le modifie puis le supprime", async ({ page, context }) => {
  await signIn(context, admin);
  await page.goto("/admin/score-rp");
  await expect(page.getByRole("heading", { name: /Bâtiments \(\d+\)/ })).toBeVisible();

  await page.getByRole("heading", { name: /Bâtiments \(\d+\)/ }).locator("xpath=ancestor::section[1]").getByRole("button", { name: "Ajouter" }).click();
  const fenetre = page.locator("dialog[open]");
  await fenetre.getByLabel("Nom du type de bâtiment").fill("Moulin à vent");
  await expect(fenetre.getByLabel("Identifiant du type")).toHaveValue("moulin_a_vent");
  await fenetre.getByLabel("Identifiant du type").fill(cle);
  await choisir(fenetre, "bonus");
  await expect(fenetre.getByRole("button", { name: "Ajouter", exact: true })).toBeDisabled();   // aucune recette
  await fenetre.getByRole("button", { name: "Ajouter une recette" }).click();
  await choisir(fenetre.locator('[data-recette="0"]'), "pain");
  await expect(fenetre.getByRole("button", { name: "Ajouter", exact: true })).toBeDisabled();   // ingrédient sans item
  await fenetre.getByRole("group", { name: "Bruts, ingrédient 1 de la recette 1" }).getByText("Blé", { exact: true }).click();
  await fenetre.getByRole("group", { name: "Bruts, ingrédient 1 de la recette 1" }).getByText("Pomme de terre", { exact: true }).click();
  await fenetre.getByLabel("Production au plus").fill("2");
  await fenetre.getByRole("button", { name: "Ajouter", exact: true }).click();

  const ligne = page.locator(`li[data-type="${cle}"]`);
  await expect(ligne).toContainText("Moulin à vent");
  await expect(ligne).toContainText("ajouté");
  await expect(ligne).toContainText("Pain ← 2 Blé ou Pomme de terre · 2 au plus");
  let catalogue = await apiGet("/score-rp/catalogue");
  expect(catalogue.batiments.find((b) => b.type === cle)).toMatchObject({
    categorie: "bonus", production_max: 2, cout_civil: 1, recettes: [{ item: "pain", entrees: { "ble|patate": 2 }, complexe: false }],
  });

  // Modifier : nom et taux propre retiré (le taux général s'applique)
  await ligne.getByRole("button", { name: "Modifier Moulin à vent" }).click();
  await fenetre.getByLabel("Nom du type de bâtiment").fill("Moulin banal");
  await fenetre.getByLabel("Production au plus").fill("");
  await fenetre.getByRole("button", { name: "Enregistrer" }).click();
  await expect(ligne).toContainText("Moulin banal");
  await expect(ligne).toContainText("(taux général)");

  await ligne.getByRole("button", { name: "Supprimer Moulin banal" }).click();
  await page.locator("dialog[open]").getByRole("button", { name: "Supprimer" }).click();
  await expect(ligne).toHaveCount(0);
  catalogue = await apiGet("/score-rp/catalogue");
  expect(catalogue.batiments.some((b) => b.type === cle)).toBe(false);
});

test("un bâtiment nécessaire aux règles ne se supprime pas ; un bâtiment d'origine se retire et se rétablit", async ({ page, context }) => {
  await signIn(context, admin);
  await page.goto("/admin/score-rp");
  await expect(page.locator('li[data-type="port"]').getByRole("button", { name: "Supprimer Port" })).toBeDisabled();

  const ambassade = page.locator('main li[data-type="ambassade"]');
  await ambassade.getByRole("button", { name: "Supprimer Ambassade" }).click();
  await page.locator("dialog[open]").getByRole("button", { name: "Supprimer" }).click();
  const retiree = page.getByRole("heading", { name: /Bâtiments retirés/ }).locator("xpath=ancestor::section[1]").locator('li[data-type="ambassade"]');
  await expect(retiree).toBeVisible();
  await retiree.getByRole("button", { name: "Rétablir" }).click();
  await expect(page.getByRole("heading", { name: /Bâtiments retirés/ })).toHaveCount(0);
  await expect(page.locator('li[data-type="ambassade"]')).toBeVisible();
});

test("l'administrateur change les taux, puis rend les valeurs d'origine", async ({ page, context }) => {
  await signIn(context, admin);
  await page.goto("/admin/score-rp");
  const places = page.getByLabel("Items d'une source", { exact: true });
  await expect(places).toHaveValue("6");
  await places.fill("5");
  await page.getByRole("button", { name: "Enregistrer les taux" }).click();
  await expect(page.getByText("Valeur d'origine : 6.")).toBeVisible();
  expect((await apiGet("/score-rp/catalogue")).constantes.places_par_source).toBe(5);
  await expect(page.locator('li[data-type="mine"]')).toContainText("5 items (taux général)");
  await expect(page.locator('li[data-type="immeuble"]')).toContainText("2 emplacements");

  await places.fill("6");
  await page.getByRole("button", { name: "Enregistrer les taux" }).click();
  await expect(page.getByText("Valeur d'origine : 6.")).toHaveCount(0);
  expect((await apiGet("/score-rp/catalogue")).constantes.places_par_source).toBe(6);
});

test("l'administrateur ajoute un item complexe, puis le supprime", async ({ page, context }) => {
  const item = `festin_${uniqueSuffix()}`.replace(/[^a-z0-9_]/g, "");
  await signIn(context, admin);
  await page.goto("/admin/score-rp");
  const section = page.getByRole("heading", { name: /Items complexes \(\d+\)/ }).locator("xpath=ancestor::section[1]");
  await section.getByRole("button", { name: "Ajouter" }).click();
  const fenetre = page.locator("dialog[open]");
  await fenetre.getByLabel("Nom de l'item").fill("Festin");
  await expect(fenetre.getByLabel("Identifiant de l'item")).toHaveValue("festin");
  await fenetre.getByLabel("Identifiant de l'item").fill(item);
  await expect(fenetre.getByRole("button", { name: "Ajouter" })).toBeDisabled();   // aucun bâtiment
  await fenetre.getByRole("group", { name: "Bâtiments qui le reçoivent" }).getByText("Maison", { exact: true }).click();
  await fenetre.getByRole("button", { name: "Ajouter" }).click();

  const ligne = page.locator(`li[data-item="${item}"]`);
  await expect(ligne).toContainText("+2 UC pour Maison");
  await expect(ligne).toContainText("aucun bâtiment ne le produit");
  expect((await apiGet("/score-rp/catalogue")).items_complexes.find((i) => i.item === item)).toMatchObject({ donne_a: ["maison"], points: 2 });
  // Un item complexe d'origine ne se supprime pas
  await expect(page.locator('li[data-item="vin"]').getByRole("button", { name: "Supprimer Vin" })).toBeDisabled();

  await ligne.getByRole("button", { name: "Supprimer Festin" }).click();
  await page.locator("dialog[open]").getByRole("button", { name: "Supprimer" }).click();
  await expect(ligne).toHaveCount(0);
  expect((await apiGet("/score-rp/catalogue")).items_complexes.some((i) => i.item === item)).toBe(false);
});
