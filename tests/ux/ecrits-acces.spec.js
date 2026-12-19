import { execFileSync } from "node:child_process";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { test, expect } from "@playwright/test";
import { API_URL, apiGet, apiPost, blockExternalRequests, createSession, makeModerateur, signIn, uniqueSuffix } from "./helpers.js";

// Écrits : parution à une date RP, écrits réservés, citations dans les chroniques, lecture chapitre par chapitre
test.describe.configure({ mode: "serial" });

const here = path.dirname(fileURLToPath(import.meta.url));
const suffixe = uniqueSuffix();
let auteur;
let membre;
let tiers;
let moderateur;
let civilisationId;
let livreFuturId;
let livreReserveId;
let livreChapitresId;
const chapitres = [];

// Membre simple d'une civilisation, inscrit directement dans la copie jetable de la base de test
function ajouterMembre(userId, civId) {
  const apiDir = path.resolve(process.env.SHARD_API_DIR ?? path.join(here, "../../../Shard-API"));
  const script = "import sqlite3, sys, datetime; db = sqlite3.connect(sys.argv[1]); db.execute('insert into civilisationmembers (user_id, civilisation_id, role, joined_at) values (?, ?, ?, ?)', (int(sys.argv[2]), int(sys.argv[3]), 'Membre', str(datetime.datetime.now()))); db.commit()";
  execFileSync(path.join(apiDir, ".venv", "bin", "python"), ["-c", script, path.join(here, ".env-api", "ShardDB.db"), String(userId), String(civId)]);
}

const lire = async (chemin, session = null) => {
  const response = await fetch(`${API_URL}${chemin}`, { headers: session ? { Authorization: `Bearer ${session.token}` } : {} });
  return { status: response.status, data: await response.json().catch(() => null) };
};

// Lecture d'un livre : l'API répond { code: 404, livre: null } quand le visiteur ne peut pas le lire
const livreLu = async (id, session = null) => (await lire(`/bibliotheque/livres/read/${id}`, session)).data?.livre ?? null;

const main = (page) => page.locator("main.container");

test.beforeAll(async () => {
  auteur = await createSession("scribe");
  membre = await createSession("sujet");
  tiers = await createSession("passant");
  moderateur = await createSession("annaliste");
  makeModerateur(moderateur.account.username);
  civilisationId = (await apiPost("/civilisations/create", auteur.token, { title: `Royaume ${suffixe}`, is_public: true })).civilisation.id;
  ajouterMembre(membre.user.id, civilisationId);

  const creer = async (corps) => (await apiPost("/bibliotheque/livres/create", auteur.token, { user_id: 0, author: "Scribe", is_public: true, ...corps })).id;
  livreFuturId = await creer({ title: `Prophéties ${suffixe}`, published_date: "9999-01-01" });
  livreReserveId = await creer({ title: `Secrets d'État ${suffixe}`, visibilite: "reserve" });
  await apiPost("/bibliotheque/livres/liens", auteur.token, { livre_id: livreReserveId, entity_type: "civilisation", entity_id: civilisationId });
  livreChapitresId = await creer({ title: `Saga ${suffixe}`, published_date: "0001-01-01", mode_lecture: "chapitres" });
  for (const titre of ["L'aube", "Le gué", "La chute"]) {
    const { content } = await apiPost("/bibliotheque/livres/content/create", auteur.token, { livre_id: livreChapitresId, chapitre: titre, content: `${titre} : il était une fois le royaume ${suffixe}.` });
    chapitres.push(content);
  }
});

test("un livre à paraître n'est lu que par ceux qui le gèrent, jusqu'à sa date RP", async ({ page, context }) => {
  expect(await livreLu(livreFuturId)).toBeNull();
  expect(await livreLu(livreFuturId, tiers)).toBeNull();
  const titres = (await apiGet("/bibliotheque/livres/list")).map((item) => item.livre?.title ?? item.title);
  expect(titres).not.toContain(`Prophéties ${suffixe}`);
  expect((await livreLu(livreFuturId, auteur)).acces.a_paraitre).toBe(true);

  await blockExternalRequests(page);
  await signIn(context, auteur);
  await page.goto(`/bibliotheque/livre/${livreFuturId}`);
  await expect(page.getByTestId("livre-a-paraitre")).toContainText("Paraîtra le 1er janvier de l'an 9999");
});

test("un livre réservé est lu par les membres des civilisations liées seulement", async ({ page, context }) => {
  expect(await livreLu(livreReserveId)).toBeNull();
  expect(await livreLu(livreReserveId, tiers)).toBeNull();
  const livre = await livreLu(livreReserveId, membre);
  expect(livre.acces.gere).toBe(false);
  expect(livre.acces.reserve_a.map((entite) => entite.title)).toEqual([`Royaume ${suffixe}`]);

  await blockExternalRequests(page);
  await signIn(context, membre);
  await page.goto(`/bibliotheque/livre/${livreReserveId}`);
  await expect(page.getByTestId("livre-visibilite")).toContainText(`Réservé aux membres de : Royaume ${suffixe}`);
});

test("lecture chapitre par chapitre, choisie par l'auteur et changée par le lecteur", async ({ page }) => {
  await blockExternalRequests(page);
  await page.goto(`/bibliotheque/livre/${livreChapitresId}`);
  // Pas de lecture à la suite : on commence au premier chapitre
  await expect(main(page).locator('section[id^="chapitre-"]')).toHaveCount(0);
  await main(page).getByRole("button", { name: "Commencer la lecture" }).click();
  await expect(page).toHaveURL(new RegExp(`/bibliotheque/livre/${livreChapitresId}/chapitre/1$`));
  await expect(main(page).locator('section[id^="chapitre-"]')).toHaveCount(1);
  await expect(main(page).locator('section[id^="chapitre-"] h2')).toHaveText("L'aube");

  await main(page).getByRole("button", { name: /^Suivant/ }).first().click();
  await expect(page).toHaveURL(/\/chapitre\/2$/);
  await expect(main(page).locator('section[id^="chapitre-"] h2')).toHaveText("Le gué");
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(/\/chapitre\/3$/);
  await expect(main(page).getByText("Fin du livre")).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page).toHaveURL(/\/chapitre\/2$/);
  await expect(main(page).locator('section[id^="chapitre-"] h2')).toHaveText("Le gué");

  // Le marque-page suit les chapitres ouverts
  await page.goto(`/bibliotheque/livre/${livreChapitresId}`);
  await expect(page.getByTestId("marque-page")).toContainText("Reprendre au chapitre II · Le gué");

  // Une ancre de chapitre (recherche, citation) mène à la page du chapitre
  await page.goto(`/bibliotheque/livre/${livreChapitresId}#chapitre-${chapitres[2].id}`);
  await expect(page).toHaveURL(/\/chapitre\/3$/);

  // Le lecteur préfère tout le livre : la fiche le garde pour lui
  await main(page).getByRole("button", { name: "Tout le livre" }).click();
  await expect(page).toHaveURL(new RegExp(`/bibliotheque/livre/${livreChapitresId}#chapitre-${chapitres[2].id}$`));
  await expect(main(page).locator('section[id^="chapitre-"]')).toHaveCount(3);
  await page.reload();
  await expect(main(page).locator('section[id^="chapitre-"]')).toHaveCount(3);
});

test("citer un chapitre dans les chroniques, et le retrouver des deux côtés", async ({ page, context }) => {
  // Un joueur ne cite pas
  const refus = await fetch(`${API_URL}/bibliotheque/citations`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${tiers.token}` },
    body: JSON.stringify({ support: "livre", ecrit_id: livreChapitresId, contenu_id: chapitres[1].id, fait: { title: "Refusé", date_rp: "0003-01-01" } }),
  });
  expect(refus.status).toBe(403);

  await blockExternalRequests(page);
  await signIn(context, moderateur);
  await page.goto(`/bibliotheque/livre/${livreChapitresId}/chapitre/2`);
  await main(page).getByRole("button", { name: "Citer dans les chroniques" }).click();
  const dialog = page.locator("dialog[open]");
  await expect(dialog).toContainText("Citer ce passage dans les chroniques");
  await dialog.getByRole("tab", { name: "Un nouveau fait" }).click();
  await dialog.locator('input[name="title"]').fill(`La chute du Gué ${suffixe}`);
  await dialog.locator('input[name="date_rp"]').fill("0003-04-12");
  await dialog.locator('textarea[name="extrait"]').fill("Le gué tint bon.");
  await dialog.getByRole("button", { name: "Citer", exact: true }).click();
  await expect(page.locator(".alerte:visible")).toContainText("Cité dans les chroniques");
  await page.locator(".alerte:visible .alerte-confirm").click();

  await page.reload();
  const mention = page.getByTestId("mentions-chroniques");
  await expect(mention).toContainText(`La chute du Gué ${suffixe}`);

  // Dans les chroniques : le passage et le lien vers la page du chapitre
  await page.goto("/chroniques");
  const citation = page.getByTestId("citations-fait").filter({ hasText: `Saga ${suffixe}` });
  await expect(citation).toContainText("« Le gué tint bon. »");
  await expect(citation.getByRole("link", { name: new RegExp(`Saga ${suffixe}, chapitre II`) })).toHaveAttribute("href", `/bibliotheque/livre/${livreChapitresId}/chapitre/2`);

  // Les citations d'un écrit qu'on ne peut pas lire restent cachées
  await apiPost("/bibliotheque/citations", moderateur.token, { support: "livre", ecrit_id: livreReserveId, extrait: "Secret", fait: { title: `Conjuration ${suffixe}`, date_rp: "0003-05-01" } });
  const anonyme = await apiGet("/chroniques/list");
  const conjuration = anonyme.find((entree) => entree.title === `Conjuration ${suffixe}`);
  expect(conjuration.citations).toEqual([]);
  const pourMembre = (await lire("/chroniques/list", membre)).data.find((entree) => entree.title === `Conjuration ${suffixe}`);
  expect(pourMembre.citations).toHaveLength(1);
});
