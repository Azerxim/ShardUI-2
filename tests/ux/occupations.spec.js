import { test, expect } from "@playwright/test";
import { API_URL, apiGet, apiPost, blockExternalRequests, creerVille, createSession, makeModerateur, readAlert, signIn, uniqueSuffix } from "./helpers.js";

// Occupations du score RP pendant une guerre (PLAN_SCORE_RP.md lot 8) : l'attaquant occupe un immeuble du défenseur
// depuis la fiche de la guerre (la ville perd la moitié de ses points), le défenseur le déclare repris, l'attaquant
// conteste, un modérateur RP tranche depuis son tableau de bord. Les remparts protègent ce qui est à l'intérieur.
test.describe.configure({ mode: "serial" });

const suffixe = uniqueSuffix();
let attaquant;
let defenseur;
let moderateur;
let guerreId;
let nord;
let sud;

const apiPut = async (path, token, body) => {
  const response = await fetch(`${API_URL}${path}`, { method: "PUT", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`PUT ${path} : ${response.status}`);
  return response.json();
};
const section = (page) => page.locator("main.container #occupations");
const habitants = async () => (await apiGet(`/score-rp/ville/${sud.ville.id}`)).score.UC;

test.beforeAll(async () => {
  attaquant = await createSession("assiegeant");
  defenseur = await createSession("assiege");
  moderateur = await createSession("arbitre");
  makeModerateur(moderateur.account.username);
  const [dimension] = await apiGet("/cartographie/dimensions/read");
  const dimensionId = dimension?.id ?? 1;
  const camp = async (session, nom, x, batiments) => {
    const civilisationId = (await apiPost("/civilisations/create", session.token, { title: `${nom} ${suffixe}`, is_public: true })).civilisation.id;
    const ville = await creerVille(session.token, {
      title: `Bourg de ${nom} ${suffixe}`, civilisation_id: civilisationId, dimension_id: dimensionId, x, z: 0, is_capital: false, is_public: true,
    }, batiments);
    return { civilisationId, ville };
  };
  nord = await camp(attaquant, "Ost", 0, { casernes: 1 });
  sud = await camp(defenseur, "Bastide", 500, { immeubles: 1 });
  await apiPost("/score-rp/batiments", defenseur.token, { ville_id: sud.ville.id, type: "remparts", nom: "Murailles" });
  await apiPost("/score-rp/batiments", defenseur.token, { ville_id: sud.ville.id, type: "maison", nom: "Maison close", interieur_remparts: true });
  guerreId = (await apiPost("/guerres/declarer", attaquant.token, { title: `Siège de la Bastide ${suffixe}`, attaquant_id: nord.civilisationId, defenseur_id: sud.civilisationId })).guerre.id;
  await apiPut(`/guerres/${guerreId}/valider`, moderateur.token, {});
});

test("l'attaquant occupe un immeuble depuis la fiche de la guerre", async ({ page, context }) => {
  expect(await habitants()).toBe(15);
  await blockExternalRequests(page);
  await signIn(context, attaquant);
  await page.goto(`/guerre/${guerreId}#occupations`);
  await section(page).getByRole("button", { name: "Déclarer une occupation" }).click();
  const fenetre = page.locator("dialog[open]");
  const cible = fenetre.getByLabel("Cible de l'occupation");
  // La maison derrière les remparts est protégée
  await expect(cible.locator("option", { hasText: "Maison close" })).toHaveAttribute("disabled", "");
  await expect(cible.locator("option", { hasText: "Maison close" })).toContainText("protégé par les remparts");
  await cible.selectOption({ label: "Immeuble 1 · Immeuble" });
  await fenetre.getByRole("button", { name: "Occuper" }).click();

  const ligne = section(page).locator("li[data-occupation]");
  await expect(ligne).toContainText("Immeuble 1");
  await expect(ligne).toContainText("Occupé");
  await expect(page.locator("main.container")).toContainText(`Ost ${suffixe} occupe Immeuble 1`);   // chronologie
  expect(await habitants()).toBe(10);   // l'immeuble ne rapporte plus que 5 UC sur 10
});

test("le défenseur le déclare repris", async ({ page, context }) => {
  await blockExternalRequests(page);
  await signIn(context, defenseur);
  await page.goto(`/guerre/${guerreId}#occupations`);
  await section(page).getByRole("button", { name: "Déclarer repris" }).click();
  await readAlert(page);
  await expect(section(page).getByText("Aucun bâtiment ni aucune connexion n'est occupé.")).toBeVisible();
  expect(await habitants()).toBe(15);
});

test("l'attaquant conteste la reprise", async ({ page, context }) => {
  await blockExternalRequests(page);
  await signIn(context, attaquant);
  await page.goto(`/guerre/${guerreId}#occupations`);
  await section(page).getByText("Occupations terminées (1)").click();
  await section(page).getByRole("button", { name: "Contester la reprise" }).click();
  await page.locator(".swal2-textarea").fill("Nos troupes tenaient toujours l'immeuble.");
  await readAlert(page);
  await expect(section(page).locator("li[data-occupation]").first()).toContainText("Reprise contestée");
});

test("le modérateur RP tranche depuis son tableau de bord", async ({ page, context }) => {
  await blockExternalRequests(page);
  await signIn(context, moderateur);
  await page.goto("/moderation#occupations");
  const groupe = page.locator("#occupations");
  await expect(groupe).toContainText("Nos troupes tenaient toujours l'immeuble.");
  await groupe.getByRole("button", { name: "L'occupation tient" }).click();
  await page.locator("dialog[open]").getByRole("button", { name: "Trancher" }).click();
  await readAlert(page);
  await expect(groupe).toContainText("Aucune reprise contestée.");
  expect(await habitants()).toBe(10);
  const { occupations } = await apiGet(`/score-rp/guerres/${guerreId}/occupations`);
  expect(occupations[0]).toMatchObject({ status: "active", decision: "occupant" });
});

test("la fin de la guerre lève l'occupation", async () => {
  await apiPut(`/guerres/${guerreId}/terminer`, moderateur.token, { issue: "La Bastide capitule" });
  expect(await habitants()).toBe(15);
  const { occupations } = await apiGet(`/score-rp/guerres/${guerreId}/occupations`);
  expect(occupations[0]).toMatchObject({ status: "levee", levee_raison: "fin de la guerre" });
});
