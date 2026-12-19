import { test, expect } from "@playwright/test";
import { API_URL, apiGet, apiPost, blockExternalRequests, createSession, makeModerateur, readAlert, signIn, uniqueSuffix } from "./helpers.js";

// Un modérateur RP rend une civilisation inactive : elle et ses villes disparaissent de l'espace public, ses membres la
// voient toujours ; un joueur ne peut pas le faire ; la réactivation rend à chacun sa visibilité.
test.describe.configure({ mode: "serial" });

const suffix = uniqueSuffix();
const titre = `Somnolie ${suffix}`;
const titreVille = `Bourg-Dormant ${suffix}`;
let moderateur;
let fondateur;
let civilisation;
let ville;

test.beforeAll(async () => {
  moderateur = await createSession("modInactif");
  makeModerateur(moderateur.account.username);
  fondateur = await createSession("civInactif");
  civilisation = (await apiPost("/civilisations/create", fondateur.token, { title: titre, is_public: true })).civilisation;
  const dimensions = await apiGet("/cartographie/dimensions/read?limit=1000");
  const creee = await apiPost("/civilisations/villes/create", fondateur.token, {
    title: titreVille, civilisation_id: civilisation.id, dimension_id: dimensions[0]?.id ?? 1, x: 10, z: 20, is_public: true,
  });
  ville = creee.ville ?? creee;
});

async function openAs(browser, session) {
  const context = await browser.newContext({ locale: "fr-FR" });
  await blockExternalRequests(context);
  if (session) await signIn(context, session);
  return { context, page: await context.newPage() };
}

const listeCivilisations = (page) => page.locator("main").getByRole("heading", { name: titre, exact: true });

test("un joueur n'a pas le bouton, et l'API refuse", async ({ browser }) => {
  const { context, page } = await openAs(browser, fondateur);
  await page.goto(`/civilisation/${civilisation.id}`);
  await expect(page.getByRole("button", { name: "Modifier", exact: true }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Rendre inactive" })).toHaveCount(0);
  const response = await fetch(`${API_URL}/civilisations/${civilisation.id}/inactivite`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${fondateur.token}` },
    body: JSON.stringify({ inactive: true }),
  });
  expect(response.status).toBe(403);
  await context.close();
});

test("un modérateur RP rend la civilisation inactive", async ({ browser }) => {
  const { context, page } = await openAs(browser, moderateur);
  await page.goto(`/civilisation/${civilisation.id}`);
  await page.getByRole("button", { name: "Rendre inactive" }).click();
  await page.locator(".alerte:visible .alerte-confirm").click();
  expect(await readAlert(page)).toMatch(/inactive/i);
  await expect(page.getByText("Civilisation inactive", { exact: false }).first()).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "ne sont visibles du public" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Réactiver" })).toBeVisible();

  // Elle, et sa ville, ne sont plus publiques
  const lue = await apiGet(`/civilisations/read/${civilisation.id}`);
  expect(lue.civilisation.is_inactive).toBe(true);
  expect(lue.civilisation.is_public).toBe(false);
  expect(lue.villes.find((item) => item.id === ville.id)?.is_public).toBe(false);

  // Le modérateur la retrouve dans la liste, marquée inactive, et dans le suivi de la modération
  await page.goto("/civilisations");
  await expect(listeCivilisations(page)).toBeVisible();
  await expect(page.locator("main a", { hasText: titre }).locator(".badge", { hasText: "Inactive" })).toBeVisible();
  await page.goto("/moderation");
  await expect(page.locator("#suivi-inactives, [id='suivi-inactives']").or(page.getByText("Civilisations inactives")).first()).toBeVisible();
  await expect(page.getByText(titre).first()).toBeVisible();
  await context.close();
});

test("un visiteur ne la voit plus ; son fondateur la voit toujours, sans pouvoir la rendre publique", async ({ browser }) => {
  const visiteur = await openAs(browser, null);
  await visiteur.page.goto("/civilisations");
  await expect(visiteur.page.locator("main").getByRole("heading").first()).toBeVisible();
  await expect(listeCivilisations(visiteur.page)).toHaveCount(0);
  await visiteur.context.close();

  const { context, page } = await openAs(browser, fondateur);
  await page.goto("/civilisations");
  await expect(listeCivilisations(page)).toBeVisible();
  await context.close();

  await fetch(`${API_URL}/civilisations/update/${civilisation.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${fondateur.token}` },
    body: JSON.stringify({ title: titre, is_public: true }),
  });
  expect((await apiGet(`/civilisations/read/${civilisation.id}`)).civilisation.is_public).toBe(false);
});

test("la réactivation rend leur visibilité à la civilisation et à sa ville", async ({ browser }) => {
  const { context, page } = await openAs(browser, moderateur);
  await page.goto(`/civilisation/${civilisation.id}`);
  await page.getByRole("button", { name: "Réactiver" }).click();
  await page.locator(".alerte:visible .alerte-confirm").click();
  expect(await readAlert(page)).toMatch(/active/i);
  await expect(page.getByText("Civilisation publique", { exact: false }).first()).toBeVisible();
  await context.close();

  const lue = await apiGet(`/civilisations/read/${civilisation.id}`);
  expect(lue.civilisation.is_inactive).toBe(false);
  expect(lue.civilisation.is_public).toBe(true);
  expect(lue.villes.find((item) => item.id === ville.id)?.is_public).toBe(true);

  const visiteur = await openAs(browser, null);
  await visiteur.page.goto("/civilisations");
  await expect(listeCivilisations(visiteur.page)).toBeVisible();
  await visiteur.context.close();
});
