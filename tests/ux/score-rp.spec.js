import { test, expect } from "@playwright/test";
import { API_URL, apiGet, apiPost, blockExternalRequests, createSession, signIn, uniqueSuffix, choisir } from "./helpers.js";

// Score RP (Shard-API score_rp, PLAN_SCORE_RP.md lot 4) : les dirigeants déclarent les bâtiments d'une ville, choisissent
// les sources d'un bâtiment à bonus et répartissent ses items ; le score se calcule aussitôt. Un visiteur voit les
// bâtiments et le score, pas les chaînes ; la fiche de la civilisation additionne ses villes.
test.describe.configure({ mode: "serial" });

let fondateur;
let membre;
let civilisationId;
let ville;

const apiPut = async (path, token, body) => {
  const response = await fetch(`${API_URL}${path}`, { method: "PUT", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`PUT ${path} : ${response.status}`);
  return response.json();
};

const section = (page) => page.locator("main.container #batiments");
const ligne = (page, nom) => section(page).locator("li[data-batiment]").filter({ has: page.locator("span.font-semibold").getByText(nom, { exact: true }) });

test.beforeAll(async () => {
  fondateur = await createSession("batisseur");
  membre = await createSession("habitant");
  const [dimension] = await apiGet("/cartographie/dimensions/read");
  civilisationId = (await apiPost("/civilisations/create", fondateur.token, { title: `Royaume ${uniqueSuffix()}`, is_public: true })).civilisation.id;
  ville = await apiPost("/civilisations/villes/create", fondateur.token, {
    title: `Forgeval ${uniqueSuffix()}`, civilisation_id: civilisationId, dimension_id: dimension?.id ?? 1, x: 0, z: 0, is_capital: false, is_public: true,
  });
});

test("seuls les dirigeants déclarent ; une limite par ville est refusée", async () => {
  const corps = { ville_id: ville.id, type: "forteresse", nom: "Fort du Val" };
  await expect(apiPost("/score-rp/batiments", membre.token, corps)).rejects.toThrow(/403/);
  const score = await apiPost("/score-rp/batiments", fondateur.token, corps);
  expect(score.score.UM).toBe(20);
  expect(score.score.UM_retenues).toBe(0); // aucun habitant : plafond de 75 % des UC
  await expect(apiPost("/score-rp/batiments", fondateur.token, { ...corps, nom: "Second fort" })).rejects.toThrow(/400/);
  const catalogue = await apiGet("/score-rp/catalogue");
  expect(catalogue.batiments.find((b) => b.type === "pressoir").item).toBe("vin");
});

test("le fondateur déclare un logement et une chaîne depuis la fiche de la ville", async ({ page, context }) => {
  // Mine et forge par l'API, la caserne et le logement par la fenêtre de déclaration
  await apiPost("/score-rp/batiments", fondateur.token, { ville_id: ville.id, type: "mine", nom: "Mine du Nord" });
  await apiPost("/score-rp/batiments", fondateur.token, { ville_id: ville.id, type: "forge", nom: "Forge du Val" });

  await blockExternalRequests(page);
  await signIn(context, fondateur);
  await page.goto(`/civilisation/${civilisationId}/ville/${ville.id}#batiments`);
  await expect(ligne(page, "Fort du Val")).toBeVisible();

  const declarer = async (type, nom, champs = async () => { }) => {
    await section(page).getByRole("button", { name: "Déclarer" }).first().click();
    const fenetre = page.locator("dialog[open]");
    await choisir(fenetre.getByLabel("Type de bâtiment"), type);
    await fenetre.getByLabel("Nom du bâtiment").fill(nom);
    await champs(fenetre);
    await fenetre.getByRole("button", { name: "Déclarer" }).click();
    await expect(ligne(page, nom)).toBeVisible();
  };
  await declarer("immeuble", "Maison Dupré");
  await expect(ligne(page, "Maison Dupré")).toContainText("Immeuble");
  await expect(ligne(page, "Maison Dupré")).toContainText("+10 UC");
  await declarer("caserne", "Caserne Est");

  // La forge n'a pas de source : elle ne produit rien
  await expect(ligne(page, "Forge du Val")).toContainText("Aucune source");
  await ligne(page, "Forge du Val").getByRole("button", { name: "Actions pour Forge du Val" }).click();
  await ligne(page, "Forge du Val").getByRole("button", { name: "Sources" }).click();
  // Une même source peut donner plusieurs places au même bâtiment
  const plusMine = page.locator("dialog[open]").getByRole("button", { name: "Une place de plus de Mine du Nord" });
  await plusMine.click();
  await plusMine.click();
  await page.locator("dialog[open]").getByRole("button", { name: "Enregistrer" }).click();
  await expect(ligne(page, "Forge du Val")).toContainText("Sources : 2 × Mine du Nord (2/4)");
  await expect(ligne(page, "Mine du Nord")).toContainText("Alimente 2 × Forge du Val");
  await expect(ligne(page, "Mine du Nord")).toContainText("1 place libre sur 3");
  await ligne(page, "Forge du Val").getByRole("button", { name: "Actions pour Forge du Val" }).click();
  await ligne(page, "Forge du Val").getByRole("button", { name: "Sources" }).click();
  await page.locator("dialog[open]").getByRole("button", { name: "Une place de moins de Mine du Nord" }).click();
  await page.locator("dialog[open]").getByRole("button", { name: "Enregistrer" }).click();
  await expect(ligne(page, "Forge du Val")).toContainText("Sources : Mine du Nord (1/4)");
  await expect(ligne(page, "Mine du Nord")).toContainText("2 places libres sur 3");

  await ligne(page, "Forge du Val").getByRole("button", { name: "Actions pour Forge du Val" }).click();
  await ligne(page, "Forge du Val").getByRole("button", { name: "Répartir les items" }).click();
  await page.locator("dialog[open]").getByRole("button", { name: "Un item de plus pour Caserne Est" }).click();
  await page.locator("dialog[open]").getByRole("button", { name: "Enregistrer" }).click();
  await expect(ligne(page, "Caserne Est")).toContainText("+7 UM");
  await expect(ligne(page, "Forge du Val")).toContainText("Armes → Caserne Est");

  // 10 UC : UM plafonnées à 7,5 sur 27 déclarées
  await expect(section(page)).toContainText("27 déclarées, plafonnées à 75 % des UC");
  await expect(section(page)).toContainText("7,5");
});

test("un visiteur voit les bâtiments et le score, sans les chaînes ; la civilisation additionne ses villes", async ({ page }) => {
  const public_ = await apiGet(`/score-rp/ville/${ville.id}`);
  expect(public_.details).toBe(false);
  expect(public_.score).toMatchObject({ UC: 10, UM: 27, UM_retenues: 7.5 });

  await blockExternalRequests(page);
  await page.goto(`/civilisation/${civilisationId}/ville/${ville.id}#batiments`);
  await expect(ligne(page, "Forge du Val")).toBeVisible();
  await expect(ligne(page, "Forge du Val")).not.toContainText("Sources");
  await expect(section(page).getByRole("button", { name: "Déclarer" })).toHaveCount(0);

  await page.goto(`/civilisation/${civilisationId}`);
  const score = page.locator("main.container #score-rp");
  await expect(score).toContainText(ville.title);
  await expect(score.locator("tbody tr")).toHaveCount(1);
  await expect(score.locator("tbody tr")).toContainText("7,5");
});

test("supprimer la source retire l'item qu'elle permettait", async () => {
  const score = await apiGet(`/score-rp/ville/${ville.id}`);
  const mine = score.batiments.find((b) => b.nom === "Mine du Nord");
  const apres = await (await fetch(`${API_URL}/score-rp/batiments/${mine.id}`, { method: "DELETE", headers: { Authorization: `Bearer ${fondateur.token}` } })).json();
  expect(apres.score.UM).toBe(25);
  const forge = apres.batiments.find((b) => b.nom === "Forge du Val");
  expect(forge).toMatchObject({ sources: [], items: [], bonus_inutilises: 0 });
  // Renommer garde le reste
  const renomme = await apiPut(`/score-rp/batiments/${forge.id}`, fondateur.token, { nom: "Vieille forge" });
  expect(renomme.batiments.find((b) => b.id === forge.id)).toMatchObject({ nom: "Vieille forge", type: "forge" });
});
