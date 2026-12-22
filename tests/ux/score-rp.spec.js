import { test, expect } from "@playwright/test";
import { API_URL, apiGet, apiPost, blockExternalRequests, createSession, signIn, uniqueSuffix, choisir } from "./helpers.js";

// Score RP et système de production (Shard-API score_rp, docs/PLAN_PRODUCTION.md lot 5) : les dirigeants déclarent les
// bâtiments d'une ville, choisissent ce qu'un bâtiment à bonus produit et ce qu'un bâtiment reçoit, tout passant par
// l'inventaire ; le score se calcule aussitôt. Un visiteur voit les bâtiments et le score, pas la production ni
// l'inventaire ; la fiche de la civilisation additionne ses villes.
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
  expect(score.score.UM).toBe(3);
  expect(score.score.UM_retenues).toBe(0); // aucun habitant : plafond de 75 % des UC
  // Une bibliothèque par ville
  const ecole = { ville_id: ville.id, type: "bibliotheque", nom: "École du Val" };
  await apiPost("/score-rp/batiments", fondateur.token, ecole);
  await expect(apiPost("/score-rp/batiments", fondateur.token, { ...ecole, nom: "Seconde école" })).rejects.toThrow(/400/);
  const supprime = (await apiGet(`/score-rp/ville/${ville.id}`)).batiments.find((b) => b.nom === "École du Val");
  await fetch(`${API_URL}/score-rp/batiments/${supprime.id}`, { method: "DELETE", headers: { Authorization: `Bearer ${fondateur.token}` } });
  // L'équilibrage « Tempérance » : recettes des ateliers, items au choix
  const catalogue = await apiGet("/score-rp/catalogue");
  const tisserand = catalogue.batiments.find((b) => b.type === "tisserand");
  expect(tisserand.recettes.find((r) => r.item === "habits").entrees).toEqual({ "coton|laine": 2 });
  expect(tisserand.recettes.find((r) => r.item === "habits_luxe").complexe).toBe(true);
  expect(catalogue.batiments.find((b) => b.type === "maison")).toMatchObject({ points: { UC: 1 }, emplacements: 1 });
});

const inventaire = (page, item) => section(page).locator(`#inventaire tr[data-item="${item}"]`);

test("le fondateur déclare ses bâtiments, choisit la production de la forge et les items de la caserne", async ({ page, context }) => {
  // Mine et forge par l'API (chacune emploie un habitant : −1 UC), la caserne et le logement par la fenêtre
  await apiPost("/score-rp/batiments", fondateur.token, { ville_id: ville.id, type: "mine", nom: "Mine du Nord" });
  await apiPost("/score-rp/batiments", fondateur.token, { ville_id: ville.id, type: "forge", nom: "Forge du Val" });
  await apiPost("/score-rp/batiments", fondateur.token, { ville_id: ville.id, type: "immeuble", nom: "Immeuble du port" });

  await blockExternalRequests(page);
  await signIn(context, fondateur);
  await page.goto(`/civilisation/${civilisationId}/ville/${ville.id}#batiments`);
  await expect(ligne(page, "Fort du Val")).toBeVisible();
  await expect(ligne(page, "Mine du Nord")).toContainText("−1 UC");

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
  await expect(ligne(page, "Maison Dupré")).toContainText("+3 UC");
  await declarer("caserne", "Caserne Est");

  // La mine met 6 fers dans l'inventaire ; la forge ne produit rien tant qu'on ne l'a pas choisi
  await expect(ligne(page, "Mine du Nord")).toContainText("Produit 6 × Fer");
  await expect(ligne(page, "Forge du Val")).toContainText("Ne produit rien");
  await expect(inventaire(page, "fer")).toContainText("Fer");

  const fenetre = page.locator("dialog[open]");
  await ligne(page, "Forge du Val").getByRole("button", { name: "Actions pour Forge du Val" }).click();
  await ligne(page, "Forge du Val").getByRole("button", { name: "Production" }).click();
  await expect(fenetre.locator("[data-recette]")).toHaveCount(4);   // armes, armes lourdes, outils, outils précis
  const plus = fenetre.getByRole("button", { name: "Armes légères : un de plus" });
  for (let i = 0; i < 4; i += 1) await plus.click();
  await expect(plus).toBeDisabled();   // 4 items au plus, toutes recettes confondues
  // 4 armes demandent 8 fers : la mine n'en donne que 6, l'API refuse et la fenêtre reste ouverte
  await expect(fenetre).toContainText("Fer : 8 pris sur 6 disponibles");
  await fenetre.getByRole("button", { name: "Enregistrer" }).click();
  await expect(fenetre).toContainText("il manque 2 × Fer");
  await fenetre.getByRole("button", { name: "Armes légères : un de moins" }).click();
  await fenetre.getByRole("button", { name: "Enregistrer" }).click();
  await expect(fenetre).toHaveCount(0);
  await expect(ligne(page, "Forge du Val")).toContainText("Produit 3 / 3 × Armes légères");
  await expect(inventaire(page, "fer").locator("td").last()).toHaveText("0");
  await expect(inventaire(page, "armes").locator("td").last()).toHaveText("3");

  // La caserne reçoit une arme (un emplacement)
  await ligne(page, "Caserne Est").getByRole("button", { name: "Actions pour Caserne Est" }).click();
  await ligne(page, "Caserne Est").getByRole("button", { name: "Items reçus" }).click();
  await expect(fenetre).toContainText("3 disponibles");
  await fenetre.getByRole("button", { name: "Armes légères : un de plus" }).click();
  await expect(fenetre.getByRole("button", { name: "Armes légères : un de plus" })).toBeDisabled();   // 1 emplacement
  await fenetre.getByRole("button", { name: "Enregistrer" }).click();
  await expect(ligne(page, "Caserne Est")).toContainText("+2 UM");
  await expect(ligne(page, "Caserne Est")).toContainText("Reçoit Armes légères (1 / 1)");
  await expect(inventaire(page, "armes").locator("td").last()).toHaveText("2");

  // 6 UC d'immeubles moins 2 travailleurs : 4 UC, UM plafonnées à 3 sur 5 déclarées
  await expect(section(page)).toContainText("5 déclarées, plafonnées à 75 % des UC");
});

test("un visiteur voit les bâtiments et le score, sans la production ; la civilisation additionne ses villes", async ({ page }) => {
  const public_ = await apiGet(`/score-rp/ville/${ville.id}`);
  expect(public_.details).toBe(false);
  expect(public_.inventaire).toBeUndefined();
  expect(public_.score).toMatchObject({ UC: 4, UM: 5, UM_retenues: 3 });

  await blockExternalRequests(page);
  await page.goto(`/civilisation/${civilisationId}/ville/${ville.id}#batiments`);
  await expect(ligne(page, "Forge du Val")).toBeVisible();
  await expect(ligne(page, "Forge du Val")).not.toContainText("Produit");
  await expect(section(page).locator("#inventaire")).toHaveCount(0);
  await expect(section(page).getByRole("button", { name: "Déclarer" })).toHaveCount(0);

  await page.goto(`/civilisation/${civilisationId}#score-rp`);
  const score = page.locator("main.container #score-rp");
  await expect(score).toContainText(ville.title);
  await expect(score.locator("tbody tr")).toHaveCount(1);
});

test("la mine passe au charbon : la forge et la caserne sont en manque, sans rien supprimer", async ({ page, context }) => {
  await blockExternalRequests(page);
  await signIn(context, fondateur);
  await page.goto(`/civilisation/${civilisationId}/ville/${ville.id}#batiments`);
  const fenetre = page.locator("dialog[open]");
  await ligne(page, "Mine du Nord").getByRole("button", { name: "Actions pour Mine du Nord" }).click();
  await ligne(page, "Mine du Nord").getByRole("button", { name: "Production" }).click();
  await choisir(fenetre.locator('[data-champ="produit"]'), { label: "Charbon" });
  await fenetre.getByRole("button", { name: "Enregistrer" }).click();
  await expect(fenetre).toHaveCount(0);
  await expect(ligne(page, "Mine du Nord")).toContainText("Produit 6 × Charbon");
  await expect(ligne(page, "Forge du Val")).toContainText("En manque");
  await expect(section(page).getByRole("list", { name: "Alertes" })).toContainText("Caserne Est : reçoit armes légères");

  const apres = await (await fetch(`${API_URL}/score-rp/ville/${ville.id}`, { headers: { Authorization: `Bearer ${fondateur.token}` } })).json();
  expect(apres.score.UM).toBe(4);
  const forge = apres.batiments.find((b) => b.nom === "Forge du Val");
  expect(forge.recettes.find((r) => r.item === "armes")).toMatchObject({ quantite: 3, produits: 0 });

  // Renommer garde le reste
  const renomme = await apiPut(`/score-rp/batiments/${forge.id}`, fondateur.token, { nom: "Vieille forge" });
  expect(renomme.batiments.find((b) => b.id === forge.id).recettes.find((r) => r.item === "armes")).toMatchObject({ quantite: 3 });
});
