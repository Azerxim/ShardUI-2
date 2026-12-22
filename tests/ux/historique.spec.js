import { test, expect } from "@playwright/test";
import { API_URL, apiGet, apiPost, blockExternalRequests, createSession, readAlert, signIn, uniqueSuffix } from "./helpers.js";

// Historique des modifications des fiches (Shard-API crud_historique) et fiche de ville complète : date de fondation
// dans les informations, habitants célèbres.
test.describe.configure({ mode: "serial" });

let session;
let civilisationId;
let ville;
let dimensionId;

const main = (page) => page.locator("main.container");

async function apiPut(path, token, body) {
  const response = await fetch(`${API_URL}${path}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`PUT ${path} : ${response.status}`);
  return response.json();
}

test.beforeAll(async () => {
  session = await createSession("histo");
  const [dimension] = await apiGet("/cartographie/dimensions/read");
  dimensionId = dimension?.id ?? 1;
  const created = await apiPost("/civilisations/create", session.token, { title: `Marche ${uniqueSuffix()}`, is_public: true });
  civilisationId = created.civilisation.id;
  ville = await apiPost("/civilisations/villes/create", session.token, {
    title: `Bourg ${uniqueSuffix()}`, civilisation_id: civilisationId, dimension_id: dimensionId, x: 10, z: 20, is_public: true,
  });
});

test.beforeEach(async ({ page, context }) => {
  await blockExternalRequests(page);
  await signIn(context, session);
});

test("une ville sans date de fondation l'indique, et n'a pas encore d'historique", async ({ page }) => {
  await page.goto(`/civilisation/${civilisationId}/ville/${ville.id}`);
  await expect(main(page).getByText("Date de fondation inconnue")).toBeVisible();
  await main(page).getByRole("tab", { name: "Personnages", exact: true }).click();
  await expect(main(page).getByRole("heading", { name: "Habitants célèbres" })).toBeVisible();
  await expect(main(page).getByText(/aucun habitant célèbre dans cette ville/i)).toBeVisible();
  await main(page).getByRole("tab", { name: "Historique", exact: true }).click();
  await expect(main(page).getByRole("heading", { name: "Historique des modifications" })).toBeVisible();
  await expect(main(page).getByText(/aucune modification enregistrée/i)).toBeVisible();
});

test("renommer la ville inscrit l'auteur, l'ancien et le nouveau nom dans l'historique", async ({ page }) => {
  await page.goto(`/civilisation/${civilisationId}/ville/${ville.id}`);
  const title = `${ville.title} la Neuve`;
  await main(page).getByRole("button", { name: "Modifier", exact: true }).click();
  const dialog = page.locator("dialog[open]");
  await dialog.locator('input[type="text"]').first().fill(title);
  await dialog.locator('button[type="submit"]').click();
  expect(await readAlert(page)).toMatch(/succès/i);
  await expect(main(page).locator("h1")).toContainText(title);

  // L'historique se relit après la modification (onglet Historique)
  await main(page).getByRole("tab", { name: "Historique", exact: true }).click();
  const resume = main(page).locator("summary", { hasText: /dernière modification/i });
  await expect(resume).toContainText(session.account.full_name);
  await resume.click();
  const entree = main(page).getByTestId("historique-entree").first();
  await expect(entree).toContainText("Nom");
  await expect(entree).toContainText(ville.title);
  await expect(entree).toContainText(title);
  await expect(entree.getByRole("link", { name: session.account.full_name })).toHaveAttribute("href", `/profil/${session.user.id}`);
  ville = { ...ville, title };
});

test("frontières, date de fondation et devise du gouvernement entrent dans l'historique", async ({ page }) => {
  await apiPost("/cartographie/create", session.token, {
    title: "Enceinte", shape_type: "Polygon", coordinates: "[[0,0],[0,40],[40,40],[40,0]]", type: "ville", type_id: ville.id, dimension_id: dimensionId,
  });
  await apiPut(`/civilisations/villes/update/${ville.id}`, session.token, {
    id: ville.id, title: ville.title, dimension_id: dimensionId, x: 10, z: 20, civilisation_id: civilisationId, founded_date: "0002-09-01",
  });

  // API : la ville a trois entrées (fondation, carte, nom), de la plus récente à la plus ancienne
  const { entrees } = await (await fetch(`${API_URL}/historique/ville/${ville.id}`)).json();
  expect(entrees.map((entree) => entree.action)).toEqual(["modification", "frontieres", "modification"]);
  expect(entrees[1].champs[0]).toMatchObject({ label: "Frontières", avant: null, apres: "Polygone « Enceinte » de 4 points" });

  await page.goto(`/civilisation/${civilisationId}/ville/${ville.id}#historique`);
  await expect(main(page).getByText("Fondée le 1er septembre de l'an 2")).toBeVisible();
  await main(page).locator("summary", { hasText: /dernière modification/i }).click();
  await expect(main(page).getByTestId("historique-entree")).toHaveCount(3);
  await expect(main(page).getByTestId("historique-entree").first()).toContainText("1er septembre de l'an 2");
  await expect(main(page).getByTestId("historique-entree").nth(1)).toContainText("Polygone « Enceinte » de 4 points");

  // Gouvernement de la civilisation : la devise est inscrite dans l'historique de la civilisation
  const fiche = await apiGet(`/civilisations/read/${civilisationId}`);
  const gouvernement = fiche.gouvernement ?? fiche.civilisation?.gouvernement;
  const gouvernementId = gouvernement?.id ?? fiche.civilisation.gouvernement_id;
  await apiPut(`/civilisations/gouvernement/update/${gouvernementId}`, session.token, {
    title: gouvernement?.title ?? "Gouvernement", type: gouvernement?.type ?? "Monarchie", civilisation_id: civilisationId, devise: "Par le fer et la foi",
  });
  const civ = await (await fetch(`${API_URL}/historique/civilisation/${civilisationId}`)).json();
  expect(civ.entrees[0]).toMatchObject({ action: "gouvernement" });
  expect(civ.entrees[0].champs).toContainEqual(expect.objectContaining({ label: "Devise", apres: "Par le fer et la foi" }));
});

test("les habitants célèbres : postes et grades des résidents", async ({ page }) => {
  const { personnage: maire } = await apiPost("/personnages/create", session.token, { name: `Aldric ${uniqueSuffix()}`, ville_id: ville.id });
  const { personnage: capitaine } = await apiPost("/personnages/create", session.token, { name: `Brune ${uniqueSuffix()}`, ville_id: ville.id, grade: "Capitaine de la garde" });
  await apiPost("/personnages/create", session.token, { name: `Colin ${uniqueSuffix()}`, ville_id: ville.id });
  await apiPost("/elections/postes", session.token, { entity_type: "ville", entity_id: ville.id, title: "Bourgmestre", personnage_id: maire.id, is_representant: true });

  await page.goto(`/civilisation/${civilisationId}/ville/${ville.id}#personnages`);
  const celebres = main(page).getByTestId("personnalites");
  await expect(celebres.locator("a")).toHaveCount(2);
  // Le représentant d'abord, puis les grades ; le simple habitant n'y figure pas
  await expect(celebres.locator("a").first()).toContainText(maire.name);
  await expect(celebres.locator("a").first()).toContainText(`Bourgmestre (${ville.title})`);
  await expect(celebres.locator("a").nth(1)).toContainText(capitaine.name);
  await expect(celebres.locator("a").nth(1)).toContainText("Capitaine de la garde");
});

test("l'historique d'une ville privée est réservé à ses membres", async ({ page, context }) => {
  await apiPut(`/civilisations/villes/update/${ville.id}`, session.token, {
    id: ville.id, title: ville.title, dimension_id: dimensionId, x: 10, z: 20, civilisation_id: civilisationId, is_public: false,
  });
  expect((await fetch(`${API_URL}/historique/ville/${ville.id}`)).status).toBe(403);
  const autre = await createSession("histoautre");
  expect((await fetch(`${API_URL}/historique/ville/${ville.id}`, { headers: { Authorization: `Bearer ${autre.token}` } })).status).toBe(403);
  const membre = await fetch(`${API_URL}/historique/ville/${ville.id}`, { headers: { Authorization: `Bearer ${session.token}` } });
  expect(membre.status).toBe(200);
  expect((await membre.json()).entrees[0].champs).toContainEqual(expect.objectContaining({ label: "Visibilité", avant: "Publique", apres: "Privée" }));

  // Le fondateur voit toujours la section
  await page.goto(`/civilisation/${civilisationId}/ville/${ville.id}#historique`);
  await expect(main(page).getByRole("heading", { name: "Historique des modifications" })).toBeVisible();
  await context.clearCookies();
});

test("modifier un personnage ou sa description longue entre dans l'historique", async () => {
  const { personnage } = await apiPost("/personnages/create", session.token, { name: `Dame ${uniqueSuffix()}` });
  const modifie = await apiPut(`/personnages/update/${personnage.id}`, session.token, { grade: "Dame d'atours", status: "disparu" });
  expect(modifie.personnage.grade).toBe("Dame d'atours");
  await apiPut(`/descriptions/personnage/${personnage.id}`, session.token, { description_longue: "Née sous l'orme." });
  const { entrees } = await (await fetch(`${API_URL}/historique/personnage/${personnage.id}`)).json();
  // Deux modifications d'affilée du même joueur : une seule entrée
  expect(entrees).toHaveLength(1);
  expect(entrees[0].champs).toEqual(expect.arrayContaining([
    expect.objectContaining({ label: "Grade", avant: null, apres: "Dame d'atours" }),
    expect.objectContaining({ label: "Statut", avant: "Vivant", apres: "Disparu" }),
    expect.objectContaining({ label: "Description", format: "texte", avant: null, apres: "Née sous l'orme." }),
  ]));
});

test("la fiche d'un quartier affiche sa date de fondation en date RP", async ({ page }) => {
  const quartier = await apiPost("/civilisations/quartiers/create", session.token, {
    title: `Faubourg ${uniqueSuffix()}`, ville_id: ville.id, founded_date: "0042-03-15", is_public: true,
  });
  await page.goto(`/quartier/${quartier.id ?? quartier.quartier?.id}`);
  await expect(main(page).getByText("Fondé le 15 mars de l'an 42")).toBeVisible();
});
