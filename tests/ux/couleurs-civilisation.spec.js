import { test, expect } from "@playwright/test";
import { apiGet, apiPost, blockExternalRequests, createSession, readAlert, signIn, uniqueSuffix } from "./helpers.js";

// Couleur et icône d'une civilisation (en-tête de sa fiche), icône d'une alliance choisie parmi toutes les icônes ;
// aucune modale ne défile horizontalement, même sélecteur d'icône ouvert, sur ordinateur comme sur mobile.
test.describe.configure({ mode: "serial" });

const suffix = uniqueSuffix();
const titre = `Héraldie ${suffix}`;
let fondateur;
let civilisation;

test.beforeAll(async () => {
  fondateur = await createSession("couleurCiv");
  civilisation = (await apiPost("/civilisations/create", fondateur.token, { title: titre, is_public: true })).civilisation;
});

async function openAs(browser, session, viewport = undefined) {
  const context = await browser.newContext({ locale: "fr-FR", ...(viewport ? { viewport } : {}) });
  await blockExternalRequests(context);
  if (session) await signIn(context, session);
  return { context, page: await context.newPage() };
}

// La boîte de la modale ouverte ne déborde pas en largeur (pas de barre horizontale)
async function expectSansBarreHorizontale(dialog) {
  const box = dialog.locator(".modal-box");
  const { scrollWidth, clientWidth, overflowX } = await box.evaluate((el) => ({
    scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, overflowX: getComputedStyle(el).overflowX,
  }));
  expect(overflowX).toBe("hidden");
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1);
}

for (const [nom, viewport] of [["ordinateur", null], ["mobile", { width: 360, height: 740 }]]) {
  test(`modale de la civilisation : couleur, icône et pas de barre horizontale (${nom})`, async ({ browser }) => {
    const { context, page } = await openAs(browser, fondateur, viewport);
    await page.goto(`/civilisation/${civilisation.id}`);
    await page.getByRole("button", { name: "Modifier", exact: true }).first().click();
    const dialog = page.locator("dialog[open]");
    await expect(dialog.getByText("Aucune couleur choisie")).toBeVisible();
    await dialog.getByText("Icône de la civilisation").click();
    // Grille complète (240 premières icônes) : la plus large possible
    await expect(dialog.locator('button[aria-label="fa-solid fa-0"]')).toBeVisible();
    await expectSansBarreHorizontale(dialog);
    await dialog.locator("input[type=search]").fill("chess-rook");
    await expect(dialog.locator('button[aria-label="fa-solid fa-chess-rook"]')).toBeVisible();
    await context.close();
  });
}

test("la couleur et l'icône choisies colorent l'en-tête de la fiche, la couleur se retire", async ({ browser }) => {
  const { context, page } = await openAs(browser, fondateur);
  await page.goto(`/civilisation/${civilisation.id}`);
  await page.getByRole("button", { name: "Modifier", exact: true }).first().click();
  const dialog = page.locator("dialog[open]");
  await dialog.locator('input[type="color"][name="color"]').evaluate((input) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(input, "#12a4b6");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await dialog.getByText("Icône de la civilisation").click();
  await dialog.locator("input[type=search]").fill("chess-rook");
  await dialog.locator('button[aria-label="fa-solid fa-chess-rook"]').click();
  await dialog.locator('button[type="submit"]').click();
  expect(await readAlert(page)).toMatch(/modifiée/i);

  // Civilisation relue par l'API : couleur et icône enregistrées
  const lue = (await apiGet(`/civilisations/read/${civilisation.id}`)).civilisation;
  expect(lue.color).toBe("#12a4b6");
  expect(lue.icon).toBe("fa-solid fa-chess-rook");
  await page.reload();
  await expect(page.locator('[aria-label^="Blason de"] svg.fa-chess-rook, [aria-label^="Blason de"] [data-icon="chess-rook"]').first()).toBeVisible();

  // Retirer la couleur : retour à la couleur par défaut
  await page.getByRole("button", { name: "Modifier", exact: true }).first().click();
  await page.locator("dialog[open]").getByRole("button", { name: "Retirer", exact: true }).click();
  await expect(page.locator("dialog[open]").getByText("Aucune couleur choisie")).toBeVisible();
  await context.close();
});

test("modale d'alliance : toutes les icônes, sans barre horizontale (mobile)", async ({ browser }) => {
  const { context, page } = await openAs(browser, fondateur, { width: 360, height: 740 });
  await page.goto("/alliances");
  await page.locator('button[data-tip="Nouvelle alliance"]').click();
  const dialog = page.locator("dialog[open]");
  // Emblème proposé par défaut (bouclier), à remplacer par n'importe quelle icône
  await dialog.getByText("fa-solid fa-shield-halved").click();
  await dialog.locator("input[type=search]").fill("dragon");
  await expect(dialog.locator('button[aria-label="fa-solid fa-dragon"]')).toBeVisible();
  await expectSansBarreHorizontale(dialog);
  await context.close();
});

test("le sélecteur de couleur : palette nommée, code hexadécimal et pastille cochée", async ({ browser }) => {
  const { context, page } = await openAs(browser, fondateur, { width: 360, height: 740 });
  await page.goto("/alliances");
  await page.locator('button[data-tip="Nouvelle alliance"]').click();
  const dialog = page.locator("dialog[open]");
  const code = dialog.getByLabel("Couleur : code hexadécimal");

  await dialog.getByRole("button", { name: "Azur", exact: true }).click();
  await expect(code).toHaveValue("#2e4fb0");
  await expect(dialog.getByRole("button", { name: "Azur", exact: true })).toHaveAttribute("aria-pressed", "true");

  // Code saisi sans dièse ni minuscules : reconnu comme le sinople de la palette
  await code.fill("1F7A55");
  await expect(dialog.getByRole("button", { name: "Sinople", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(dialog.getByText("Sinople", { exact: true }).first()).toBeVisible();

  // Code invalide : signalé, la couleur reste la dernière valide
  await code.fill("#12");
  await expect(code).toHaveAttribute("aria-invalid", "true");
  await expect(dialog.getByRole("button", { name: "Sinople", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expectSansBarreHorizontale(dialog);
  await context.close();
});
