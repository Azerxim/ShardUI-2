import { test, expect } from "@playwright/test";
import { apiGet, apiPost, blockExternalRequests, choisir, createSession, signIn, uniqueSuffix } from "./helpers.js";

// Une source (mine, champ…) peut être confiée à un commerce que l'on dirige : facultatif, affiché des deux côtés, et les dirigeants du
// commerce peuvent s'en retirer (Shard-API score_rp, commerce_id).
test.describe.configure({ mode: "serial" });

let roi;
let marchand;
let adresseVille;
let commerce;
let etranger;

const ligne = (page, nom) => page.locator("main.container #batiments li[data-batiment]", { hasText: nom });

test.beforeAll(async () => {
  roi = await createSession("roisource");
  marchand = await createSession("marchand");
  const [dimension] = await apiGet("/cartographie/dimensions/read");
  const civ = (await apiPost("/civilisations/create", roi.token, { title: `Mines ${uniqueSuffix()}`, is_public: true })).civilisation.id;
  const ville = await apiPost("/civilisations/villes/create", roi.token, {
    title: `Puits ${uniqueSuffix()}`, civilisation_id: civ, dimension_id: dimension?.id ?? 1, x: 0, z: 0, is_capital: false, is_public: true,
  });
  adresseVille = `/civilisation/${civ}/ville/${ville.id}#batiments`;
  commerce = (await apiPost("/commerces/create", marchand.token, { title: `Comptoir ${uniqueSuffix()}`, is_public: true })).commerce;
  await apiPost(`/commerces/members/${commerce.id}/add`, marchand.token, { user_id: roi.user.id, role: "Admin" });
  etranger = (await apiPost("/commerces/create", marchand.token, { title: `Étal ${uniqueSuffix()}`, is_public: true })).commerce;
});

test.beforeEach(async ({ page }) => {
  await blockExternalRequests(page);
});

test("une source se déclare sans commerce, puis se confie à un commerce", async ({ page, context }) => {
  await signIn(context, roi);
  await page.goto(adresseVille);
  await page.locator("#batiments").getByRole("button", { name: "Déclarer" }).first().click();
  const fenetre = page.locator("dialog[open]");
  await choisir(fenetre.getByLabel("Type de bâtiment"), "caserne");
  await expect(fenetre.getByRole("radiogroup", { name: "Commerce exploitant" })).toHaveCount(0);
  await choisir(fenetre.getByLabel("Type de bâtiment"), "mine");
  await expect(fenetre.getByRole("radiogroup", { name: "Commerce exploitant" })).toBeVisible();
  await fenetre.getByLabel("Nom du bâtiment").fill("Mine profonde");
  await fenetre.getByRole("button", { name: "Déclarer" }).click();
  await expect(ligne(page, "Mine profonde")).toBeVisible();
  await expect(ligne(page, "Mine profonde")).not.toContainText("exploité par");

  await ligne(page, "Mine profonde").getByRole("button", { name: "Actions pour Mine profonde" }).click();
  await ligne(page, "Mine profonde").getByRole("button", { name: "Modifier" }).click();
  // Seulement les commerces que l'on dirige
  await expect(fenetre.getByRole("radio", { name: commerce.title })).toBeAttached();
  await expect(fenetre.getByRole("radio", { name: etranger.title })).toHaveCount(0);
  await choisir(fenetre.getByRole("radiogroup", { name: "Commerce exploitant" }), String(commerce.id));
  await fenetre.getByRole("button", { name: "Enregistrer" }).click();
  await expect(fenetre).toHaveCount(0);
  await expect(ligne(page, "Mine profonde").getByRole("link", { name: commerce.title })).toHaveAttribute("href", `/commerce/${commerce.id}#sources`);
});

test("un visiteur voit la source sur la fiche du commerce, sans sa production", async ({ page }) => {
  await page.goto(`/commerce/${commerce.id}`);
  const sources = page.locator("#sources");
  await expect(sources).toContainText("Mine profonde");
  await expect(sources).not.toContainText("Produit");
  await expect(sources.getByRole("button")).toHaveCount(0);
});

test("le dirigeant du commerce voit la production et peut s'en retirer", async ({ page, context }) => {
  await signIn(context, marchand);
  await page.goto(`/commerce/${commerce.id}#sources`);
  const sources = page.locator("#sources");
  await expect(sources).toContainText("Produit 6 × Fer");
  await sources.getByRole("button", { name: "Ne plus exploiter Mine profonde" }).click();
  await page.getByRole("button", { name: "Ne plus exploiter", exact: true }).click();
  await expect(sources).toHaveCount(0);
  await page.goto(adresseVille);
  await expect(ligne(page, "Mine profonde")).toBeVisible();
  await expect(ligne(page, "Mine profonde")).not.toContainText("exploité par");
});
