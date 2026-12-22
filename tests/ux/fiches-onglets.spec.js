import { test, expect } from "@playwright/test";
import { apiGet, apiPost, blockExternalRequests, createSession, ouvrirOnglet, signIn, uniqueSuffix } from "./helpers.js";

// Fiches rangées en onglets (commerce, religion, personnage, alliance, guerre, maison), et introduction et description
// longue d'une maison, comme celles d'une civilisation.
test.describe.configure({ mode: "serial" });

const suffixe = uniqueSuffix();
const main = (page) => page.locator("main.container");
let joueur;
let fiches;
let maisonId;

test.beforeAll(async () => {
  joueur = await createSession("onglets");
  const creer = (chemin, corps) => apiPost(chemin, joueur.token, corps);
  const civ = (await creer("/civilisations/create", { title: `Onglie ${suffixe}`, is_public: true })).civilisation;
  const cible = (await creer("/civilisations/create", { title: `Cible ${suffixe}`, is_public: true })).civilisation;
  const commerce = (await creer("/commerces/create", { title: `Comptoir ${suffixe}`, is_public: true })).commerce;
  await creer("/religions/create", { title: `Culte ${suffixe}`, is_public: true });
  const religion = (await apiGet("/religions/list")).find((r) => r.religion.title === `Culte ${suffixe}`).religion;
  const personnage = (await creer("/personnages/create", { name: `Odon ${suffixe}` })).personnage;
  const alliance = (await creer("/alliances/create", { title: `Pacte ${suffixe}`, type: "Militaire", civilisation_id: civ.id })).alliance;
  const guerre = (await creer("/guerres/declarer", { title: `Guerre ${suffixe}`, attaquant_id: civ.id, defenseur_id: cible.id })).guerre;
  maisonId = (await creer("/lignees/maisons", { title: `Tour ${suffixe}`, chef_id: personnage.id, description: "Une **vieille** maison." })).maison.id;
  const commun = ["Bibliothèque", "Historique"];
  fiches = [
    [`/commerce/${commerce.id}`, ["Présentation", "Magasins", "Économie", ...commun]],
    [`/religion/${religion.id}`, ["Présentation", "Présence", "Élections", ...commun]],
    [`/personnage/${personnage.id}`, ["Présentation", "Famille", "Messages signés", ...commun]],
    [`/alliance/${alliance.id}`, ["Présentation", "Membres", "Élections", "Guerres", ...commun]],
    // Déclaration en attente : ni front ni troupes avant sa validation
    [`/guerre/${guerre.id}`, ["Présentation", "Bibliothèque"]],
    [`/maison/${maisonId}`, ["Présentation", "Membres"]],
  ];
});

test.beforeEach(async ({ page, context }) => {
  await blockExternalRequests(page);
  await signIn(context, joueur);
});

for (const largeur of [1280, 390]) {
  test(`chaque onglet s'ouvre et montre quelque chose, à ${largeur} px`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 844 });
    for (const [url, onglets] of fiches) {
      await page.goto(url);
      await expect(main(page).getByRole("tab"), url).toHaveText(onglets);
      await expect(main(page).getByRole("tab", { name: "Présentation" })).toHaveAttribute("aria-selected", "true");
      for (const nom of onglets) {
        await ouvrirOnglet(page, nom);
        const panneau = main(page).getByRole("tabpanel", { name: nom, exact: true });
        await expect(panneau).toBeVisible();
        await expect(panneau, `${url} ${nom}`).toHaveText(/\S/, { useInnerText: true });
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${url} ${nom}`).toBeLessThanOrEqual(1);
      }
      if (globalThis.process.env.CAPTURE) await page.screenshot({ path: `${globalThis.process.env.CAPTURE}/o-${url.split("/")[1]}-${largeur}.png` });
    }
  });
}

test("l'adresse suit l'onglet, et un onglet absent de la guerre retombe sur la présentation", async ({ page }) => {
  await page.goto(fiches[0][0]);
  await ouvrirOnglet(page, "Magasins");
  await expect(page).toHaveURL(/#magasins$/);
  await page.reload();
  await expect(main(page).getByRole("tab", { name: "Magasins" })).toHaveAttribute("aria-selected", "true");
  await page.goto(`${fiches[4][0]}#troupes`);
  await expect(main(page).getByRole("tab", { name: "Présentation" })).toHaveAttribute("aria-selected", "true");
});

test("une maison a une introduction et une description longue, que ses gestionnaires écrivent sur sa fiche", async ({ page, context }) => {
  await page.goto(`/maison/${maisonId}`);
  await expect(main(page).getByRole("heading", { name: "Introduction" })).toBeVisible();
  await expect(main(page).locator("strong", { hasText: "vieille" })).toBeVisible();
  const description = main(page).locator("#description");
  await description.getByText(/Écrire la description longue/).click();
  await description.locator("textarea").first().fill("## Origines\n\nNée au bord du gué.");
  await description.getByRole("button", { name: "Sauvegarder" }).click();
  await expect(description.getByRole("heading", { name: "Origines" })).toBeVisible();

  await context.clearCookies();
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(main(page).locator("#description")).toContainText("Née au bord du gué.");
  await expect(main(page).locator("#description").getByRole("button")).toHaveCount(0);
});
