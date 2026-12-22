import { test, expect } from "@playwright/test";
import { apiGet, apiPost, blockExternalRequests, createSession, readAlert, signIn, uniqueSuffix } from "./helpers.js";

// Modifier une fiche depuis sa modale enregistre chaque champ et met la page à jour : gouvernement d'une civilisation
// (titre, devise), date de fondation d'une ville. Le titre du gouvernement était ignoré par l'API, et sa modale visait le
// gouvernement portant le numéro de la civilisation au lieu du sien.
test.describe.configure({ mode: "serial" });

let session;
let civilisation;
let gouvernementId;
let autreGouvernement;
let ville;

test.beforeAll(async () => {
  session = await createSession("fiches");
  // Un gouvernement en plus avant la civilisation testée : son numéro de gouvernement ne peut plus suivre celui de la civilisation
  const leurre = await apiPost("/civilisations/create", session.token, { title: `Leurre ${uniqueSuffix()}`, is_public: true });
  autreGouvernement = await apiPost("/civilisations/gouvernement/create", session.token, {
    civilisation_id: leurre.civilisation.id, title: "Gouvernement en trop", type: "Conseil",
  });
  const created = await apiPost("/civilisations/create", session.token, { title: `Marche ${uniqueSuffix()}`, is_public: true });
  civilisation = created.civilisation;
  gouvernementId = (await apiGet(`/civilisations/read/${civilisation.id}`)).gouvernement.id;
  const [dimension] = await apiGet("/cartographie/dimensions/read");
  ville = await apiPost("/civilisations/villes/create", session.token, {
    title: `Hameau ${uniqueSuffix()}`, civilisation_id: civilisation.id, dimension_id: dimension?.id ?? 1, x: 10, z: 20, is_public: true,
  });
});

test.beforeEach(async ({ page, context }) => {
  await blockExternalRequests(page);
  await signIn(context, session);
});

const main = (page) => page.locator("main.container");

test("le fondateur renomme le gouvernement de sa civilisation et change sa devise", async ({ page }) => {
  expect(gouvernementId).not.toBe(civilisation.id);
  await page.goto(`/civilisation/${civilisation.id}#politique`);
  const titreAvant = `Gouvernement de ${civilisation.title}`;
  await expect(main(page).getByRole("heading", { name: titreAvant })).toBeVisible();

  const section = main(page).locator(".titre-section", { has: page.getByRole("heading", { name: titreAvant }) });
  await section.getByRole("button", { name: "Modifier", exact: true }).click();
  const dialog = page.locator("dialog#Modal_Edit_Gouvernement");
  await expect(dialog).toHaveAttribute("open", "");
  const titre = dialog.locator('input[name="title"]');
  await expect(titre).toHaveValue(titreAvant); // le sien, pas celui du gouvernement portant le numéro de la civilisation
  await titre.fill("Conseil des Marches");
  await dialog.locator('input[name="devise"]').fill("Toujours plus loin");
  await dialog.locator('button[type="submit"]').click();
  expect(await readAlert(page)).toMatch(/succès/i);

  await expect(main(page).getByRole("heading", { name: "Conseil des Marches" })).toBeVisible();
  await expect(main(page).getByText("Devise : « Toujours plus loin »")).toBeVisible();

  // Enregistré en base, sans toucher à l'autre gouvernement
  const { gouvernement } = await apiGet(`/civilisations/gouvernement/read/${gouvernementId}`);
  expect(gouvernement).toMatchObject({ title: "Conseil des Marches", devise: "Toujours plus loin", civilisation_id: civilisation.id });
  const autre = await apiGet(`/civilisations/gouvernement/read/${autreGouvernement.id}`);
  expect(autre.gouvernement.title).toBe("Gouvernement en trop");
});

test("la date de fondation d'une ville s'enregistre et s'affiche sur sa fiche et dans la liste des villes", async ({ page }) => {
  await page.goto(`/civilisation/${civilisation.id}/ville/${ville.id}`);
  await main(page).getByRole("button", { name: "Modifier", exact: true }).click();
  const dialog = page.locator("dialog[open]");
  await expect(dialog.locator('input[name="title"]')).toHaveValue(ville.title);
  // Champ vide : rien n'est rempli d'office, mais le calendrier s'ouvre sur la date du jour dans le RP (borne max)
  const date = dialog.locator('input[name="founded_date"]');
  await expect(date).toHaveValue("");
  await expect(date).toHaveAttribute("max", /^\d{4}-\d{2}-\d{2}$/);
  await expect(dialog.getByText(/Aujourd'hui dans le RP : .+ de l'an \d+/)).toBeVisible();
  await date.fill("0042-03-15");
  // Une date saisie, même plus lointaine que la date du jour RP, reste valable
  await expect(date).not.toHaveAttribute("max");
  await expect(dialog.getByText(/Aujourd'hui dans le RP/)).toHaveCount(0);
  await expect(dialog.getByText("Dans le RP : 15 mars de l'an 42")).toBeVisible();
  await dialog.locator('button[type="submit"]').click();
  expect(await readAlert(page)).toMatch(/succès/i);
  // Dans les informations de l'en-tête, en date RP
  await expect(main(page).getByText("Fondée le 15 mars de l'an 42")).toBeVisible();

  // Rouverte, la fenêtre de modification reprend la date et l'affiche en date RP
  await main(page).getByRole("button", { name: "Modifier", exact: true }).click();
  const rouverte = page.locator("dialog[open]");
  await expect(rouverte.locator('input[name="founded_date"]')).toHaveValue("0042-03-15");
  await expect(rouverte.getByText("Dans le RP : 15 mars de l'an 42")).toBeVisible();
  await rouverte.getByRole("button", { name: /fermer|annuler/i }).first().click();

  await page.goto(`/civilisation/${civilisation.id}#villes`);
  const ligne = main(page).locator(`a[href="/civilisation/${civilisation.id}/ville/${ville.id}"]`);
  await expect(ligne.getByText("Fondée le 15 mars de l'an 42")).toBeVisible();
});

// Une ville a une introduction (texte brut, saisie dans sa fenêtre « Modifier », affichée sur la carte) et une description
// en Markdown, modifiée sur place sur sa fiche avec l'éditeur Markdown
test("l'introduction d'une ville se saisit dans sa fenêtre et sa description dans l'éditeur Markdown de la fiche", async ({ page, browser }) => {
  await page.goto(`/civilisation/${civilisation.id}/ville/${ville.id}`);
  await main(page).getByRole("button", { name: "Modifier", exact: true }).click();
  const dialog = page.locator("dialog[open]");
  await expect(dialog.locator('input[name="title"]')).toHaveValue(ville.title);
  await expect(dialog.locator('textarea[name="description"]')).toHaveCount(0);
  const introduction = dialog.locator('textarea[name="introduction"]');
  await expect(introduction).toHaveAttribute("maxlength", "500");
  await introduction.fill("Un hameau de bergers au bord du gué.");
  await dialog.locator('button[type="submit"]').click();
  expect(await readAlert(page)).toMatch(/succès/i);
  await expect(main(page).getByRole("paragraph").filter({ hasText: "Un hameau de bergers au bord du gué." })).toBeVisible();

  // Description vide : le dirigeant clique dessus pour l'écrire
  await main(page).getByText(/Écrire la description/).click();
  await main(page).locator("textarea").first().fill("## Histoire\n\nFondé par **trois bergers**.");
  await main(page).getByRole("button", { name: "Sauvegarder" }).click();
  await expect(main(page).getByRole("heading", { name: "Histoire" })).toBeVisible();
  await expect(main(page).locator("strong", { hasText: "trois bergers" })).toBeVisible();

  // Enregistrées en base, sans effacer l'introduction ni la date de fondation
  // (relue jusqu'à ce que l'enregistrement de la description, lancé par « Sauvegarder », soit fini)
  await expect.poll(async () => {
    const { villes } = await apiGet(`/civilisations/read/${civilisation.id}`);
    const enregistree = villes.find((item) => item.id === ville.id);
    return { introduction: enregistree.introduction, description: enregistree.description, founded_date: enregistree.founded_date };
  }).toEqual({
    introduction: "Un hameau de bergers au bord du gué.",
    description: "## Histoire\n\nFondé par **trois bergers**.",
    founded_date: "0042-03-15",
  });

  // Un visiteur (sans session) voit l'introduction et la description, sans pouvoir les modifier
  const visiteur = await browser.newPage();
  await blockExternalRequests(visiteur);
  await visiteur.goto(`/civilisation/${civilisation.id}/ville/${ville.id}`);
  await expect(main(visiteur).getByRole("paragraph").filter({ hasText: "Un hameau de bergers au bord du gué." })).toBeVisible();
  await expect(main(visiteur).getByRole("heading", { name: "Histoire" })).toBeVisible();
  await main(visiteur).getByRole("heading", { name: "Histoire" }).click();
  await expect(main(visiteur).getByRole("button", { name: "Sauvegarder" })).toHaveCount(0);
  await visiteur.close();
});
