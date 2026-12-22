import { test, expect } from "@playwright/test";
import { API_URL, apiPost, blockExternalRequests, createSession, linkDiscordAccount, readAlert, setForumThreads, setJournalMessages, signIn, uniqueSuffix, choisir } from "./helpers.js";

// Salons du serveur lus dans la bibliothèque : la taverne, les rumeurs et le forum de la diplomatie
// (Shard-API services/salons_lecture.py ; identifiants des salons dans playwright.config.js, SHARD_SALONS_LECTURE).
test.describe.configure({ mode: "serial" });

const TAVERNE = "910001";
const RUMEURS = "910002";
const DIPLOMATIE = "910003";
const FIL_PAIX = "920001";
const FIL_ARCHIVE = "920002";
// Joueur qui a écrit sur Discord un message de la taverne et un message du fil de paix
const discordJoueur = `6${Date.now()}`;
const auteurJoueur = { id: discordJoueur, name: "brennus_irl", is_bot: false };
const nom = `Brennus ${uniqueSuffix()}`;
let joueur;
let personnageId;

const message = (id, content, minute, auteur = { id: "555", name: "aubergiste_irl", is_bot: false }) => ({
  id: String(id), author: auteur, content,
  timestamp: new Date(Date.UTC(2026, 10, 1, 20, minute)).toISOString(), edited_at: null, attachments: [], reactions: {},
});

test.beforeAll(async () => {
  joueur = await createSession("salon");
  linkDiscordAccount(joueur.user.id, discordJoueur);
  personnageId = (await apiPost("/personnages/create", joueur.token, { name: nom })).personnage.id;
  setJournalMessages(TAVERNE, [message(4, "Je lève ma chope au roi.", 30, auteurJoueur), message(3, "Une chope pour le voyageur !", 2), message(2, "Bienvenue à la taverne", 1)]);
  setJournalMessages(RUMEURS, []);
  setForumThreads(DIPLOMATIE, [
    { id: FIL_PAIX, name: "Traité de paix du Nord", created_at: "2026-11-01T18:00:00+00:00", last_message_id: "930002", message_count: 2, archived: false, locked: false, tags: ["Paix"] },
    { id: FIL_ARCHIVE, name: "Alliance des marchands", created_at: "2026-10-01T18:00:00+00:00", last_message_id: null, message_count: 1, archived: true, locked: true, tags: ["Commerce"] },
  ]);
  setJournalMessages(FIL_PAIX, [message(930002, "Nous acceptons vos conditions.", 5, auteurJoueur), message(930001, "Voici nos conditions de paix.", 4, { id: "556", name: "ambassadeur_irl", is_bot: false })]);
});

test("l'API décrit les trois salons et refuse ce qui n'est pas dans le forum", async () => {
  const salons = await (await fetch(`${API_URL}/bibliotheque/salons/list`)).json();
  expect(salons.map((salon) => [salon.cle, salon.forum, salon.disponible])).toEqual([["taverne", false, true], ["rumeurs", false, true], ["diplomatie", true, true]]);

  // Le forum ne se lit pas comme un salon, et un salon n'est pas un fil du forum
  expect((await fetch(`${API_URL}/bibliotheque/salons/diplomatie/contents`)).status).toBe(404);
  expect((await fetch(`${API_URL}/bibliotheque/salons/diplomatie/fils/${TAVERNE}/contents`)).status).toBe(404);
  expect((await fetch(`${API_URL}/bibliotheque/salons/inconnu/contents`)).status).toBe(404);

  const fil = (await (await fetch(`${API_URL}/bibliotheque/salons/diplomatie/fils/${FIL_PAIX}/contents`)).json()).content;
  expect(fil.fil.name).toBe("Traité de paix du Nord");
  expect(fil.messages.map((m) => m.content)).toEqual(["Nous acceptons vos conditions.", "Voici nos conditions de paix."]);
});

test("la bibliothèque présente les salons du serveur et ouvre la taverne", async ({ page }) => {
  await blockExternalRequests(page);
  await page.goto("/bibliotheque#salons");
  await expect(page.getByRole("heading", { name: "Salons du serveur" })).toBeVisible();
  // Lien du menu : les salons seuls
  await expect(page.getByRole("heading", { name: "Journaux", exact: true })).toHaveCount(0);

  await page.getByRole("link", { name: /Taverne/ }).click();
  await expect(page).toHaveURL(/\/bibliotheque\/salon\/taverne$/);
  await expect(page.getByRole("heading", { level: 1, name: "Taverne" })).toBeVisible();
  await expect(page.getByText("Bienvenue à la taverne")).toBeVisible();
  await expect(page.getByText("Une chope pour le voyageur !")).toBeVisible();
  await expect(page.getByText("aubergiste_irl").first()).toBeVisible();
});

test("un salon sans message le dit", async ({ page }) => {
  await blockExternalRequests(page);
  await page.goto("/bibliotheque/salon/rumeurs");
  await expect(page.getByRole("heading", { level: 1, name: "Rumeurs" })).toBeVisible();
  await expect(page.getByText("Ce salon ne contient encore aucun message.")).toBeVisible();
});

test("le forum de la diplomatie liste ses fils, et un fil s'ouvre", async ({ page }) => {
  await blockExternalRequests(page);
  await page.goto("/bibliotheque/salon/diplomatie");
  await expect(page.getByRole("heading", { level: 1, name: "Diplomatie" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Traité de paix du Nord/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Alliance des marchands/ })).toContainText("Archivé");

  // Recherche par étiquette
  await page.getByRole("searchbox", { name: "Rechercher un fil" }).fill("commerce");
  await expect(page.getByRole("link", { name: /Traité de paix du Nord/ })).toHaveCount(0);
  await page.getByRole("searchbox", { name: "Rechercher un fil" }).fill("");

  await page.getByRole("link", { name: /Traité de paix du Nord/ }).click();
  await expect(page).toHaveURL(new RegExp(`/bibliotheque/salon/diplomatie/fil/${FIL_PAIX}$`));
  await expect(page.getByRole("heading", { level: 1, name: "Traité de paix du Nord" })).toBeVisible();
  await expect(page.getByText("Voici nos conditions de paix.")).toBeVisible();
  await expect(page.getByText("Étiquettes :")).toBeVisible();
});

test("un fil hors du forum et un salon inconnu sont introuvables", async ({ page }) => {
  await blockExternalRequests(page);
  await page.goto(`/bibliotheque/salon/diplomatie/fil/${TAVERNE}`);
  await expect(page.getByRole("heading", { name: "Fil introuvable" })).toBeVisible();
  await page.goto("/bibliotheque/salon/inconnu");
  await expect(page.getByRole("heading", { name: "Salon introuvable" })).toBeVisible();
});

// Signer un message : seul son propre message propose l'association, puis le personnage remplace le pseudo Discord
async function signer(page, texte) {
  await expect(page.getByText(texte)).toBeVisible();
  const associer = page.getByRole("button", { name: "Associer à un personnage" });
  await expect(associer).toHaveCount(1);
  await associer.click();
  const dialog = page.locator("dialog[open]");
  await choisir(dialog.locator('[data-champ="personnage_id"]'), { label: nom });
  await dialog.locator('button[type="submit"]').click();
  expect(await readAlert(page)).toMatch(new RegExp(`signé par ${nom}`));
  await expect(page.getByRole("link", { name: nom, exact: true })).toBeVisible();
  await expect(page.getByText("joué par brennus_irl")).toBeVisible();
}

test("l'auteur Discord signe ses messages de la taverne et d'un fil du forum", async ({ browser }) => {
  const context = await browser.newContext({ locale: "fr-FR" });
  await blockExternalRequests(context);
  await signIn(context, joueur);
  const page = await context.newPage();

  await page.goto("/bibliotheque/salon/taverne");
  await signer(page, "Je lève ma chope au roi.");
  await page.goto(`/bibliotheque/salon/diplomatie/fil/${FIL_PAIX}`);
  await signer(page, "Nous acceptons vos conditions.");
  await context.close();
});

test("un autre joueur ne peut pas signer ce message, et la fiche du personnage le liste", async ({ page }) => {
  const autre = await createSession("salonV");
  const refus = await fetch(`${API_URL}/personnages/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${autre.token}` },
    body: JSON.stringify({ salon: "taverne", message_id: "4", personnage_id: personnageId }),
  });
  expect(refus.status).toBe(403);

  await blockExternalRequests(page);
  await page.goto(`/personnage/${personnageId}#messages`);
  await expect(page.getByText("Je lève ma chope au roi.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Taverne", exact: true })).toHaveAttribute("href", "/bibliotheque/salon/taverne");
  await expect(page.getByRole("link", { name: "Diplomatie · Traité de paix du Nord" })).toHaveAttribute("href", `/bibliotheque/salon/diplomatie/fil/${FIL_PAIX}`);
});
