import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

// Donne le rôle de modérateur RP à un compte, directement dans la copie jetable de la base de test
export function makeModerateur(username) {
  const apiDir = path.resolve(process.env.SHARD_API_DIR ?? path.join(here, "../../../Shard-API"));
  const script = "import sqlite3, sys; db = sqlite3.connect(sys.argv[1]); db.execute('update users set is_moderateur = 1 where username = ?', (sys.argv[2],)); db.commit()";
  execFileSync(path.join(apiDir, ".venv", "bin", "python"), ["-c", script, path.join(here, ".env-api", "ShardDB.db"), username]);
}

// Donne les droits d'administrateur à un compte de test
export function makeAdmin(username) {
  runPython("import sqlite3, sys; db = sqlite3.connect(sys.argv[1]); db.execute('update users set is_admin = 1 where username = ?', (sys.argv[2],)); db.commit()", [username]);
}

// Avance l'horloge d'un scrutin : chaque champ (vote_debut, vote_fin, tour2_fin) placé à maintenant + minutes
export function deplacerScrutin(scrutinId, champs) {
  for (const [champ, minutes] of Object.entries(champs)) {
    if (!["vote_debut", "vote_fin", "tour2_fin"].includes(champ)) throw new Error(`Champ inconnu : ${champ}`);
    runPython(`import sqlite3, sys, datetime; db = sqlite3.connect(sys.argv[1]); db.execute('update scrutins set ${champ} = ? where id = ?', (str(datetime.datetime.now() + datetime.timedelta(minutes=float(sys.argv[3]))), int(sys.argv[2]))); db.commit()`, [scrutinId, minutes]);
  }
}

function runPython(script, args) {
  const apiDir = path.resolve(process.env.SHARD_API_DIR ?? path.join(here, "../../../Shard-API"));
  return execFileSync(path.join(apiDir, ".venv", "bin", "python"), ["-c", script, path.join(here, ".env-api", "ShardDB.db"), ...args.map(String)]).toString().trim();
}

// Lie un compte externe (discord, microsoft) à un compte de test, sans passer par l'autorisation OAuth
export function linkPlatform(userId, platform, uid) {
  runPython("import sqlite3, sys, datetime; db = sqlite3.connect(sys.argv[1]); db.execute('insert into userplatforms (user_id, platform, uid, username, linked_at) values (?, ?, ?, ?, ?)', (int(sys.argv[2]), sys.argv[3], sys.argv[4], 'Joueur ' + sys.argv[4], str(datetime.datetime.now()))); db.commit()", [userId, platform, uid]);
}

export const linkDiscordAccount = (userId, discordUid) => linkPlatform(userId, "discord", discordUid);

// Journal relié à un salon Discord, inséré directement en base (créer un journal par l'API créerait un vrai salon)
export function createDiscordJournal({ title, uid, userId, coverIcon = null }) {
  return Number(runPython("import sqlite3, sys, datetime; db = sqlite3.connect(sys.argv[1]); cur = db.execute('insert into journaux (user_id, author, title, uid, cover_icon, created_at) values (?, ?, ?, ?, ?, ?)', (int(sys.argv[4]), 'Testeur', sys.argv[2], sys.argv[3], sys.argv[5] or None, str(datetime.datetime.now()))); db.commit(); print(cur.lastrowid)", [title, uid, userId, coverIcon ?? ""]));
}

// Change l'auteur (compte) d'un journal
export function setJournalOwner(journalId, userId) {
  runPython("import sqlite3, sys; db = sqlite3.connect(sys.argv[1]); db.execute('update journaux set user_id = ? where id = ?', (int(sys.argv[3]), int(sys.argv[2]))); db.commit()", [String(journalId), String(userId)]);
}

// Messages renvoyés par l'API de test pour un salon (voir SHARD_FAKE_JOURNAL_MESSAGES dans playwright.config.js)
export function setJournalMessages(channelId, messages) {
  const file = path.join(here, ".env-api", "fake-journal-messages.json");
  const data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf-8")) : {};
  data[String(channelId)] = messages;
  fs.writeFileSync(file, JSON.stringify(data));
}

// Fils d'un forum du faux serveur, du plus récent au plus ancien (voir SHARD_FAKE_FORUM_THREADS)
export function setForumThreads(forumId, fils) {
  const file = path.join(here, ".env-api", "fake-forum-threads.json");
  const data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf-8")) : {};
  data[String(forumId)] = fils;
  fs.writeFileSync(file, JSON.stringify(data));
}

// Salons du faux serveur Discord : { "<id>": { name, category_id, type } } (voir SHARD_FAKE_DISCORD_CHANNELS)
const fichierSalons = () => path.join(here, ".env-api", "fake-discord-channels.json");
export function readDiscordChannels() {
  return fs.existsSync(fichierSalons()) ? JSON.parse(fs.readFileSync(fichierSalons(), "utf-8")) : {};
}
export function addDiscordChannel(channelId, salon) {
  fs.writeFileSync(fichierSalons(), JSON.stringify({ ...readDiscordChannels(), [String(channelId)]: { type: "text", ...salon } }));
}

// Annonces Discord enregistrées par l'API de test : [{ channel, content }] (voir SHARD_FAKE_DISCORD_ANNOUNCEMENTS)
export function readAnnouncements() {
  const file = path.join(here, ".env-api", "fake-discord-announcements.jsonl");
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, "utf-8").split("\n").filter(Boolean).map((line) => JSON.parse(line));
}

// Générations de la carte demandées depuis la page des statistiques du monde : [{ auteur, date }] (SHARD_FAKE_MAP_GENERATION)
export function readMapGenerations() {
  const file = path.join(here, ".env-api", "fake-map-generation.jsonl");
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, "utf-8").split("\n").filter(Boolean).map((line) => JSON.parse(line));
}

// Événements programmés Discord du calendrier : [{ action: create | edit | delete, evenement_id, name, … }] (SHARD_FAKE_DISCORD_EVENTS)
export function readDiscordEvents() {
  const file = path.join(here, ".env-api", "fake-discord-events.jsonl");
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, "utf-8").split("\n").filter(Boolean).map((line) => JSON.parse(line));
}

// Relevés quotidiens d'une civilisation (courbes « Évolution ») : l'API n'écrit que celui du jour
export function noterReleves(civilisationId, releves) {
  for (const { jour, date_rp, habitants, soldats, batiments } of releves) {
    runPython("import sqlite3, sys; db = sqlite3.connect(sys.argv[1]); a = sys.argv[2:]; db.execute('delete from civilisationreleves where civilisation_id = ? and jour = ?', a[:2]); db.execute('insert into civilisationreleves (civilisation_id, jour, date_rp, habitants, soldats, batiments, villes) values (?, ?, ?, ?, ?, ?, 1)', a); db.commit()", [civilisationId, jour, date_rp, habitants, soldats, batiments]);
  }
}

export const API_URL = process.env.SHARD_TEST_API_URL ?? "http://127.0.0.1:8011/api";

export const uniqueSuffix = () => `${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;

// Statut du serveur Minecraft, skins… : bloqués pour des tests reproductibles, même hors ligne
export async function blockExternalRequests(target) {
  await target.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (route) => route.abort());
}

export async function apiGet(path) {
  const response = await fetch(`${API_URL}${path}`);
  return response.json();
}

export async function apiPost(path, token, body) {
  const response = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`POST ${path} : ${response.status}`);
  return response.json();
}

// Compte créé directement par l'API, avec son jeton
export async function createSession(prefix = "ux") {
  const suffix = uniqueSuffix();
  const account = { username: `${prefix}${suffix}`, full_name: `Joueur ${suffix}`, email: `${prefix}${suffix}@test.local`, password: "MotDePasse123" };
  const created = await fetch(`${API_URL}/users/create`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(account),
  });
  if (!created.ok) throw new Error(`Création du compte de test : ${created.status}`);
  const user = await created.json();
  const tokenResponse = await fetch(`${API_URL}/users/token`, {
    method: "POST",
    body: new URLSearchParams({ username: account.username, password: account.password }),
  });
  const { access_token: token } = await tokenResponse.json();
  return { account, user, token };
}

// Nouveau jeton pour un compte de test : toute connexion (mot de passe ou Discord) ferme les sessions précédentes du compte
export async function refreshSession(session) {
  const response = await fetch(`${API_URL}/users/token`, {
    method: "POST",
    body: new URLSearchParams({ username: session.account.username, password: session.account.password }),
  });
  const { access_token: token } = await response.json();
  return { ...session, token };
}

// Ouvre la session dans le navigateur avant chaque chargement de page. Le profil est relu à l'API (rôles donnés par
// makeAdmin ou makeModerateur depuis la création du compte) : sinon le site, qui réaligne le profil au chargement,
// verrait un rôle changer et remonterait la page en cours de test (services/syncRoles.js).
export async function signIn(context, session) {
  const verifie = await fetch(`${API_URL}/users/verify`, { headers: { Authorization: `Bearer ${session.token}` } });
  const user = verifie.ok ? (await verifie.json()).user ?? session.user : session.user;
  await context.addInitScript(([user, token]) => {
    localStorage.setItem("user", user);
    localStorage.setItem("token", token);
  }, [JSON.stringify(user), session.token]);
}

// Lit l'alerte affichée puis la ferme : un message en bas de l'écran (toast de utils/fenetres.jsx) ou une question
// (utils/alerte.jsx, components/ui/Alerte.jsx). button : "confirm" (le message se ferme par sa croix), "deny" ou
// "cancel". Classes communes : .alerte, .alerte-success|error|info|warning|question, .alerte-confirm|cancel|deny.
export async function readAlert(page, button = "confirm") {
  const popup = page.locator(".alerte").last();
  await popup.waitFor();
  const text = (await popup.innerText()).replace(/\s+/g, " ").trim();
  await popup.locator(`.alerte-${button}`).click();
  await popup.waitFor({ state: "detached" });
  return text;
}

// Choisit une option dans un champ de choix (components/ui/Choix.jsx : boutons radio, plus de liste déroulante).
// cible : le bloc du champ (ex. dialog.locator('[data-champ="type"]')) ou son groupe de radios ; un <select> restant
// (filtres des pages, fenêtres écrites à la main) passe par selectOption.
// option : valeur (texte), { label } (libellé exact) ou { index } (n-ième choix réel, compté à partir de 1 comme sous
// l'invite d'un <select>)
export async function choisir(cible, option) {
  await cible.first().waitFor();
  const balise = await cible.first().evaluate((el) => el.tagName);
  if (balise === "SELECT") return cible.selectOption(option);
  let radio;
  if (typeof option === "string") radio = cible.locator(`input[type="radio"][value="${option}"]`);
  else if (option.label !== undefined) radio = cible.getByRole("radio", { name: option.label, exact: true });
  else radio = cible.locator('input[type="radio"]:not([value=""]):not(:disabled)').nth(option.index - 1);
  await radio.locator("xpath=ancestor::label[1]").click();
  await radio.waitFor({ state: "attached" });
  if (!(await radio.isChecked())) throw new Error(`choisir : « ${JSON.stringify(option)} » n'a pas été coché`);
}

// Fenêtre d'un bâtiment (BatimentFenetre) : type choisi dans le catalogue, puis ses réglages
export const choisirType = (fenetre, type) => fenetre.getByRole("group", { name: "Type de bâtiment" }).locator(`button[data-type="${type}"]`).click();

// Valeur choisie d'un champ de choix ("" si aucune)
export async function valeurChoisie(cible) {
  const coche = cible.locator('input[type="radio"]:checked');
  return (await coche.count()) ? coche.first().inputValue() : "";
}

// Renseigne le titre de la modale ouverte (seul champ obligatoire à remplir), l'envoie et renvoie l'alerte obtenue
// Ouvre un onglet d'une fiche (civilisation, commerce, guerre…)
export const ouvrirOnglet = (page, nom) => page.locator("main.container").getByRole("tab", { name: nom, exact: true }).click();

export async function submitOpenModal(page, title) {
  const dialog = page.locator("dialog[open]");
  await dialog.waitFor();
  await dialog.locator('input[type="text"]').first().fill(title);
  await dialog.locator('button[type="submit"]').click();
  return readAlert(page);
}

// Score RP : déclare des bâtiments dans une ville. Habitants = UC (immeuble 3, maison 1) ; soldats = UM (caserne 1,
// forteresse 3), au plus 75 % des UC ; un hôtel de ville permet d'en faire la capitale.
export async function batir(token, villeId, { immeubles = 0, maisons = 0, casernes = 0, forteresses = 0, hotelDeVille = false } = {}) {
  const declarer = (type, nom, champs = {}) => apiPost("/score-rp/batiments", token, { ville_id: villeId, type, nom, ...champs });
  for (let i = 1; i <= immeubles; i += 1) await declarer("immeuble", `Immeuble ${i}`);
  for (let i = 1; i <= maisons; i += 1) await declarer("maison", `Maison ${i}`);
  for (let i = 1; i <= casernes; i += 1) await declarer("caserne", `Caserne ${i}`);
  for (let i = 1; i <= forteresses; i += 1) await declarer("forteresse", `Forteresse ${i}`);
  if (hotelDeVille) await declarer("hotel_de_ville", "Hôtel de ville");
}

// Ville créée (POST /civilisations/villes/create), ses bâtiments déclarés ; capitale : le statut est refusé à la création
// sans hôtel de ville, il est donc donné ensuite. Renvoie la ville à jour (population = ses UC).
export async function creerVille(token, ville, batiments = {}) {
  const capitale = Boolean(ville.is_capital);
  const creee = await apiPost("/civilisations/villes/create", token, { ...ville, is_capital: false });
  await batir(token, creee.id, { ...batiments, hotelDeVille: capitale || batiments.hotelDeVille });
  if (capitale) {
    const response = await fetch(`${API_URL}/civilisations/villes/update/${creee.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ ...creee, is_capital: true }),
    });
    if (!response.ok) throw new Error(`PUT /civilisations/villes/update : ${response.status}`);
  }
  return (await apiGet(`/civilisations/villes/id/${creee.id}`)).ville;
}
