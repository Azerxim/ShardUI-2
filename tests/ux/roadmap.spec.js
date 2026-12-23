import { test, expect } from "@playwright/test";
import { blockExternalRequests } from "./helpers.js";

// La feuille de route s'atteint depuis n'importe quelle page, par le menu de la barre de navigation.
test.beforeEach(async ({ page }) => {
  await blockExternalRequests(page);
});

test.describe("Feuille de route", () => {
  test("le menu de la barre de navigation y mène", async ({ page }) => {
    await page.goto("/");
    await page.locator(".navbar").getByRole("button", { name: "Menu" }).click();
    await page.locator("#panneau-menu").getByRole("link", { name: "Feuille de route" }).click();
    await expect(page).toHaveURL(/\/roadmap$/);
    await expect(page.getByRole("heading", { level: 1, name: /feuille de route/i })).toBeVisible();
    await expect(page).toHaveTitle(/Feuille de route/);
  });

  test("les états et les fonctionnalités sont annoncés", async ({ page }) => {
    await page.goto("/roadmap");
    const main = page.locator("main.container");
    // Les sections « En chantier » et « À venir » sont retirées tant qu'aucun chantier n'est commencé ni annoncé
    for (const etat of ["Disponible"]) {
      await expect(main.getByText(etat, { exact: true }).first()).toBeVisible();
    }
    for (const titre of ["Élections RP", "Aides et utilitaires", "Chroniques de Tetrago", "Calendrier des événements RP",
      "Lignées et généalogie", "Notifications sur le site"]) {
      await expect(main.getByRole("heading", { name: titre })).toBeVisible();
    }
    // La monnaie officielle est en jeu : elle figure parmi les fonctionnalités disponibles
    await expect(main.locator("section#disponible").getByRole("heading", { name: "La monnaie officielle : le tetra" })).toBeVisible();
    await expect(main.locator("section#disponible").getByRole("heading", { name: "Zones et bâtiments destructibles" })).toBeVisible();
    for (const titre of ["Zones commerciales", "Actions secrètes", "Règles des guerres", "Cohérence historique", "Fermes justifiées en RP", "Catalogue des boutiques", "Jours de marché et foires", "Cibles d'une guerre", "Levée des troupes", "Compagnies de mercenaires", "Carte unifiée", "Notifications sur le site", "Tableau de bord des modérateurs RP", "Déclaration des fermes sur le site", "Chroniques de Tetrago", "Calendrier des événements RP", "Lignées et généalogie"]) {
      await expect(main.locator("section#disponible").getByRole("heading", { name: titre })).toBeVisible();
    }
    // Le conflit d'intérêts des modérateurs reste expliqué (levé par la lecture tracée des actions secrètes)
    await expect(main.getByText(/conflit d'intérêts/i)).toBeVisible();
  });

  test("les nouveautés sont rangées par version, chaque carte portant la sienne", async ({ page }) => {
    await page.goto("/roadmap");
    const nouveau = page.locator("section#nouveau");
    const v21 = page.locator("section#version-2-1");
    // Version 2.2 : les nouveautés du jour, sorties de « À venir »
    for (const titre of ["Recherche sur la carte", "Règle de mesure", "Carte plus rapide à charger", "Introduction et description des villes"]) {
      const carte = nouveau.locator("article", { has: page.getByRole("heading", { name: titre }) });
      await expect(carte).toBeVisible();
      await expect(carte.getByText("v2.2", { exact: true })).toBeVisible();
      await expect(page.locator("section#avenir").getByRole("heading", { name: titre })).toHaveCount(0);
    }
    // Version 2.1 : les nouveautés précédentes
    await expect(page.getByRole("heading", { name: "Version 2.1" })).toBeVisible();
    for (const titre of ["Pactes secrets", "Catégories des journaux", "Tetrago sur l'écran d'accueil"]) {
      const carte = v21.locator("article", { has: page.getByRole("heading", { name: titre }) });
      await expect(carte.getByText("v2.1", { exact: true })).toBeVisible();
    }
    await expect(v21.getByText("v2.2", { exact: true })).toHaveCount(0);
    // Fonctionnalités de la 2.1 retrouvées dans l'historique (26 octobre au 17 décembre 2026), sorties des fonctionnalités 2.0
    for (const titre of ["Monde à télécharger", "Couleur et icône des civilisations", "Demandes d'adhésion", "Salons du serveur dans la bibliothèque"]) {
      await expect(v21.getByRole("heading", { name: titre })).toBeVisible();
      await expect(page.locator("section#disponible").getByRole("heading", { name: titre })).toHaveCount(0);
    }
    await expect(page.locator('main.container a[href="#version-2-1"]')).toHaveCount(1);
  });

  test("les Ouvrages Tempérance sont présentés en plusieurs cartes, par catégorie", async ({ page }) => {
    await page.goto("/roadmap");
    const nouveau = page.locator("section#nouveau");
    const cartes = {
      "Civilisations & politique": ["Les Ouvrages Tempérance", "Habitants et logements", "Religions et lieux de culte", "Capitale et bâtiments spéciaux", "Routes et liaisons maritimes", "Monuments proposés par les joueurs"],
      "Guerres & intrigues": ["Armée des villes", "Occupations pendant les guerres"],
      "Économie": ["Sources et ateliers", "Items finis et complexes", "Inventaire des villes", "Commerce entre civilisations"],
    };
    for (const [categorie, titres] of Object.entries(cartes)) {
      const groupe = nouveau.getByRole("group", { name: categorie });
      for (const name of titres) await expect(groupe.getByRole("heading", { name, exact: true })).toBeVisible();
    }
  });

  test("les ancres du bandeau mènent aux sections", async ({ page }) => {
    await page.goto("/roadmap");
    for (const etat of ["disponible"]) {
      await expect(page.locator(`main.container a[href="#${etat}"]`)).toHaveCount(1);
      await expect(page.locator(`section#${etat}`)).toHaveCount(1);
    }
  });

  test("une section se masque, reste masquée et se rouvre par un lien direct", async ({ page }) => {
    await page.goto("/roadmap");
    const disponible = page.locator("section#disponible");
    await disponible.getByRole("button", { name: "Masquer" }).click();
    await expect(page.locator("#disponible-contenu")).toBeHidden();
    await expect(disponible).toContainText(/fonctionnalités? masquées?/);
    await page.reload();
    await expect(page.locator("#disponible-contenu")).toBeHidden();

    // Un lien vers une fonctionnalité d'une section repliée la déplie
    await page.goto("/roadmap#elections-rp");
    await expect(page.locator("#elections-rp")).toBeVisible();
    await expect(disponible.getByRole("button", { name: "Masquer" })).toHaveAttribute("aria-expanded", "true");
  });

  test("la recherche filtre les fonctionnalités, sans tenir compte des accents", async ({ page }) => {
    await page.goto("/roadmap");
    await page.getByRole("searchbox", { name: "Rechercher dans la feuille de route" }).fill("genealogie");
    await expect(page.getByRole("status")).toHaveText("1 fonctionnalité trouvée.");
    await expect(page.locator("main article h4")).toHaveText(["Lignées et généalogie"]);
    await expect(page.locator("section#avenir")).toHaveCount(0);
  });

  test("les fonctionnalités sont rangées par catégorie, et se filtrent par catégorie", async ({ page }) => {
    await page.goto("/roadmap");
    const avenir = page.locator("section#avenir");
    // Chaque section regroupe ses fonctionnalités sous le titre de leur catégorie
    const bibliotheque = avenir.getByRole("group", { name: /Bibliothèque/ });
    await expect(bibliotheque.getByRole("heading", { name: "Rayons de la bibliothèque" })).toBeVisible();
    await expect(avenir.getByRole("group", { name: /Carte & monde/ }).getByRole("heading", { name: "Réseau du Nether" })).toBeVisible();

    // Chantiers annoncés puis faits le 22 décembre 2026
    const nouveau = page.locator("section#nouveau");
    for (const [categorie, name] of [["Civilisations & politique", "Évolution d'une civilisation"], ["Économie", "Bâtiments et inventaire redessinés"], ["Économie", "Conseils pour la ville"], ["Économie", "Petites annonces entre civilisations"], ["Économie", "Registre des ventes d'un commerce"], ["Personnages & récit", "Quêtes et contrats"], ["Compte & site", "Abonnements aux notifications"]]) {
      await expect(nouveau.getByRole("group", { name: categorie }).getByRole("heading", { name, exact: true })).toBeVisible();
      await expect(avenir.getByRole("heading", { name, exact: true })).toHaveCount(0);
    }

    // Filtre : seule la bibliothèque reste, dans chaque section qui en a (À venir, Nouveau, Version 2.1, Fonctionnalités de base)
    const categories = page.getByRole("group", { name: "Catégories de la feuille de route" });
    await categories.getByRole("button", { name: /Bibliothèque/ }).click();
    await expect(categories.getByRole("button", { name: /Bibliothèque/ })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("main article h4", { hasText: "Réseau du Nether" })).toHaveCount(0);
    await expect(page.locator("section#disponible").getByRole("heading", { name: "Codex" })).toBeVisible();
    await expect(page.locator("main section h3")).toHaveText(["Bibliothèque", "Bibliothèque", "Bibliothèque", "Bibliothèque"].map((label) => new RegExp(label)));

    // Un second clic revient à toutes les catégories
    await categories.getByRole("button", { name: /Bibliothèque/ }).click();
    await expect(page.locator("main article h4", { hasText: "Réseau du Nether" })).toHaveCount(1);
  });
});
