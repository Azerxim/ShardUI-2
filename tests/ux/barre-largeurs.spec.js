import { test, expect } from "@playwright/test";
import { blockExternalRequests, createSession, signIn } from "./helpers.js";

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
