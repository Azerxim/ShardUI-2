import { test, expect } from "@playwright/test";
import { apiPost, blockExternalRequests, createSession, makeAdmin, signIn, uniqueSuffix } from "./helpers.js";

// Choix d'un personnage (inscription, signature, maison, poste, fiche Discord…) : rangé par civilisation, les personnages
// qu'on contrôle en tête (utils/personnages.js : groupesPersonnages, optionsPersonnages, inputOptionsPersonnages)
test.describe.configure({ mode: "serial" });

const suffixe = uniqueSuffix();

test("groupes : les siens d'abord, puis par civilisation, « Sans civilisation » à la fin", async ({ page }) => {
  await page.goto("/");
  const groupes = await page.evaluate(async () => {
    const { groupesPersonnages, optionsPersonnages } = await import("/src/utils/personnages.js");
    const moi = { id: 1, is_admin: true };
    const fiche = (id, name, user_id, civ) => ({ personnage: { id, name, user_id }, joueur: { id: user_id, username: `j${user_id}` }, civilisation: civ ? { id: civ.length, title: civ } : null });
    const fiches = [
      fiche(1, "Zoé", 2, "Aube"), fiche(2, "Bran", 1, null), fiche(3, "Aldric", 1, "Val"), fiche(4, "Cyra", 2, null),
      fiche(5, "Ama", 1, "Val"), fiche(6, "Hugo", 3, "Aube"),
    ];
    return {
      groupes: groupesPersonnages(fiches, moi).map((g) => [g.label, g.fiches.map((f) => f.personnage.name)]),
      // Joueur seul : tous les siens, sans « Mes personnages »
      seul: groupesPersonnages(fiches.filter((f) => f.personnage.user_id === 1), { id: 1 }).map((g) => g.label),
      options: optionsPersonnages(fiches, moi).slice(0, 2),
    };
  });
  expect(groupes.groupes).toEqual([
    ["Mes personnages · Val", ["Aldric", "Ama"]],
    ["Mes personnages · Sans civilisation", ["Bran"]],
    ["Aube", ["Hugo", "Zoé"]],
    ["Sans civilisation", ["Cyra"]],
  ]);
  expect(groupes.seul).toEqual(["Val", "Sans civilisation"]);
  expect(groupes.options).toEqual([
    { value: 3, label: "Aldric", groupe: "Mes personnages · Val" },
    { value: 5, label: "Ama", groupe: "Mes personnages · Val" },
  ]);
});

test("la fiche Discord range les personnages en groupes, les siens en tête", async ({ page, context }) => {
  const admin = await createSession("chefcap");
  makeAdmin(admin.account.username);
  const autre = await createSession("joueurcap");
  await apiPost("/personnages/create", admin.token, { name: `Mien ${suffixe}` });
  await apiPost("/personnages/create", autre.token, { name: `Autre ${suffixe}` });

  await blockExternalRequests(page);
  await signIn(context, admin);
  await page.goto("/outils#fiche-discord");
  const choix = page.locator("#fiche-discord select");
  // Le premier choisi d'office : un des siens
  await expect(choix.locator("option:checked")).toHaveText(`Mien ${suffixe}`);
  const groupes = await choix.locator("optgroup").evaluateAll((liste) => liste.map((g) => g.label));
  expect(groupes[0]).toMatch(/^Mes personnages · /);
  await expect(choix.locator("optgroup", { hasText: `Autre ${suffixe}` })).not.toHaveAttribute("label", /^Mes personnages/);
});
