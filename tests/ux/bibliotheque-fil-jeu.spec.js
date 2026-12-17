import { execFileSync } from "node:child_process";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { test, expect } from "@playwright/test";
import { API_URL, apiGet, apiPost, blockExternalRequests, createDiscordJournal, createSession, setJournalMessages, signIn, uniqueSuffix } from "./helpers.js";

// Bibliothèque : le fil du monde, les livres en jeu (commande Minecraft, import) et l'impression d'un livre
test.describe.configure({ mode: "serial" });

const here = path.dirname(fileURLToPath(import.meta.url));
const suffixe = uniqueSuffix();
let auteur;
let civilisationId;
let livreId;

// Requête SQL sur la copie jetable de la base de test
function sql(requete, ...valeurs) {
  const apiDir = path.resolve(process.env.SHARD_API_DIR ?? path.join(here, "../../../Shard-API"));
  const script = "import sqlite3, sys, json; db = sqlite3.connect(sys.argv[1]); db.execute(sys.argv[2], json.loads(sys.argv[3])); db.commit()";
  execFileSync(path.join(apiDir, ".venv", "bin", "python"), ["-c", script, path.join(here, ".env-api", "ShardDB.db"), requete, JSON.stringify(valeurs)]);
}

// Message n du salon, posté à la minute n
const message = (n, texte, auteurId = "901") => ({
  id: `${Date.now() % 100000}${n}${Math.floor(Math.random() * 1000)}`,
  author: { id: auteurId, name: `plume${auteurId}`, is_bot: false },
  content: `${texte} ${suffixe}`,
  timestamp: new Date(Date.UTC(2031, 0, 1, 10, n)).toISOString(), edited_at: null, attachments: [], reactions: {},
});

const textesDuFil = (fil) => fil.messages.map((m) => m.content).filter((texte) => texte.endsWith(suffixe)).map((texte) => texte.replace(` ${suffixe}`, ""));

test.beforeAll(async () => {
  auteur = await createSession("gazetier");
  civilisationId = (await apiPost("/civilisations/create", auteur.token, { title: `Comté ${suffixe}`, is_public: true })).civilisation.id;

  const uids = { monde: `91${Date.now()}1`, gazette: `91${Date.now()}2`, secret: `91${Date.now()}3` };
  const monde = createDiscordJournal({ title: `Annales du monde ${suffixe}`, uid: uids.monde, userId: auteur.user.id });
  const gazette = createDiscordJournal({ title: `Gazette ${suffixe}`, uid: uids.gazette, userId: auteur.user.id });
  const secret = createDiscordJournal({ title: `Carnet secret ${suffixe}`, uid: uids.secret, userId: auteur.user.id });
  sql("update journaux set categorie = 'monde', visibilite = 'public', is_public = 1 where id = ?", monde);
  sql("update journaux set categorie = 'gazette', visibilite = 'public', is_public = 1 where id = ?", gazette);
  sql("update journaux set visibilite = 'prive', is_public = 0 where id = ?", secret);
  await apiPost("/bibliotheque/journaux/liens", auteur.token, { journal_id: monde, entity_type: "civilisation", entity_id: civilisationId });
  // Du plus récent au plus ancien, comme Discord
  setJournalMessages(uids.monde, [message(3, "Monde 3"), message(1, "Monde 1")]);
  setJournalMessages(uids.gazette, [message(4, "Gazette 4", "902"), message(2, "Gazette 2", "902")]);
  setJournalMessages(uids.secret, [message(5, "Secret 5")]);

  livreId = (await apiPost("/bibliotheque/livres/create", auteur.token, { user_id: 0, author: "Gazetier", title: `Récits du comté ${suffixe}`, is_public: true })).id;
  await apiPost("/bibliotheque/livres/content/create", auteur.token, { livre_id: livreId, chapitre: "Le départ", content: `Il était une **fois** un comté.\n\n${"La route était longue et les nuits froides. ".repeat(60)}` });
  await apiPost("/bibliotheque/livres/content/create", auteur.token, { livre_id: livreId, chapitre: "Le retour", content: "Ils revinrent au printemps." });
});

test("le fil du monde : tous les journaux lisibles, du plus récent au plus ancien, et ses filtres", async ({ page }) => {
  const fil = await apiGet("/bibliotheque/fil");
  expect(textesDuFil(fil)).toEqual(["Gazette 4", "Monde 3", "Gazette 2", "Monde 1"]);
  expect(textesDuFil(await apiGet("/bibliotheque/fil?categorie=monde"))).toEqual(["Monde 3", "Monde 1"]);
  expect(textesDuFil(await apiGet(`/bibliotheque/fil?civilisation=${civilisationId}`))).toEqual(["Monde 3", "Monde 1"]);
  expect(fil.choix.civilisations.map((civ) => civ.title)).toContain(`Comté ${suffixe}`);
  // Le journal privé n'est dans le fil que de ceux qui le gèrent
  const pourAuteur = await (await fetch(`${API_URL}/bibliotheque/fil`, { headers: { Authorization: `Bearer ${auteur.token}` } })).json();
  expect(textesDuFil(pourAuteur)[0]).toBe("Secret 5");

  await blockExternalRequests(page);
  await page.goto("/bibliotheque/fil");
  const fils = page.getByTestId("fil-du-monde");
  await expect(fils).toContainText(`Gazette 4 ${suffixe}`);
  await expect(fils).not.toContainText(`Secret 5 ${suffixe}`);
  // Le journal de chaque message, avec un lien vers le message
  await expect(page.getByTestId("fil-groupe").filter({ hasText: `Monde 3 ${suffixe}` }).getByRole("link", { name: new RegExp(`Annales du monde ${suffixe}`) })).toHaveAttribute("href", /#message-/);

  await page.getByRole("group", { name: "Catégories" }).getByRole("button", { name: "Monde" }).click();
  await expect(page).toHaveURL(/categorie=monde/);
  await expect(fils).toContainText(`Monde 3 ${suffixe}`);
  await expect(fils).not.toContainText(`Gazette 4 ${suffixe}`);
});

test("livre en jeu : la commande Minecraft d'un livre, et l'import d'un livre écrit en jeu", async ({ page, context }) => {
  await blockExternalRequests(page);
  await signIn(context, auteur);
  await page.goto(`/bibliotheque/livre/${livreId}`);
  await page.locator("main.container").getByRole("button", { name: "En jeu" }).click();
  const dialog = page.locator("dialog[open]");
  await expect(dialog).toContainText("Livre en jeu");
  const tome = dialog.getByTestId("tome-minecraft");
  await expect(tome).toHaveCount(1);
  await expect(tome.locator("textarea")).toHaveValue(new RegExp(`^give @p minecraft:written_book\\[minecraft:written_book_content=\\{title:"Récits du comté`));
  // Un chapitre seul, au format d'avant la 1.21.5 (pages en JSON)
  await dialog.getByLabel("Contenu du livre en jeu").selectOption({ label: "Chapitre II · Le retour" });
  await dialog.getByLabel("Version du jeu").selectOption("ancien");
  await expect(tome.locator("textarea")).toHaveValue(`give @p minecraft:written_book[minecraft:written_book_content={title:"Le retour",author:"Gazetier",pages:['{"text":"Ils revinrent au printemps."}']}] 1`);

  // Import : sortie de /data get entity @s SelectedItem d'un livre en cours d'écriture
  await dialog.getByRole("tab", { name: "Importer depuis le jeu" }).click();
  await dialog.getByLabel("Livre copié depuis le jeu").fill(`Gazetier has the following entity data: {count: 1, id: "minecraft:written_book", components: {"minecraft:written_book_content": {pages: [{raw: "§lLa foire§r du comté"}, {raw: '{"text":"Deuxième page","extra":[{"text":" du livre"}]}'}], title: {raw: "Foire ${suffixe}"}, author: "Gazetier", resolved: 1b}}}`);
  await dialog.getByRole("button", { name: "Lire le livre" }).click();
  await expect(dialog.getByTestId("import-minecraft")).toContainText("2 pages");
  await expect(dialog.locator('input[name="titre-chapitre-jeu"]')).toHaveValue(`Foire ${suffixe}`);
  await dialog.getByRole("button", { name: "Ajouter comme chapitre" }).click();
  await expect(page.locator(".swal2-popup")).toContainText("Chapitre ajouté");
  const contenus = await apiGet(`/bibliotheque/livres/contents/read/${livreId}`);
  const importe = contenus.contents.find((c) => c.chapitre === `Foire ${suffixe}`);
  expect(importe.content).toBe("La foire du comté\n\nDeuxième page du livre");
});

test("impression : le livre complet en grimoire, sans la barre d'outils sur papier", async ({ page }) => {
  await blockExternalRequests(page);
  await page.goto(`/bibliotheque/livre/${livreId}`);
  await page.locator("main.container").getByRole("button", { name: "Imprimer" }).click();
  await expect(page).toHaveURL(new RegExp(`/bibliotheque/livre/${livreId}/impression$`));
  const grimoire = page.getByTestId("grimoire");
  await expect(grimoire.locator("h1")).toHaveText(`Récits du comté ${suffixe}`);
  await expect(page.getByTestId("grimoire-chapitre")).toHaveCount(3);
  await expect(grimoire).toContainText("Table des chapitres");
  await expect(page.getByRole("button", { name: "Imprimer ou enregistrer en PDF" })).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: "Imprimer ou enregistrer en PDF" })).toBeHidden();
  const pdf = await page.pdf({ preferCSSPageSize: true });
  expect(pdf.length).toBeGreaterThan(5000);
});
