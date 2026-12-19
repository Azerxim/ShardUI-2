import { test, expect } from "@playwright/test";
import { API_URL, apiGet, apiPost, blockExternalRequests, createSession, makeModerateur, signIn, uniqueSuffix } from "./helpers.js";

// Monuments proposés par les joueurs (PLAN_SCORE_RP.md lot 9) : le dirigeant d'une civilisation propose un monument
// depuis la section « Monuments » de sa fiche ; un modérateur RP le retient depuis son tableau de bord, en corrigeant
// ses points ; le monument rejoint la liste et se déclare dans une ville. La section n'est visible que des dirigeants.
test.describe.configure({ mode: "serial" });

let fondateur;
let curieux;
let moderateur;
let civilisationId;
let villeId;
const nomMonument = `Grand phare ${uniqueSuffix()}`;

const section = (page) => page.locator("main.container #monuments");

test.beforeAll(async () => {
  fondateur = await createSession("batisseur");
  curieux = await createSession("curieux");
  moderateur = await createSession("modomonument");
  makeModerateur(moderateur.account.username);
  const [dimension] = await apiGet("/cartographie/dimensions/read");
  civilisationId = (await apiPost("/civilisations/create", fondateur.token, { title: `Falaise ${uniqueSuffix()}`, is_public: true })).civilisation.id;
  villeId = (await apiPost("/civilisations/villes/create", fondateur.token, {
    title: `Cap ${uniqueSuffix()}`, civilisation_id: civilisationId, dimension_id: dimension?.id ?? 1, x: 0, z: 0, is_capital: false, is_public: true,
  })).id;
});

test("le dirigeant propose un monument depuis la fiche de sa civilisation", async ({ page, context }) => {
  await blockExternalRequests(page);
  await signIn(context, fondateur);
  await page.goto(`/civilisation/${civilisationId}#monuments`);
  await expect(section(page)).toContainText("Palais, château");
  await section(page).getByRole("button", { name: "Proposer un monument" }).click();

  const fenetre = page.locator("dialog[open]");
  await fenetre.getByLabel("Nom").fill(nomMonument);
  await fenetre.getByLabel("Ce qu'il est").fill("Une tour de feu au bout de la falaise, visible depuis la mer.");
  await fenetre.getByLabel("Unités civiles").fill("50");
  await fenetre.getByLabel("Unités militaires").fill("20");
  await expect(fenetre).toContainText("70 / 60");
  await expect(fenetre.getByRole("button", { name: "Proposer" })).toBeDisabled();
  await fenetre.getByLabel("Unités militaires").fill("10");
  await fenetre.getByRole("button", { name: "Proposer" }).click();

  const proposition = section(page).locator("li[data-proposition]");
  await expect(proposition).toContainText(nomMonument);
  await expect(proposition).toContainText("50 UC, 10 UM");
  await expect(proposition).toContainText("En attente");
});

test("la section n'apparaît pas aux autres joueurs", async ({ page, context }) => {
  await blockExternalRequests(page);
  await signIn(context, curieux);
  await page.goto(`/civilisation/${civilisationId}`);
  await expect(page.locator("main.container h1")).toBeVisible();
  await expect(section(page)).toHaveCount(0);
});

test("un modérateur RP retient le monument en corrigeant ses points", async ({ page, context }) => {
  await blockExternalRequests(page);
  await signIn(context, moderateur);
  await page.goto("/moderation#monuments");
  const carte = page.locator("#monuments li").filter({ hasText: nomMonument });
  await expect(carte).toContainText("50 UC, 10 UM");
  await carte.getByRole("button", { name: "Retenir" }).click();

  const fenetre = page.locator("dialog[open]");
  await fenetre.locator("input[name='UC']").fill("40");
  await fenetre.getByRole("button", { name: "Retenir" }).click();
  await expect(page.locator(".alerte:visible")).toContainText("Décision enregistrée");
  await page.locator(".alerte:visible .alerte-confirm").click();
  await expect(page.locator("#monuments li").filter({ hasText: nomMonument })).toHaveCount(0);
});

test("le monument retenu rejoint la liste et se déclare dans une ville", async ({ page, context }) => {
  const liste = await fetch(`${API_URL}/score-rp/catalogue`).then((r) => r.json());
  const type = liste.batiments.find((b) => b.label === nomMonument);
  expect(type.points).toEqual({ UC: 40, UM: 10 });
  const score = await apiPost("/score-rp/batiments", fondateur.token, { ville_id: villeId, type: type.type, nom: "Phare du Cap" });
  expect(score.score.UC).toBe(40);

  await blockExternalRequests(page);
  await signIn(context, fondateur);
  await page.goto(`/civilisation/${civilisationId}#monuments`);
  await expect(section(page).locator(`li[data-monument='${type.type}']`)).toContainText("proposé par un joueur");
  await expect(section(page).locator("li[data-proposition]")).toContainText("Retenu");
});
