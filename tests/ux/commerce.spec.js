import { test, expect } from "@playwright/test";
import { API_URL, apiGet, apiPost, blockExternalRequests, createSession, readAlert, signIn, uniqueSuffix } from "./helpers.js";

// Commerce du système de production (docs/PLAN_PRODUCTION.md lot 5) : deux civilisations reliées par une route avec
// caravanier. Depuis la section « Commerce » de sa fiche, le dirigeant de l'une cède des fers libres de son
// inventaire à l'autre, jusqu'à une date RP ; ils arrivent dans l'inventaire de l'acheteur, dont la forge s'en sert,
// puis il y renonce. Le commerce n'est visible que des membres.
test.describe.configure({ mode: "serial" });

let fondateur;
let voisin;
let curieux;
let civilisationId;
let autreId;
let val;
let nuit;

const section = (page) => page.locator("main.container #commerce");

test.beforeAll(async () => {
  fondateur = await createSession("marchand");
  voisin = await createSession("acheteur");
  curieux = await createSession("curieux");
  const [dimension] = await apiGet("/cartographie/dimensions/read");
  const dimension_id = dimension?.id ?? 1;
  civilisationId = (await apiPost("/civilisations/create", fondateur.token, { title: `Comptoir ${uniqueSuffix()}`, is_public: true })).civilisation.id;
  autreId = (await apiPost("/civilisations/create", voisin.token, { title: `Havre ${uniqueSuffix()}`, is_public: true })).civilisation.id;
  const ville = (token, title, civilisation_id, x) => apiPost("/civilisations/villes/create", token, {
    title: `${title} ${uniqueSuffix()}`, civilisation_id, dimension_id, x, z: 0, is_capital: false, is_public: true,
  });
  val = await ville(fondateur.token, "Val", civilisationId, 0);
  nuit = await ville(voisin.token, "Nuit", autreId, 300);
  await apiPost("/score-rp/batiments", fondateur.token, { ville_id: val.id, type: "mine", nom: "Mine du Val" });
  await apiPost("/score-rp/batiments", voisin.token, { ville_id: nuit.id, type: "forge", nom: "Forge de Nuit" });
  const score = await apiPost("/score-rp/connexions", fondateur.token, {
    ville_id: val.id, autre_ville_id: nuit.id, type: "route", longueur: 300, caravanier: true,
  });
  const route = score.connexions.find((c) => c.entre_civilisations);
  await apiPost(`/score-rp/connexions/${route.id}/accepter?depuis=${nuit.id}`, voisin.token, {});
});

test("le commerce n'est visible que des membres", async () => {
  expect((await fetch(`${API_URL}/score-rp/civilisation/${civilisationId}/commerce`)).status).toBe(401);
  const reponse = await fetch(`${API_URL}/score-rp/civilisation/${civilisationId}/commerce`, { headers: { Authorization: `Bearer ${curieux.token}` } });
  expect(reponse.status).toBe(403);
});

test("le dirigeant cède quatre fers depuis la fiche de sa civilisation", async ({ page, context }) => {
  await blockExternalRequests(page);
  await signIn(context, fondateur);
  await page.goto(`/civilisation/${civilisationId}#commerce`);
  await expect(section(page)).toContainText("Liaisons commerciales");
  await expect(section(page)).toContainText("Libres : 6 × Fer");

  await section(page).getByRole("button", { name: "Céder" }).click();
  const fenetre = page.locator("dialog[open]");
  await fenetre.getByLabel("Nombre").fill("4");
  await fenetre.getByRole("button", { name: "2 ans" }).click();
  await fenetre.getByRole("button", { name: "Céder", exact: true }).click();

  const cedee = section(page).locator("li[data-cession]");
  await expect(cedee).toContainText("4 × Fer");
  await expect(cedee).toContainText("Cédé à");
  await expect(cedee).toContainText(nuit.title);
  await expect(cedee).toContainText("4 / 4 livrés");
  await expect(section(page)).toContainText("Libres : 2 × Fer");
});

test("les fers arrivent dans l'inventaire de l'acheteur, sa forge s'en sert, puis il y renonce", async ({ page, context }) => {
  await blockExternalRequests(page);
  await signIn(context, voisin);
  await page.goto(`/civilisation/${autreId}#commerce`);
  await expect(section(page).locator("li[data-cession]")).toContainText("Reçu de");

  // La forge de Nuit produit deux armes avec les fers achetés (2 chacune)
  const batiments = page.locator("main.container #batiments");
  const forge = batiments.locator("li[data-batiment]").filter({ hasText: "Forge de Nuit" });
  await page.goto(`/civilisation/${autreId}/ville/${nuit.id}#batiments`);
  await page.getByRole("tab", { name: "Inventaire" }).click();
  await expect(page.locator('#inventaire [data-item="fer"]')).toHaveAttribute("data-libre", "4");
  await expect(page.locator('[data-detail="fer"]')).toContainText("Acheté à");
  await page.getByRole("tab", { name: "Bâtiments" }).click();
  await forge.getByRole("button", { name: "Forge de Nuit" }).click();
  const fenetre = page.locator("dialog[open]");
  await fenetre.getByRole("button", { name: "Armes légères : un de plus" }).click();
  await fenetre.getByRole("button", { name: "Armes légères : un de plus" }).click();
  await fenetre.getByRole("button", { name: "Enregistrer" }).click();
  await expect(forge.locator('[data-case="armes"]:not([data-etat])')).toHaveCount(2);

  await page.goto(`/civilisation/${autreId}#commerce`);
  await section(page).locator("li[data-cession]").getByRole("button", { name: "Renoncer" }).click();
  await readAlert(page);
  await expect(section(page).getByText("Cessions terminées (1)")).toBeVisible();
  await expect(section(page).locator("> div li[data-cession]")).toHaveCount(0);

  // Sans fer, la forge passe en manque
  await page.goto(`/civilisation/${autreId}/ville/${nuit.id}#batiments`);
  await expect(forge.locator('[data-case="armes"][data-etat="manque"]')).toHaveCount(2);
  await expect(forge).toContainText("Manque 4 × fer");
});

test("le cédant ne peut ni renoncer à la cession ni supprimer la mine qui la fournit", async () => {
  const mine = (await apiGet(`/score-rp/ville/${val.id}`)).batiments.find((b) => b.nom === "Mine du Val");
  const commerce = await fetch(`${API_URL}/score-rp/civilisation/${civilisationId}/commerce`, { headers: { Authorization: `Bearer ${fondateur.token}` } }).then((r) => r.json());
  expect(commerce.donnees).toEqual([]);
  const cession = await apiPost("/score-rp/cessions", fondateur.token, { ville_id: val.id, acheteur_id: autreId, item: "fer", nombre: 1, fin_rp: commerce.closes[0].fin_rp });
  const id = cession.donnees[0].id;
  await expect(apiPost(`/score-rp/cessions/${id}/annuler`, fondateur.token, {})).rejects.toThrow(/403/);
  const suppression = await fetch(`${API_URL}/score-rp/batiments/${mine.id}`, { method: "DELETE", headers: { Authorization: `Bearer ${fondateur.token}` } });
  expect(suppression.status).toBe(400);
  // Pas plus que ce qui est libre
  await expect(apiPost("/score-rp/cessions", fondateur.token, { ville_id: val.id, acheteur_id: autreId, item: "fer", nombre: 6, fin_rp: commerce.closes[0].fin_rp })).rejects.toThrow(/400/);
});
