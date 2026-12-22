import { test, expect } from "@playwright/test";
import { API_URL, apiGet, apiPost, blockExternalRequests, createSession, makeModerateur, signIn, uniqueSuffix } from "./helpers.js";

// Monuments proposés (PLAN_SCORE_RP.md lot 9) : une proposition (envoyée ici par l'API, la fiche de civilisation n'ayant
// plus de section « Monuments ») est retenue par un modérateur RP, qui corrige ses points ; le monument rejoint la liste
// et se déclare dans une ville.
test.describe.configure({ mode: "serial" });

let fondateur;
let moderateur;
let civilisationId;
let villeId;
const nomMonument = `Grand phare ${uniqueSuffix()}`;

test.beforeAll(async () => {
  fondateur = await createSession("batisseur");
  moderateur = await createSession("modomonument");
  makeModerateur(moderateur.account.username);
  const [dimension] = await apiGet("/cartographie/dimensions/read");
  civilisationId = (await apiPost("/civilisations/create", fondateur.token, { title: `Falaise ${uniqueSuffix()}`, is_public: true })).civilisation.id;
  villeId = (await apiPost("/civilisations/villes/create", fondateur.token, {
    title: `Cap ${uniqueSuffix()}`, civilisation_id: civilisationId, dimension_id: dimension?.id ?? 1, x: 0, z: 0, is_capital: false, is_public: true,
  })).id;
});

test("la fiche de la civilisation n'a plus de section « Monuments »", async ({ page, context }) => {
  await apiPost("/score-rp/monuments", fondateur.token, { civilisation_id: civilisationId, title: nomMonument, description: "Une tour de feu au bout de la falaise.", points: { UC: 50, UM: 10, UR: 0 } });
  await blockExternalRequests(page);
  await signIn(context, fondateur);
  await page.goto(`/civilisation/${civilisationId}#economie`);
  await expect(page.locator("#echanges")).toBeVisible();
  await expect(page.locator("main.container #monuments")).toHaveCount(0);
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

test("le monument retenu rejoint la liste et se déclare dans une ville", async () => {
  const liste = await fetch(`${API_URL}/score-rp/catalogue`).then((r) => r.json());
  const type = liste.batiments.find((b) => b.label === nomMonument);
  expect(type.points).toEqual({ UC: 40, UM: 10 });
  const score = await apiPost("/score-rp/batiments", fondateur.token, { ville_id: villeId, type: type.type, nom: "Phare du Cap" });
  expect(score.score.UC).toBe(40);
});
