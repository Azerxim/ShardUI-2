import { test, expect } from "@playwright/test";
import { API_URL, apiGet, apiPost, blockExternalRequests, createDiscordJournal, createSession, readAlert, signIn, uniqueSuffix } from "./helpers.js";

// Bibliothèque : recherche dans le texte des livres, chapitres réordonnés, marque-page et co-auteurs
test.describe.configure({ mode: "serial" });

let auteur;
let coauteur;
let tiers;
let livreId;
let livrePriveId;
let chapitres = [];
const suffixe = uniqueSuffix();
// Mot propre à ce test, accentué dans le texte, cherché sans accent
const motTexte = `Éclatombre${suffixe}`;
const motCherche = `eclatombre${suffixe}`;

const requete = async (method, path, token, body) => {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, data: await response.json().catch(() => null) };
};

const longTexte = (titre) => Array.from({ length: 40 }, (_, i) => `${titre}, paragraphe ${i + 1}. Les chroniqueurs racontent la longue marche des peuples du nord.`).join("\n\n");

test.beforeAll(async () => {
  auteur = await createSession("plume");
  coauteur = await createSession("encre");
  tiers = await createSession("lecteur");
  livreId = (await apiPost("/bibliotheque/livres/create", auteur.token, { user_id: 0, author: "Plume", title: `Annales ${suffixe}`, is_public: true })).id;
  for (const [titre, texte] of [
    ["Prologue", longTexte("Prologue")],
    ["La forge", `${longTexte("La forge")}\n\nAu cœur de la **forge**, la lame ${motTexte} fut trempée.`],
    ["Épilogue", longTexte("Épilogue")],
  ]) {
    const { content } = await apiPost("/bibliotheque/livres/content/create", auteur.token, { livre_id: livreId, chapitre: titre, content: texte });
    chapitres.push(content);
  }
  livrePriveId = (await apiPost("/bibliotheque/livres/create", auteur.token, { user_id: 0, author: "Plume", title: `Carnet ${suffixe}`, is_public: false })).id;
  await apiPost("/bibliotheque/livres/content/create", auteur.token, { livre_id: livrePriveId, chapitre: "Notes", content: `Secret : ${motTexte} est caché ici.` });
});

const main = (page) => page.locator("main.container");

test("réordonner les chapitres : tous, une fois chacun, par ceux qui ont les droits", async () => {
  const ids = chapitres.map((c) => c.id);
  expect((await requete("PUT", `/bibliotheque/livres/${livreId}/chapitres/ordre`, tiers.token, { ids: [...ids].reverse() })).status).toBe(403);
  expect((await requete("PUT", `/bibliotheque/livres/${livreId}/chapitres/ordre`, auteur.token, { ids: ids.slice(1) })).status).toBe(400);
  expect((await requete("PUT", `/bibliotheque/livres/${livreId}/chapitres/ordre`, auteur.token, { ids: [ids[0], ids[0], ids[1]] })).status).toBe(400);

  const { status, data } = await requete("PUT", `/bibliotheque/livres/${livreId}/chapitres/ordre`, auteur.token, { ids: [ids[2], ids[0], ids[1]] });
  expect(status).toBe(200);
  expect(data.contents.map((c) => c.chapitre)).toEqual(["Épilogue", "Prologue", "La forge"]);
  // Modifier un chapitre sans donner son ordre ne le déplace plus
  await requete("PUT", `/bibliotheque/livres/content/update/${ids[1]}`, auteur.token, { livre_id: livreId, chapitre: "La forge" });
  expect((await apiGet(`/bibliotheque/livres/contents/read/${livreId}`)).contents.map((c) => c.chapitre)).toEqual(["Épilogue", "Prologue", "La forge"]);
  // Remise dans l'ordre d'origine pour la suite
  await requete("PUT", `/bibliotheque/livres/${livreId}/chapitres/ordre`, auteur.token, { ids });
});

test("réordonner depuis la page du livre", async ({ page, context }) => {
  await blockExternalRequests(page);
  await signIn(context, auteur);
  await page.goto(`/bibliotheque/livre/${livreId}`);
  await main(page).getByRole("button", { name: "Réordonner" }).click();
  await expect(page.getByTestId("ordre-chapitre")).toHaveCount(3);
  await page.getByRole("button", { name: "Monter « Épilogue »" }).click();
  await page.getByRole("button", { name: "Monter « Épilogue »" }).click();
  await expect(page.getByTestId("ordre-chapitre").first()).toContainText("Épilogue");
  await page.getByRole("button", { name: "Enregistrer l'ordre" }).click();
  await expect(page.locator(".alerte:visible")).toContainText("Ordre enregistré");
  expect((await apiGet(`/bibliotheque/livres/contents/read/${livreId}`)).contents[0].chapitre).toBe("Épilogue");
  // Rechargée, la page garde l'ordre
  await page.reload();
  await expect(main(page).locator("ol").first().locator("li").first()).toContainText("Épilogue");
  await requete("PUT", `/bibliotheque/livres/${livreId}/chapitres/ordre`, auteur.token, { ids: chapitres.map((c) => c.id) });
});

test("recherche dans le texte : sans accents, livres privés réservés", async () => {
  const publique = await apiGet(`/bibliotheque/livres/recherche?q=${motCherche}`);
  expect(publique.livres.map((r) => r.livre.id)).toEqual([livreId]);
  const passage = publique.livres[0].passages[0];
  expect(passage).toMatchObject({ contenu_id: chapitres[1].id, numero: 2, chapitre: "La forge" });
  // Markdown retiré de l'extrait, mot repéré pour le surlignage
  expect(passage.extrait).toContain("Au cœur de la forge");
  const [debut, fin] = passage.surlignes[0];
  expect([...passage.extrait].slice(debut, fin).join("")).toBe(motTexte);
  // Plusieurs mots : tous dans le même chapitre
  expect((await apiGet(`/bibliotheque/livres/recherche?q=${motCherche}%20forge`)).total).toBe(1);
  expect((await apiGet(`/bibliotheque/livres/recherche?q=${motCherche}%20introuvable`)).total).toBe(0);

  const auteurVoit = (await requete("GET", `/bibliotheque/livres/recherche?q=${motCherche}`, auteur.token)).data;
  expect(auteurVoit.livres.map((r) => r.livre.id).sort()).toEqual([livreId, livrePriveId].sort());
  const tiersVoit = (await requete("GET", `/bibliotheque/livres/recherche?q=${motCherche}`, tiers.token)).data;
  expect(tiersVoit.livres.map((r) => r.livre.id)).toEqual([livreId]);
});

test("la bibliothèque montre le passage, qui mène au chapitre surligné", async ({ page }) => {
  await blockExternalRequests(page);
  await page.goto("/bibliotheque");
  await page.getByLabel("Rechercher dans la bibliothèque").fill(motCherche);
  const passages = page.getByTestId("passages-livres");
  await expect(passages).toContainText(`Annales ${suffixe}`);
  await expect(passages.locator("mark")).toHaveText(motTexte);
  // Le livre trouvé par son texte reste sur l'étagère ; le carnet privé n'est pas montré
  await expect(passages).not.toContainText(`Carnet ${suffixe}`);
  await passages.getByRole("link", { name: /Chapitre II · La forge/ }).click();
  await expect(page).toHaveURL(new RegExp(`/bibliotheque/livre/${livreId}\\?q=${motCherche}#chapitre-${chapitres[1].id}$`));
  await expect(page.getByTestId("recherche-livre")).toContainText("1 occurrence surlignée");
  await expect(page.locator(`#chapitre-${chapitres[1].id}`)).toBeInViewport();
});

test("marque-page : le dernier chapitre lu est proposé à la réouverture", async ({ page }) => {
  await blockExternalRequests(page);
  await page.goto(`/bibliotheque/livre/${livreId}`);
  await expect(page.getByTestId("marque-page")).toHaveCount(0);
  // Le lecteur fait défiler la page à la molette jusqu'au troisième chapitre
  await page.mouse.move(600, 400);
  const distance = await page.locator(`#chapitre-${chapitres[2].id}`).evaluate((section) => section.getBoundingClientRect().top - window.innerHeight * 0.2);
  await page.mouse.wheel(0, distance);
  await expect.poll(() => page.evaluate((cle) => JSON.parse(localStorage.getItem("marque-pages-livres") || "{}")[cle]?.chapitreId, String(livreId))).toBe(chapitres[2].id);

  await page.reload();
  await page.evaluate(() => window.scrollTo(0, 0));
  const marque = page.getByTestId("marque-page");
  await expect(marque).toContainText("Reprendre au chapitre III · Épilogue");
  await marque.getByRole("button", { name: /Reprendre/ }).click();
  await expect(page.locator(`#chapitre-${chapitres[2].id}`)).toBeInViewport();
  await marque.getByRole("button", { name: "Retirer le marque-page" }).click();
  await expect(page.getByTestId("marque-page")).toHaveCount(0);
});

test("co-auteurs d'un livre : ajoutés par l'auteur, ils écrivent mais ne suppriment pas", async () => {
  expect((await requete("POST", "/bibliotheque/coauteurs", tiers.token, { support: "livre", ecrit_id: livreId, username: tiers.account.username })).status).toBe(403);
  expect((await requete("POST", "/bibliotheque/coauteurs", auteur.token, { support: "livre", ecrit_id: livreId, username: "personne-introuvable" })).status).toBe(404);
  expect((await requete("POST", "/bibliotheque/coauteurs", auteur.token, { support: "livre", ecrit_id: livreId, username: auteur.account.username })).status).toBe(400);

  expect((await requete("PUT", `/bibliotheque/livres/update/${livreId}`, coauteur.token, { user_id: 0, author: "Plume", title: `Annales ${suffixe}`, description: "Essai" })).status).toBe(403);
  const ajout = await requete("POST", "/bibliotheque/coauteurs", auteur.token, { support: "livre", ecrit_id: livreId, username: coauteur.account.username });
  expect(ajout.status).toBe(200);
  expect((await requete("POST", "/bibliotheque/coauteurs", auteur.token, { support: "livre", ecrit_id: livreId, username: coauteur.account.username })).status).toBe(400);

  // Prévenu par une notification
  const notifications = (await requete("GET", "/notifications/mine", coauteur.token)).data;
  expect(JSON.stringify(notifications)).toContain(`co-auteur de « Annales ${suffixe} »`);

  expect((await requete("PUT", `/bibliotheque/livres/update/${livreId}`, coauteur.token, { user_id: 0, author: "Plume", title: `Annales ${suffixe}`, description: "Écrit à deux mains" })).status).toBe(200);
  const nouveau = await requete("POST", "/bibliotheque/livres/content/create", coauteur.token, { livre_id: livreId, chapitre: "Annexe", content: "Ajout du co-auteur." });
  expect(nouveau.status).toBe(200);
  expect((await requete("PUT", `/bibliotheque/livres/${livreId}/chapitres/ordre`, coauteur.token, { ids: [...chapitres.map((c) => c.id), nouveau.data.content.id] })).status).toBe(200);
  // Ni suppression du livre, ni choix d'autres co-auteurs
  expect((await requete("DELETE", `/bibliotheque/livres/delete/${livreId}`, coauteur.token)).status).toBe(403);
  expect((await requete("POST", "/bibliotheque/coauteurs", coauteur.token, { support: "livre", ecrit_id: livreId, username: tiers.account.username })).status).toBe(403);
  // Un tiers ne retire pas un co-auteur
  expect((await requete("DELETE", `/bibliotheque/coauteurs/${ajout.data.coauteur.id}`, tiers.token)).status).toBe(403);
  expect((await apiGet(`/bibliotheque/coauteurs/livre/${livreId}`)).map((c) => c.username)).toEqual([coauteur.account.username]);
});

test("le co-auteur voit ses droits sur la page et peut se retirer", async ({ page, context }) => {
  await blockExternalRequests(page);
  await signIn(context, coauteur);
  await page.goto(`/bibliotheque/livre/${livreId}`);
  const section = main(page).getByTestId("coauteurs");
  await expect(section).toContainText(coauteur.user.full_name ?? coauteur.account.full_name);
  await expect(main(page).getByRole("button", { name: "Réordonner" })).toBeVisible();
  // L'auteur seul ajoute des co-auteurs
  await expect(section.getByRole("button", { name: "Ajouter" })).toHaveCount(0);
  await section.getByRole("button", { name: "Ne plus être co-auteur" }).click();
  await page.locator(".alerte:visible .alerte-confirm").click();
  await expect.poll(async () => (await apiGet(`/bibliotheque/coauteurs/livre/${livreId}`)).length).toBe(0);
});

test("l'auteur ajoute un co-auteur depuis la page", async ({ page, context }) => {
  await blockExternalRequests(page);
  await signIn(context, auteur);
  await page.goto(`/bibliotheque/livre/${livreId}`);
  const section = main(page).getByTestId("coauteurs");
  await section.getByRole("button", { name: "Ajouter" }).click();
  const dialog = page.locator("dialog[open]");
  await dialog.locator('input[type="text"]').fill(coauteur.account.username);
  await dialog.locator('button[type="submit"]').click();
  expect(await readAlert(page)).toMatch(/co-auteur/);
  await expect(section).toContainText(coauteur.account.full_name);
});

test("co-auteur d'un journal : il le modifie, seul l'auteur le supprime", async () => {
  const journalId = createDiscordJournal({ title: `Gazette ${suffixe}`, uid: `77${Date.now()}`, userId: auteur.user.id });
  const corps = { user_id: 0, author: "Testeur", title: `Gazette ${suffixe}`, description: "Nouvelles du port" };
  expect((await requete("PUT", `/bibliotheque/journaux/update/${journalId}`, coauteur.token, corps)).status).toBe(403);
  await apiPost("/bibliotheque/coauteurs", auteur.token, { support: "journal", ecrit_id: journalId, username: coauteur.account.username });
  expect((await requete("PUT", `/bibliotheque/journaux/update/${journalId}`, coauteur.token, corps)).status).toBe(200);
  expect((await requete("DELETE", `/bibliotheque/journaux/delete/${journalId}?supprimer_salon=false`, coauteur.token)).status).toBe(403);
  // L'écrit supprimé emporte ses co-auteurs
  expect((await requete("DELETE", `/bibliotheque/journaux/delete/${journalId}?supprimer_salon=false`, auteur.token)).status).toBe(200);
  expect((await apiGet("/bibliotheque/coauteurs/list")).some((c) => c.support === "journal" && c.ecrit_id === journalId)).toBe(false);
});

test("étagère : un livre tourné de face s'ouvre d'un clic sur sa couverture", async ({ page }) => {
  await blockExternalRequests(page);
  await page.goto("/bibliotheque");
  const lien = page.locator(`a.livre-3d-lien[aria-label^="Annales ${suffixe}"]`);
  await lien.scrollIntoViewIfNeeded();
  const dos = await lien.boundingBox();
  await page.mouse.move(dos.x + dos.width / 2, dos.y + dos.height / 2);
  // Couverture tournée, gardée dans l'écran (premier livre de sa rangée) : clic sur son bord gauche, hors du dos
  const couverture = lien.locator("xpath=..").locator(".livre-couverture");
  await expect.poll(async () => (await couverture.boundingBox())?.width ?? 0).toBeGreaterThan(dos.width * 2);
  await page.waitForTimeout(700);
  const zone = await couverture.boundingBox();
  expect(zone.x).toBeGreaterThanOrEqual(0);
  await page.mouse.click(zone.x + zone.width * 0.15, zone.y + zone.height / 2);
  await expect(page).toHaveURL(new RegExp(`/bibliotheque/livre/${livreId}$`));
});
