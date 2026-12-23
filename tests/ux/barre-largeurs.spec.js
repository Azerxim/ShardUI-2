import { test, expect } from "@playwright/test";
import { apiPost, blockExternalRequests, createSession, signIn } from "./helpers.js";

// Barre de navigation connectée et serveur en ligne, le cas le plus chargé : rien ne dépasse ni ne se chevauche
test("la barre tient dans la page à toutes les largeurs", async ({ page, context }) => {
  await blockExternalRequests(page);
  await page.route(/mcapi\.us/, (route) => route.fulfill({
    json: { status: "success", online: true, players: { now: 18, max: 100, sample: [] }, server: { name: "Paper" } },
  }));
  await signIn(context, await createSession("barre"));
  await page.goto("/codex");
  await expect(page.locator("#player")).toBeAttached();
  for (const width of [390, 768, 1024, 1280, 1366, 1536, 1920]) {
    await page.setViewportSize({ width, height: 700 });
    const depassement = await page.evaluate(() => {
      const barre = document.querySelector(".navbar").getBoundingClientRect();
      const boutons = [...document.querySelectorAll(".navbar-end .btn")].map((b) => b.getBoundingClientRect()).filter((b) => b.width);
      return Math.max(...boutons.map((b) => b.right)) - barre.right;
    });
    expect(depassement, `largeur ${width}`).toBeLessThanOrEqual(0);
  }
});

test("avec une civilisation au nom long, son bouton reste visible et rien ne se chevauche", async ({ page, context }) => {
  await blockExternalRequests(page);
  await page.route(/mcapi\.us/, (route) => route.fulfill({
    json: { status: "success", online: true, players: { now: 18, max: 100, sample: [] }, server: { name: "Paper" } },
  }));
  const session = await createSession("barreciv");
  await apiPost("/civilisations/create", session.token, { title: "Principauté des Hautes Terres du Septentrion", is_public: true });
  await signIn(context, session);
  await page.goto("/codex");
  await expect(page.locator("#player")).toBeAttached();
  const bouton = page.locator(".navbar").getByRole("link", { name: "Ma civilisation : Principauté" });
  for (const width of [360, 390, 640, 768, 1024, 1279, 1280, 1366, 1536, 1700, 1920]) {
    await page.setViewportSize({ width, height: 700 });
    await expect(bouton, `largeur ${width}`).toBeInViewport({ ratio: 1 });
    const chevauchement = await page.evaluate(() => {
      const barre = document.querySelector(".navbar").getBoundingClientRect();
      const boites = [...document.querySelectorAll(".navbar .btn")].map((b) => b.getBoundingClientRect()).filter((b) => b.width).sort((a, b) => a.left - b.left);
      return Math.max(boites.at(-1).right - barre.right, ...boites.slice(1).map((b, i) => boites[i].right - b.left));
    });
    expect(chevauchement, `largeur ${width}`).toBeLessThanOrEqual(1);
  }
});
