import { test, expect } from "@playwright/test";
import { apiGet, apiPost, blockExternalRequests, createSession, signIn, uniqueSuffix, choisir } from "./helpers.js";

// Connexions du score RP (PLAN_SCORE_RP.md lot 6) : depuis la fiche d'une ville, ses dirigeants la relient à une autre
// ville de la civilisation (ouverte aussitôt, les points s'additionnent) ou proposent une connexion à une autre
// civilisation, dont les dirigeants acceptent depuis la fiche de leur ville. Une route trop longue demande un cartographe.
test.describe.configure({ mode: "serial" });

let fondateur;
let voisin;
let civilisationId;
let val;
let mont;
let nuit;

const section = (page) => page.locator("main.container #batiments");
const connexion = (page, ville) => section(page).locator("li[data-connexion]").filter({ hasText: ville });

test.beforeAll(async () => {
  fondateur = await createSession("relieur");
  voisin = await createSession("voisin");
  const [dimension] = await apiGet("/cartographie/dimensions/read");
  const dimension_id = dimension?.id ?? 1;
  civilisationId = (await apiPost("/civilisations/create", fondateur.token, { title: `Marche ${uniqueSuffix()}`, is_public: true })).civilisation.id;
  const autreId = (await apiPost("/civilisations/create", voisin.token, { title: `Nuitée ${uniqueSuffix()}`, is_public: true })).civilisation.id;
  const ville = (token, title, civilisation_id, x) => apiPost("/civilisations/villes/create", token, {
    title: `${title} ${uniqueSuffix()}`, civilisation_id, dimension_id, x, z: 0, is_capital: false, is_public: true,
  });
  val = await ville(fondateur.token, "Val", civilisationId, 0);
  mont = await ville(fondateur.token, "Mont", civilisationId, 300);
  nuit = await ville(voisin.token, "Nuit", autreId, 2000);
  await apiPost("/score-rp/batiments", fondateur.token, { ville_id: mont.id, type: "immeuble", nom: "Maison" });
});

test("relier deux villes de la civilisation additionne leurs points", async ({ page, context }) => {
  await blockExternalRequests(page);
  await signIn(context, fondateur);
  await page.goto(`/civilisation/${civilisationId}/ville/${val.id}#batiments`);
  await section(page).getByRole("button", { name: "Relier à une ville" }).click();
  const fenetre = page.locator("dialog[open]");
  await choisir(fenetre.getByRole("radiogroup", { name: "Vers" }), String(mont.id));
  // La longueur part de la distance à vol d'oiseau
  await expect(fenetre.getByLabel("Longueur (blocs)")).toHaveValue("300");
  await fenetre.getByLabel("Nom (facultatif)").fill("Route du sel");
  await fenetre.getByRole("button", { name: "Relier", exact: true }).click();

  await expect(connexion(page, mont.title)).toContainText("Ouverte");
  await expect(connexion(page, mont.title)).toContainText("Route « Route du sel »");
  await expect(section(page)).toContainText(`Reliée à ${mont.title}`);
  // Les UC de Mont comptent dans le total des villes reliées
  await expect(section(page)).toContainText("10 UC");
});

test("une route trop longue sans cartographe est refusée", async () => {
  await expect(apiPost("/score-rp/connexions", fondateur.token, {
    ville_id: val.id, autre_ville_id: nuit.id, type: "route", longueur: 2000,
  })).rejects.toThrow(/400/);
});

test("une connexion vers une autre civilisation est proposée puis acceptée", async ({ page, context }) => {
  await apiPost("/score-rp/batiments", fondateur.token, { ville_id: val.id, type: "cartographe", nom: "Cabinet des cartes" });
  await blockExternalRequests(page);
  await signIn(context, fondateur);
  await page.goto(`/civilisation/${civilisationId}/ville/${val.id}#batiments`);
  await section(page).getByRole("button", { name: "Relier à une ville" }).click();
  const fenetre = page.locator("dialog[open]");
  await choisir(fenetre.getByRole("radiogroup", { name: "Vers" }), String(nuit.id));
  await expect(fenetre).toContainText("devront accepter");
  await fenetre.getByLabel("Un caravanier la parcourt").check();
  await fenetre.getByRole("button", { name: "Proposer" }).click();
  await expect(connexion(page, nuit.title)).toContainText("Proposée");
  await expect(connexion(page, nuit.title)).toContainText("caravanier");

  await context.clearCookies();
  await signIn(context, voisin);
  await page.goto(`/civilisation/${nuit.civilisation_id}/ville/${nuit.id}#batiments`);
  await expect(connexion(page, val.title)).toContainText("À accepter");
  await connexion(page, val.title).getByRole("button", { name: "Accepter" }).click();
  await expect(connexion(page, val.title)).toContainText("Ouverte");
  await expect(connexion(page, val.title)).toContainText("commerce");
});

test("seule la civilisation qui coupe une connexion peut la rouvrir", async ({ page, context }) => {
  const score = await apiGet(`/score-rp/ville/${nuit.id}`);
  const id = score.connexions[0].id;
  await apiPost(`/score-rp/connexions/${id}/couper?depuis=${nuit.id}`, voisin.token, {});
  await expect(apiPost(`/score-rp/connexions/${id}/rouvrir?depuis=${val.id}`, fondateur.token, {})).rejects.toThrow(/403/);

  await blockExternalRequests(page);
  await signIn(context, fondateur);
  await page.goto(`/civilisation/${civilisationId}/ville/${val.id}#batiments`);
  await expect(connexion(page, nuit.title)).toContainText("Coupée");
  await connexion(page, nuit.title).getByRole("button", { name: /Actions pour la connexion/ }).click();
  await expect(connexion(page, nuit.title).getByRole("button", { name: "Rouvrir" })).toHaveCount(0);
});
