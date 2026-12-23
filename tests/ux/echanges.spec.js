import { test, expect } from "@playwright/test";
import { apiGet, apiPost, blockExternalRequests, choisir, createSession, signIn, uniqueSuffix, ouvrirOnglet } from "./helpers.js";

// Petites annonces entre civilisations, contrats entre joueurs, registre des ventes d'un commerce et conseils d'une ville
// (Shard-API annonces_commerce.py, crud_contrats.py, crud_ventes.py, score_rp/conseils.py).
test.describe.configure({ mode: "serial" });

let vendeur;
let acheteur;
let comptoir;
let havre;
let val;
let nuit;
let commerce;
const suffixe = uniqueSuffix();

test.beforeAll(async () => {
  vendeur = await createSession("vendeur");
  acheteur = await createSession("acheteur");
  const dimension_id = (await apiGet("/cartographie/dimensions/read"))[0]?.id ?? 1;
  comptoir = (await apiPost("/civilisations/create", vendeur.token, { title: `Comptoir ${suffixe}`, is_public: true })).civilisation;
  havre = (await apiPost("/civilisations/create", acheteur.token, { title: `Havre ${suffixe}`, is_public: true })).civilisation;
  const ville = (session, title, civilisation_id, x) => apiPost("/civilisations/villes/create", session.token, { title: `${title} ${suffixe}`, civilisation_id, dimension_id, x, z: 0, is_capital: false, is_public: true });
  val = await ville(vendeur, "Val", comptoir.id, 0);
  nuit = await ville(acheteur, "Nuit", havre.id, 300);
  await apiPost("/score-rp/batiments", vendeur.token, { ville_id: val.id, type: "mine", nom: "Mine du Val" });
  commerce = (await apiPost("/commerces/create", vendeur.token, { title: `Étal ${suffixe}`, is_public: true })).commerce;
});

test.beforeEach(async ({ page }) => {
  await blockExternalRequests(page);
});

const annonce = (page) => page.locator("article[id^=annonce-]", { hasText: `Havre ${suffixe}` });

test("une civilisation publie une annonce", async ({ page, context }) => {
  await signIn(context, acheteur);
  await page.goto("/petites-annonces");
  await page.getByRole("button", { name: "Publier une annonce" }).click();
  const fenetre = page.locator("dialog[open]");
  await choisir(fenetre.getByRole("radiogroup", { name: "Item" }), "fer");
  await fenetre.getByLabel("Nombre").fill("4");
  await fenetre.getByLabel("Message (facultatif)").fill("Pour armer nos gardes");
  await fenetre.getByRole("button", { name: "Publier", exact: true }).click();
  await expect(annonce(page)).toContainText("4 × Fer");
  await expect(annonce(page).getByRole("button", { name: "Je suis intéressé" })).toHaveCount(0);
});

test("une autre y répond ; sans liaison commerciale, la cession est expliquée", async ({ page, context }) => {
  await signIn(context, vendeur);
  await page.goto("/petites-annonces");
  await annonce(page).getByRole("button", { name: "Je suis intéressé" }).click();
  await expect(page.locator(".alerte").last()).toContainText("liaison commerciale");
  await expect(annonce(page)).toContainText("est intéressée");
  await annonce(page).getByRole("link", { name: "Préparer la cession" }).click();
  await expect(page.locator("#commerce")).toContainText("Il manque une liaison commerciale");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
});

test("une fois reliées, la cession s'ouvre remplie et conclut l'annonce", async ({ page, context }) => {
  const score = await apiPost("/score-rp/connexions", vendeur.token, { ville_id: val.id, autre_ville_id: nuit.id, type: "route", longueur: 300, caravanier: true });
  await apiPost(`/score-rp/connexions/${score.connexions.find((c) => c.entre_civilisations).id}/accepter?depuis=${nuit.id}`, acheteur.token, {});
  await signIn(context, vendeur);
  await page.goto("/petites-annonces");
  await annonce(page).getByRole("link", { name: "Préparer la cession" }).click();
  const fenetre = page.locator("dialog[open]");
  await expect(fenetre.getByLabel("Nombre")).toHaveValue("4");
  await expect(fenetre.getByRole("radio", { name: "Fer" })).toBeChecked();
  await expect(fenetre.getByRole("radio", { name: havre.title })).toBeChecked();
  await fenetre.getByRole("button", { name: "Céder", exact: true }).click();
  await expect(page.locator("#commerce li[data-cession]")).toContainText("4 × Fer");
  await expect(page).toHaveURL(new RegExp(`/civilisation/${comptoir.id}#commerce$`));
  await page.goto("/petites-annonces");
  await expect(page.getByRole("heading", { name: "Petites annonces" })).toBeVisible();
  await expect(annonce(page)).toHaveCount(0);
});

test("un contrat se propose, s'accepte, se termine et se confirme", async ({ browser }) => {
  const [auteur, preneur] = await Promise.all([vendeur, acheteur].map(async (session) => {
    const contexte = await browser.newContext();
    await signIn(contexte, session);
    const page = await contexte.newPage();
    await blockExternalRequests(page);
    return page;
  }));
  const carte = (page) => page.locator("article[id^=contrat-]", { hasText: `Convoi ${suffixe}` });
  await auteur.goto("/contrats");
  await auteur.getByRole("button", { name: "Proposer un contrat" }).click();
  const fenetre = auteur.locator("dialog[open]");
  await fenetre.getByLabel("Titre").fill(`Convoi ${suffixe}`);
  await fenetre.getByLabel("Ce qui est demandé").fill("Du Val jusqu'à Nuit");
  await fenetre.getByLabel("Récompense : tetras", { exact: true }).fill("3");
  await fenetre.getByLabel("Récompense : petits tetras").fill("4");
  await fenetre.getByRole("button", { name: "Proposer", exact: true }).click();
  await expect(carte(auteur)).toContainText("3 tetras et 4 petits tetras");
  await expect(carte(auteur).getByRole("button", { name: "Accepter" })).toHaveCount(0);

  await preneur.goto("/contrats");
  await carte(preneur).getByRole("button", { name: "Accepter" }).click();
  await preneur.locator("dialog[open]").getByRole("button", { name: "Accepter" }).click();
  await expect(carte(preneur)).toContainText("En cours");
  await carte(preneur).getByRole("button", { name: "C'est fait" }).click();
  await preneur.locator(".alerte-confirm").click();
  await expect(carte(preneur)).toContainText("À confirmer");

  const id = (await carte(preneur).getAttribute("id"));
  await auteur.goto(`/contrats#${id}`);
  await auteur.reload();
  await carte(auteur).getByRole("button", { name: "Confirmer et clore" }).click();
  await auteur.locator(".alerte-confirm").click();
  await expect(carte(auteur)).toContainText("Rempli");
  await Promise.all([auteur.context().close(), preneur.context().close()]);
});

test("le registre des ventes ne se montre qu'aux dirigeants du commerce", async ({ page, context }) => {
  await page.goto(`/commerce/${commerce.id}`);
  await ouvrirOnglet(page, "Économie");
  await expect(page.getByRole("tabpanel")).toContainText("n'exploite encore aucune source");
  await expect(page.locator("#ventes")).toHaveCount(0);
  await signIn(context, vendeur);
  await page.reload();
  const ventes = page.locator("#ventes");
  await ventes.getByRole("button", { name: "Noter une vente" }).first().click();
  const fenetre = page.locator("dialog[open]");
  await fenetre.getByLabel("Article vendu").fill("Pioche");
  await fenetre.getByLabel("Prix total : tetras", { exact: true }).fill("2");
  await fenetre.getByRole("button", { name: "Noter", exact: true }).click();
  await expect(ventes.getByRole("list", { name: "Ventes" })).toContainText("1 × Pioche");
  await expect(ventes.locator("tfoot")).toContainText("2 tetras");
});

test("les conseils de la ville ouvrent la bonne fenêtre", async ({ page, context }) => {
  await signIn(context, vendeur);
  await page.goto(`/civilisation/${comptoir.id}/ville/${val.id}#batiments`);
  const conseil = page.locator('#conseils [data-conseil="logement"]');
  await expect(conseil).toContainText("il manque un logement");
  await conseil.getByRole("button", { name: "Déclarer" }).click();
  const fenetre = page.locator("dialog[open]");
  await expect(fenetre.getByRole("heading", { name: "Déclarer : maison" })).toBeVisible();
  await fenetre.getByRole("button", { name: "Déclarer", exact: true }).click();
  await expect(conseil).toHaveCount(0);
});

test("les conseils ne se montrent pas aux visiteurs", async ({ page }) => {
  await page.goto(`/civilisation/${comptoir.id}/ville/${val.id}#batiments`);
  await expect(page.locator("#batiments li[data-batiment]").first()).toBeVisible();
  await expect(page.locator("#conseils")).toHaveCount(0);
});

test("la fiche d'une civilisation mène aux annonces, aux contrats et à la création d'un commerce", async ({ page, context }) => {
  // Visiteur : les annonces de cette civilisation, sans pouvoir publier
  await page.goto(`/civilisation/${comptoir.id}#echanges`);
  const echanges = page.locator("#echanges");
  await expect(echanges.getByRole("link", { name: "Petites annonces" })).toHaveAttribute("href", `/petites-annonces?civilisation=${comptoir.id}`);

  await signIn(context, vendeur);
  await page.reload();
  await echanges.getByRole("link", { name: "Publier une annonce" }).click();
  const fenetre = page.locator("dialog[open]");
  await expect(fenetre).toContainText("Publier une annonce");
  await choisir(fenetre.getByRole("radiogroup", { name: "Item" }), "bois");
  await fenetre.getByRole("button", { name: "Publier", exact: true }).click();
  await expect(page.locator("article[id^=annonce-]", { hasText: `Comptoir ${suffixe}` })).toContainText("1 × Bois");

  await page.goto(`/civilisation/${comptoir.id}#echanges`);
  await echanges.getByRole("button", { name: "Proposer un contrat" }).click();
  await expect(fenetre).toContainText("Ce qui est demandé");
  await expect(page).toHaveURL(/\/contrats$/);

  // Deux villes : on choisit où placer le siège
  const autre = await apiPost("/civilisations/villes/create", vendeur.token, { title: `Mont ${suffixe}`, civilisation_id: comptoir.id, dimension_id: val.dimension_id, x: 40, z: 60, is_capital: false, is_public: true });
  await page.goto(`/civilisation/${comptoir.id}#echanges`);
  await echanges.getByRole("button", { name: "Créer un commerce" }).click();
  await choisir(fenetre.getByRole("radiogroup", { name: "Ville" }), String(autre.id));
  await fenetre.getByRole("button", { name: "Continuer" }).click();
  await fenetre.getByPlaceholder("Nom du commerce").fill(`Halle ${suffixe}`);
  await fenetre.getByRole("button", { name: "Ajouter", exact: true }).click();
  await expect(page.getByRole("heading", { name: `Halle ${suffixe}`, level: 1 })).toBeVisible();
  await expect(page.locator("[id^=magasin-]")).toContainText("X 40 · Z 60");
});

test("sur téléphone, les nouvelles pages ne débordent pas", async ({ page, context }) => {
  await signIn(context, vendeur);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const chemin of ["/petites-annonces", "/contrats", "/notifications", `/commerce/${commerce.id}`]) {
    await page.goto(chemin);
    await page.waitForLoadState("networkidle");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), chemin).toBeLessThanOrEqual(0);
  }
});
