/* global PushEvent, ExtendableEvent */
import { test, expect } from "@playwright/test";
import { apiGet, apiPost, blockExternalRequests, createSession, linkDiscordAccount, noterReleves, readAnnouncements, signIn, uniqueSuffix } from "./helpers.js";

// Suivre une fiche, choisir où arrivent ses notifications (/notifications), recevoir une notification poussée, et
// courbes « Évolution » d'une civilisation (Shard-API abonnements.py, envoi_notifications.py, releves.py).
test.describe.configure({ mode: "serial" });

let roi;
let curieux;
let civ;
let dimension_id;

test.beforeAll(async () => {
  roi = await createSession("roisuivi");
  curieux = await createSession("curieuxsuivi");
  dimension_id = (await apiGet("/cartographie/dimensions/read"))[0]?.id ?? 1;
  civ = (await apiPost("/civilisations/create", roi.token, { title: `Royaume suivi ${uniqueSuffix()}`, is_public: true })).civilisation;
});

test.beforeEach(async ({ page }) => {
  await blockExternalRequests(page);
});

const fonder = (title) => apiPost("/civilisations/villes/create", roi.token, { title, civilisation_id: civ.id, dimension_id, x: 0, z: 0, is_capital: false, is_public: true });

test("un visiteur non connecté ne voit pas « Suivre »", async ({ page }) => {
  await page.goto(`/civilisation/${civ.id}`);
  await expect(page.getByRole("heading", { name: civ.title, level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Suivre", exact: true })).toHaveCount(0);
});

test("suivre une civilisation prévient d'une nouvelle ville, sur le site et sur Discord", async ({ page, context }) => {
  const uid = `77${Date.now()}`;
  linkDiscordAccount(curieux.user.id, uid);
  await signIn(context, curieux);
  await page.goto(`/civilisation/${civ.id}`);
  await page.getByRole("button", { name: "Suivre", exact: true }).click();
  await expect(page.getByRole("button", { name: "Ne plus suivre" })).toBeVisible();

  await page.goto("/notifications");
  await expect(page.locator("#suivis")).toContainText(civ.title);
  const discord = page.getByRole("checkbox", { name: "Fiches suivies : Discord" });
  await expect(discord).not.toBeChecked();
  const enregistre = page.waitForResponse((r) => r.url().includes("/preferences/suivis"));
  await discord.check();
  await enregistre;
  await page.reload();
  await expect(page.getByRole("checkbox", { name: "Fiches suivies : Discord" })).toBeChecked();

  await fonder("Port-Neuf");
  expect(readAnnouncements().filter((a) => a.channel === `mp:${uid}`).at(-1).content).toContain("Nouvelle ville : Port-Neuf");
  await page.goto("/codex");
  await page.getByRole("button", { name: /Notifications, 1 non lue/ }).click();
  const panneau = page.locator("#panneau-notifications");
  await expect(panneau).toContainText("Nouvelle ville : Port-Neuf");
  await expect(panneau.getByRole("link", { name: "Régler mes notifications" })).toHaveAttribute("href", "/notifications");

  await page.goto("/notifications");
  await page.getByRole("button", { name: `Ne plus suivre ${civ.title}` }).click();
  await expect(page.locator("#suivis")).toContainText("Vous ne suivez aucune fiche.");
});

test("un appareil s'abonne puis se retire", async ({ page, context }) => {
  await signIn(context, curieux);
  // Le navigateur de test n'a pas de service d'envoi : seul son abonnement est imité
  await page.addInitScript(() => {
    let abonnement = null;
    const pushManager = {
      getSubscription: async () => abonnement,
      subscribe: async () => {
        abonnement = {
          endpoint: "https://fcm.googleapis.com/fcm/send/appareil-de-test",
          unsubscribe: async () => { abonnement = null; return true; },
          toJSON: () => ({ endpoint: "https://fcm.googleapis.com/fcm/send/appareil-de-test", keys: { p256dh: btoa("\x04" + "a".repeat(64)).replace(/=/g, ""), auth: btoa("b".repeat(16)).replace(/=/g, "") } }),
        };
        return abonnement;
      },
    };
    navigator.serviceWorker.getRegistration = async () => ({ pushManager });
    Notification.requestPermission = async () => "granted";
  });
  await page.goto("/notifications");
  await page.getByRole("button", { name: "Activer sur cet appareil" }).click();
  await expect(page.locator("#appareils")).toContainText("Cet appareil");
  await expect(page.getByRole("button", { name: "Activer sur cet appareil" })).toHaveCount(0);
  await page.locator("#appareils").getByRole("button", { name: /^Retirer/ }).click();
  await expect(page.getByRole("button", { name: "Activer sur cet appareil" })).toBeVisible();
});

test("le service worker affiche une notification poussée, et n'ouvre que des pages du site", async ({ page, context }) => {
  const attente = context.waitForEvent("serviceworker");
  await page.goto("/codex");
  await page.evaluate(async () => { await navigator.serviceWorker.register("/sw.js"); await navigator.serviceWorker.ready; });
  const worker = await attente;
  // Le navigateur sans fenêtre n'affiche pas de notifications : on relève ce que le service worker lui demande
  const resultat = await worker.evaluate(async () => {
    const affichees = [];
    const ouvertes = [];
    self.registration.showNotification = async (titre, options) => { affichees.push([titre, options.body, options.data.link]); };
    self.clients.openWindow = async (adresse) => { ouvertes.push(adresse); };
    self.dispatchEvent(new PushEvent("push", { data: JSON.stringify({ title: "Appel aux armes", body: "Aube vous appelle", link: "/guerres" }) }));
    self.dispatchEvent(new PushEvent("push", { data: "illisible" }));
    for (const link of ["/guerres", "https://ailleurs.example/piege"]) {
      const clic = new ExtendableEvent("notificationclick");
      clic.notification = { close() { }, data: { link } };
      self.dispatchEvent(clic);
    }
    return { affichees, ouvertes, origine: self.location.origin };
  });
  expect(resultat.affichees).toEqual([["Appel aux armes", "Aube vous appelle", "/guerres"], ["Tetrago", "", "/"]]);
  expect(resultat.ouvertes).toEqual([`${resultat.origine}/guerres`, resultat.origine]);
});

test("les courbes montrent l'évolution de la civilisation, avec leur tableau", async ({ page }) => {
  noterReleves(civ.id, Array.from({ length: 24 }, (_, i) => ({
    jour: `2026-11-${String(i + 1).padStart(2, "0")}`, date_rp: `00${10 + Math.floor(i / 4)}-0${1 + (i % 4) * 2}-10`,
    habitants: Math.round(20 + i * 4 + 6 * Math.sin(i)), soldats: Math.round(5 + i * 1.5), batiments: 4 + Math.floor(i / 3),
  })));
  await page.goto(`/civilisation/${civ.id}#evolution`);
  const section = page.locator("#evolution");
  await expect(section.locator("figure")).toHaveCount(3);
  await expect(section).toContainText("Dernier relevé");
  const courbe = section.locator('figure[data-mesure="habitants"] svg');
  await courbe.hover({ position: { x: 36, y: 40 } });
  // Le même jour est visé sur les trois courbes
  await expect(section).toContainText("Relevé : 10 janvier de l'an 10");
  await expect(section.locator('figure[data-mesure="habitants"] figcaption')).toContainText("20");
  await expect(section.locator('figure[data-mesure="soldats"] figcaption')).toContainText("5");
  await section.getByText("Voir les chiffres en tableau").click();
  await expect(section.locator("tbody tr").nth(5)).toBeVisible();
});
