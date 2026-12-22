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
  await expect(page.getByText("Seuls les administrateurs gèrent les bâtiments du score RP.")).toBeVisible();
});

test("l'administrateur ajoute un bâtiment à bonus, le modifie puis le supprime", async ({ page, context }) => {
  await signIn(context, admin);
  await page.goto("/admin/score-rp");
  await expect(page.getByRole("heading", { name: /Bâtiments \(\d+\)/ })).toBeVisible();

  await page.getByRole("button", { name: "Ajouter" }).click();
  const fenetre = page.locator("dialog[open]");
  await fenetre.getByLabel("Nom du type de bâtiment").fill("Moulin à vent");
  await expect(fenetre.getByLabel("Identifiant du type")).toHaveValue("moulin_a_vent");
  await fenetre.getByLabel("Identifiant du type").fill(cle);
  await choisir(fenetre, "bonus");
  await expect(fenetre.getByRole("button", { name: "Ajouter" })).toBeDisabled();   // ni item brut ni item fini
  await fenetre.getByRole("group", { name: "Items bruts acceptés" }).getByText("Blé", { exact: true }).click();
  await choisir(fenetre, "pain");
  await fenetre.getByLabel("Sources au plus").fill("2");
  await fenetre.getByRole("button", { name: "Ajouter" }).click();

  const ligne = page.locator(`li[data-type="${cle}"]`);
  await expect(ligne).toContainText("Moulin à vent");
  await expect(ligne).toContainText("ajouté");
  await expect(ligne).toContainText("Blé → Pain · 2 sources");
  let catalogue = await apiGet("/score-rp/catalogue");
  expect(catalogue.batiments.find((b) => b.type === cle)).toMatchObject({ categorie: "bonus", item: "pain", sources_max: 2 });

  // Modifier : nom et taux propre retiré (le taux général s'applique)
  await ligne.getByRole("button", { name: "Modifier Moulin à vent" }).click();
  await fenetre.getByLabel("Nom du type de bâtiment").fill("Moulin banal");
  await fenetre.getByLabel("Sources au plus").fill("");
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
  const places = page.getByLabel("Places d'une source", { exact: true });
  await expect(places).toHaveValue("3");
  await places.fill("4");
  await page.getByRole("button", { name: "Enregistrer les taux" }).click();
  await expect(page.getByText("Valeur d'origine : 3.")).toBeVisible();
  expect((await apiGet("/score-rp/catalogue")).constantes.places_par_source).toBe(4);
  await expect(page.locator('li[data-type="mine"]')).toContainText("4 places (taux général)");

  await places.fill("3");
  await page.getByRole("button", { name: "Enregistrer les taux" }).click();
  await expect(page.getByText("Valeur d'origine : 3.")).toHaveCount(0);
  expect((await apiGet("/score-rp/catalogue")).constantes.places_par_source).toBe(3);
});
