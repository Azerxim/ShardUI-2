import { test, expect } from "@playwright/test";
import { apiGet, apiPost, blockExternalRequests, createSession, makeAdmin, signIn, uniqueSuffix, choisir, choisirType } from "./helpers.js";

// Fenêtres du site (components/ui/Fenetre.jsx, refonte des modales, étape 1) : une erreur de l'API s'affiche dans la
// fenêtre, qui reste ouverte avec ce qui a été saisi ; la croix, « Annuler » et le bouton de validation restent
// visibles même sur un petit écran, où la fenêtre monte depuis le bas.
test.describe.configure({ mode: "serial" });

let fondateur;
let civilisationId;
let ville;

const section = (page) => page.locator("main.container #batiments");

test.beforeAll(async () => {
  fondateur = await createSession("fenetre");
  const [dimension] = await apiGet("/cartographie/dimensions/read");
  civilisationId = (await apiPost("/civilisations/create", fondateur.token, { title: `Fenêtre ${uniqueSuffix()}`, is_public: true })).civilisation.id;
  ville = await apiPost("/civilisations/villes/create", fondateur.token, {
    title: `Vitrail ${uniqueSuffix()}`, civilisation_id: civilisationId, dimension_id: dimension?.id ?? 1, x: 0, z: 0, is_capital: false, is_public: true,
  });
  await apiPost("/score-rp/batiments", fondateur.token, { ville_id: ville.id, type: "bibliotheque", nom: "École du Val" });
});

test("une erreur reste dans la fenêtre, avec ce qui a été saisi", async ({ page, context }) => {
  await blockExternalRequests(page);
  await signIn(context, fondateur);
  await page.goto(`/civilisation/${civilisationId}/ville/${ville.id}#batiments`);
  await section(page).getByRole("button", { name: "Déclarer" }).first().click();
  const fenetre = page.locator("dialog[open]");
  // Une bibliothèque par ville : la seconde ne se choisit pas
  await expect(fenetre.locator('button[data-type="bibliotheque"]')).toBeDisabled();
  await expect(fenetre.locator('button[data-type="bibliotheque"]')).toContainText("Déjà bâti");
  // Bâtie entre-temps par quelqu'un d'autre : l'API refuse, la fenêtre reste ouverte et le dit
  await choisirType(fenetre, "hopital");
  await fenetre.getByLabel("Nom du bâtiment").fill("Second hospice");
  await expect(fenetre.locator('[data-effet-item="soins"]')).toBeVisible();
  await apiPost("/score-rp/batiments", fondateur.token, { ville_id: ville.id, type: "hopital", nom: "Hospice" });
  await fenetre.getByRole("button", { name: "Déclarer" }).click();
  await expect(fenetre.getByRole("alert")).toContainText("un seul par ville");
  await expect(fenetre.getByLabel("Nom du bâtiment")).toHaveValue("Second hospice");
  await expect(page.locator(".alerte:visible")).toHaveCount(0);

  // Fermée puis rouverte : elle repart vierge, sans l'erreur
  await fenetre.getByRole("button", { name: "Annuler" }).click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await section(page).getByRole("button", { name: "Déclarer" }).first().click();
  await expect(page.locator("dialog[open]").getByRole("alert")).toHaveCount(0);
});

test("sur un petit écran, les boutons restent visibles", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 520 });
  await blockExternalRequests(page);
  await signIn(context, fondateur);
  await page.goto(`/civilisation/${civilisationId}/ville/${ville.id}#batiments`);
  await section(page).getByRole("button", { name: "Déclarer" }).first().click();
  const fenetre = page.locator("dialog[open]");
  await choisirType(fenetre, "paturage");   // le formulaire le plus long
  for (const bouton of ["Fermer", "Annuler", "Déclarer"]) {
    await expect(fenetre.getByRole("button", { name: bouton, exact: true })).toBeInViewport({ ratio: 1 });
  }
  // La fenêtre monte depuis le bas : son bord inférieur touche celui de l'écran
  const boite = await fenetre.locator(".modal-box").boundingBox();
  expect(Math.round(boite.y + boite.height)).toBeGreaterThanOrEqual(519);
});

test("le type de bâtiment se choisit dans un catalogue, sans liste déroulante", async ({ page, context }) => {
  await blockExternalRequests(page);
  await signIn(context, fondateur);
  await page.goto(`/civilisation/${civilisationId}/ville/${ville.id}#batiments`);
  await section(page).getByRole("button", { name: "Déclarer" }).first().click();
  const fenetre = page.locator("dialog[open]");
  const types = fenetre.getByRole("group", { name: "Type de bâtiment" });
  await expect(fenetre.locator("select")).toHaveCount(0);

  // Une catégorie ne montre que ses tuiles ; la recherche traverse toutes les catégories
  await fenetre.getByRole("group", { name: "Catégories" }).getByRole("button", { name: "Militaires" }).click();
  await expect(types.locator('[data-type="forteresse"]')).toBeVisible();
  await expect(types.locator('[data-type="maison"]')).toHaveCount(0);
  const recherche = fenetre.getByLabel("Chercher un bâtiment ou un item");
  await recherche.fill("immeu");
  await expect(types.locator("[data-type]")).toHaveCount(1);
  await expect(types.locator('[data-type="immeuble"]')).toContainText("3 UC");
  // Un item trouve les bâtiments qui le produisent
  await recherche.fill("pain");
  await expect(types.locator('[data-type="boulangerie"]')).toBeVisible();

  // Au clavier : un type se choisit, et l'on peut en changer
  await types.locator('[data-type="boulangerie"]').focus();
  await page.keyboard.press("Enter");
  await expect(fenetre.getByRole("heading", { name: "Déclarer : boulangerie" })).toBeVisible();
  await fenetre.getByRole("button", { name: "Autre type" }).click();
  await expect(types).toBeVisible();
});

test("la confirmation s'ouvre par-dessus la fenêtre, qui reste ouverte si l'on renonce", async ({ page, context }) => {
  // Un administrateur du site peut transférer à n'importe quel utilisateur (le fondateur, à un membre)
  const admin = await createSession("transfert");
  makeAdmin(admin.account.username);
  const heritier = await createSession("heritier");
  const nomHeritier = heritier.account.full_name || heritier.account.username;
  await blockExternalRequests(page);
  await signIn(context, admin);
  await page.goto(`/civilisation/${civilisationId}`);
  await page.locator("#civilisation-transfer-founder-modal").waitFor({ state: "attached" });
  await page.evaluate(() => document.getElementById("civilisation-transfer-founder-modal").showModal());
  const fenetre = page.locator("#civilisation-transfer-founder-modal");
  await fenetre.getByLabel("Rechercher un choix").fill(nomHeritier);
  await choisir(fenetre.locator('[data-champ="nouveau_fondateur"]'), { label: nomHeritier });
  await fenetre.getByRole("button", { name: "Transférer", exact: true }).click();

  // La confirmation passe au-dessus ; « Annuler » ramène à la fenêtre, choix gardé
  const confirmation = page.locator("dialog[open]", { hasText: "Transférer la civilisation ?" });
  await expect(confirmation).toContainText(`${nomHeritier} deviendra fondateur de la civilisation`);
  await confirmation.getByRole("button", { name: "Annuler" }).click();
  await expect(confirmation).toHaveCount(0);
  await expect(fenetre).toBeVisible();
  await expect(fenetre.getByRole("radio", { name: nomHeritier, exact: true })).toBeChecked();

  // Confirmé : le transfert se fait et la fenêtre se ferme
  await fenetre.getByRole("button", { name: "Transférer", exact: true }).click();
  await page.locator("dialog[open]", { hasText: "Transférer la civilisation ?" }).getByRole("button", { name: "Transférer" }).click();
  await expect(page.locator(".alerte:visible")).toContainText(`${nomHeritier} est maintenant fondateur`);
  await expect(fenetre).not.toBeVisible();
});
