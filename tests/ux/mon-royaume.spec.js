import { test, expect } from "@playwright/test";
import { API_URL, apiGet, apiPost, blockExternalRequests, createSession, makeModerateur, signIn, uniqueSuffix } from "./helpers.js";

// « Mon royaume » : accueil du joueur connecté, aussi à l'adresse /mon-royaume (pages/royaume/MonRoyaumePage.jsx)
test.describe.configure({ mode: "serial" });

const suffixe = uniqueSuffix();
const main = (page) => page.locator("main.container");
let roi;
let candidat;
let nord;
let sud;

const fonder = async (session, title) => {
  await apiPost("/civilisations/create", session.token, { title, description: null, date_founded: "1970-01-01", is_public: true });
  const liste = await (await fetch(`${API_URL}/civilisations/list`)).json();
  return liste.find(({ civilisation }) => civilisation.title === title).civilisation.id;
};

test.beforeAll(async () => {
  roi = await createSession("roi");
  candidat = await createSession("candidat");
  nord = await fonder(roi, `Couronne ${suffixe}`);
  sud = await fonder(roi, `Vallée ${suffixe}`);
  await apiPost(`/civilisations/demandes/${nord}`, candidat.token, { message: "Je sais forger" });
});

test.beforeEach(async ({ page }) => {
  await blockExternalRequests(page);
});

test("sans session, « / » reste l'accueil du site et /mon-royaume propose de se connecter", async ({ page }) => {
  await page.goto("/");
  await expect(main(page).getByRole("heading", { name: "Ouvrez le Grimoire de Tetrago" })).toBeVisible();
  await page.goto("/accueil");
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/mon-royaume");
  await expect(page).toHaveTitle("Mon royaume - Tetrago");
  await expect(main(page).getByRole("link", { name: "Se connecter" })).toHaveAttribute("href", "/login");
});

test("connecté, « / » ouvre son royaume : demandes, raccourcis et choix de la civilisation", async ({ page, context }) => {
  await signIn(context, roi);
  await page.goto("/");
  await expect(main(page).getByRole("heading", { level: 1, name: `Couronne ${suffixe}` })).toBeVisible();
  await expect(main(page).getByText("Mon royaume · Fondateur")).toBeVisible();
  await expect(main(page).getByRole("navigation", { name: "Raccourcis de la civilisation" }).getByRole("link", { name: "Économie" }))
    .toHaveAttribute("href", `/civilisation/${nord}#economie`);
  await expect(main(page).getByText("Aucune ville pour l'instant.")).toBeVisible();
  // Tuile de la date RP, en tête de page
  expect((await page.locator("#temps-rp").boundingBox()).y).toBeLessThan((await main(page).getByRole("heading", { level: 1 }).boundingBox()).y);
  await expect(page.locator("#temps-rp")).toContainText(/Nous sommes le .* de l'an \d+/);

  // La demande d'adhésion s'accepte sur place
  const demande = page.locator("#demandes-adhesion li", { hasText: "Je sais forger" });
  await demande.getByRole("button", { name: "Accepter" }).click();
  await expect(demande).toHaveCount(0);

  // L'autre civilisation, retenue au rechargement et sur l'adresse directe
  await main(page).getByRole("group", { name: "Mes civilisations" }).getByRole("button", { name: `Vallée ${suffixe}` }).click();
  await expect(main(page).getByRole("heading", { level: 1, name: `Vallée ${suffixe}` })).toBeVisible();
  await page.goto("/mon-royaume");
  await expect(main(page).getByRole("heading", { level: 1, name: `Vallée ${suffixe}` })).toBeVisible();
  await expect(main(page).getByRole("link", { name: "Villes", exact: true })).toHaveAttribute("href", `/civilisation/${sud}#villes`);
});

test("sa civilisation s'ouvre en un clic : barre du haut, menu et liste des civilisations", async ({ page, context }) => {
  await signIn(context, roi);
  await page.goto("/codex");
  const barre = page.locator(".navbar");
  await barre.getByRole("link", { name: `Ma civilisation : Couronne ${suffixe}` }).click();
  await expect(page).toHaveURL(new RegExp(`/civilisation/${nord}$`));
  await expect(barre.getByRole("link", { name: /^Ma civilisation/ })).toHaveAttribute("aria-current", "page");

  // Les deux civilisations dans le menu et en tête de la liste
  await page.goto("/civilisations");
  await expect(page.locator("#mes-civilisations").getByRole("link")).toHaveCount(2);
  await barre.getByRole("button", { name: "Menu" }).click();
  await page.locator("#panneau-menu").getByRole("link", { name: `Vallée ${suffixe}` }).click();
  await expect(page).toHaveURL(new RegExp(`/civilisation/${sud}$`));

  // Celle choisie sur « Mon royaume » devient celle de la barre
  await page.goto("/mon-royaume");
  await main(page).getByRole("group", { name: "Mes civilisations" }).getByRole("button", { name: `Vallée ${suffixe}` }).click();
  await expect(barre.getByRole("link", { name: `Ma civilisation : Vallée ${suffixe}` })).toHaveAttribute("href", `/civilisation/${sud}`);
  await expect(main(page).getByRole("link", { name: "Ouvrir la fiche" })).toHaveAttribute("href", `/civilisation/${sud}`);

  // API en panne : le lien gardé par le navigateur reste
  await page.route("**/civilisations/list*", (route) => route.abort());
  await page.goto("/codex");
  await expect(barre.getByRole("link", { name: `Ma civilisation : Vallée ${suffixe}` })).toBeVisible();
});

test("sans civilisation, le bouton de la barre mène à « Mon royaume »", async ({ page, context }) => {
  await signIn(context, await createSession("errant"));
  await page.goto("/codex");
  await page.locator(".navbar").getByRole("link", { name: "Mon royaume" }).click();
  await expect(main(page).getByRole("link", { name: "Fonder ou rejoindre une civilisation" })).toBeVisible();
});

test("pendant le chargement des villes, des tuiles vides tiennent leur place", async ({ page, context }) => {
  await signIn(context, roi);
  let repondre;
  const attente = new Promise((resolve) => { repondre = resolve; });
  await page.route("**/score-rp/civilisation/*", async (route) => { await attente; await route.continue(); });
  await page.goto("/mon-royaume");
  const chargement = main(page).getByRole("status").filter({ hasText: "Chargement des villes" });
  await expect(chargement).toBeVisible();
  await expect(main(page).locator(".loading-spinner")).toHaveCount(0);
  repondre();
  await expect(main(page).getByText("Aucune ville pour l'instant.")).toBeVisible();
  await expect(chargement).toHaveCount(0);
});

test("le menu mène au royaume et à l'accueil du site", async ({ page, context }) => {
  await signIn(context, roi);
  await page.goto("/codex");
  const ouvrirMenu = () => page.locator(".navbar").getByRole("button", { name: "Menu" }).click();
  await ouvrirMenu();
  await page.locator("#panneau-menu").getByRole("link", { name: "Accueil", exact: true }).click();
  await expect(page).toHaveURL(/\/accueil$/);
  await expect(main(page).getByRole("heading", { name: "Ouvrez le Grimoire de Tetrago" })).toBeVisible();
  await ouvrirMenu();
  await page.locator("#panneau-menu").getByRole("link", { name: "Mon royaume" }).click();
  await expect(page).toHaveURL(/\/mon-royaume$/);
});

test("une guerre en cours et une production en manque apparaissent", async ({ page, context }) => {
  const put = async (chemin, session, corps) => {
    const reponse = await fetch(`${API_URL}${chemin}`, { method: "PUT", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` }, body: JSON.stringify(corps) });
    expect(reponse.status, chemin).toBe(200);
  };
  const [dimension] = await apiGet("/cartographie/dimensions/read");
  await apiPost("/civilisations/villes/create", roi.token, { title: `Hautemer ${suffixe}`, civilisation_id: nord, dimension_id: dimension?.id ?? 1, x: 0, z: 0, is_public: true });
  const ville = (await apiGet(`/civilisations/read/${nord}`)).villes[0].id;
  const declarer = async (type) => (await apiPost("/score-rp/batiments", roi.token, { ville_id: ville, type, nom: "" })).batiments.find((b) => b.type === type).id;
  const champ = await declarer("champ");
  const boulangerie = await declarer("boulangerie");
  await put(`/score-rp/batiments/${boulangerie}/production`, roi, { productions: { pain: 1 } });
  await put(`/score-rp/batiments/${champ}/production`, roi, { item: "carotte" });

  const moderateur = await createSession("arbitre");
  makeModerateur(moderateur.account.username);
  const ennemi = await fonder(candidat, `Marche ${suffixe}`);
  const { guerre } = await apiPost("/guerres/declarer", roi.token, { title: `Guerre du col ${suffixe}`, attaquant_id: nord, defenseur_id: ennemi, casus_belli: "Un col disputé" });
  await put(`/guerres/${guerre.id}/valider`, moderateur, { note: "Validée" });

  await signIn(context, roi);
  await page.goto("/mon-royaume");
  await main(page).getByRole("group", { name: "Mes civilisations" }).getByRole("button", { name: `Couronne ${suffixe}` }).click();
  await expect(main(page).getByRole("link", { name: new RegExp(`Hautemer ${suffixe}`) })).toHaveAttribute("href", `/civilisation/${nord}/ville/${ville}`);
  await expect(page.locator("#a-traiter")).toContainText("Une production ou réception n'est pas servie normalement");
  await expect(page.locator("#a-traiter")).toContainText("Boulangerie (Pain)");
  const ligne = main(page).getByRole("link", { name: new RegExp(`Guerre du col ${suffixe}`) });
  await expect(ligne).toHaveAttribute("href", `/guerre/${guerre.id}#troupes`);
  await expect(ligne).toContainText("Aucune troupe levée · 0 soldat encore disponible");
});

test("un membre voit le royaume sans les décisions de ses dirigeants", async ({ page, context }) => {
  await signIn(context, candidat);
  await page.goto("/");
  // La civilisation qu'il a fondée passe avant celle dont il est simple membre
  await expect(main(page).getByText("Mon royaume · Fondateur")).toBeVisible();
  await main(page).getByRole("group", { name: "Mes civilisations" }).getByRole("button", { name: `Couronne ${suffixe}` }).click();
  await expect(main(page).getByText("Mon royaume · Membre")).toBeVisible();
  await expect(page.locator("#demandes-adhesion")).toHaveCount(0);
  // Il lui manque un personnage : le parcours le dit
  await expect(page.locator("#parcours")).toContainText("Créez votre personnage");
});

test("la page tient sur un téléphone", async ({ page, context }) => {
  await signIn(context, roi);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(main(page).getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
