import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";

import { getCivilisations } from "@/services/api";
import { getSessionUser, useSessionUser } from "@/services/session";

// ===== Civilisations du joueur connecté =====
// Partagées par la barre du haut, le menu, « Mon royaume » et la liste des civilisations. Gardées dans ce navigateur (avec
// le compte auquel elles appartiennent) : le lien vers sa civilisation est là dès l'ouverture d'une page, sans attendre
// l'API. Mises à jour par les pages qui lisent déjà la liste ou une fiche, sinon par la barre, au plus toutes les 5 minutes.
const CLE = "royaume.miennes";
const CLE_CHOIX = "royaume.civilisation";
const EVENEMENT = "tetrago:mes-civilisations";
const FRAICHEUR_MS = 5 * 60_000;

// Rangs qui dirigent une civilisation, du plus haut au plus bas
export const RANGS = { Fondateur: 0, Admin: 1 };
const asList = (value) => (Array.isArray(value) ? value : []);

const lire = (cle) => { try { return localStorage.getItem(cle) ?? ""; } catch { return ""; } };
const ecrire = (cle, valeur) => {
  try { localStorage.setItem(cle, valeur); } catch { /* stockage indisponible : non retenu */ }
  window.dispatchEvent(new Event(EVENEMENT));
};

// { user, date, liste } du navigateur ; null si rien n'est gardé, ou pour un autre compte
function decoder(texte, userId) {
  try {
    const garde = JSON.parse(texte);
    return garde && garde.user === userId && Array.isArray(garde.liste) ? garde : null;
  } catch {
    return null;
  }
}

// Une civilisation de l'API réduite à ce qu'affichent les liens, ou null si le joueur n'en est pas membre
function reduire({ civilisation, members, villes }, userId) {
  const role = asList(members).find((membre) => membre.user_id === userId)?.role;
  if (!role || !civilisation) return null;
  const { id, title, icon, color } = civilisation;
  return {
    civilisation: { id, title, icon: icon ?? null, color: color ?? null },
    role,
    // Capitale d'abord, puis ordre alphabétique
    villes: [...asList(villes)]
      .sort((a, b) => Number(Boolean(b.is_capital)) - Number(Boolean(a.is_capital)) || a.title.localeCompare(b.title, "fr"))
      .map((ville) => ({ id: ville.id, title: ville.title, is_capital: Boolean(ville.is_capital) })),
  };
}

// Celles où il a le plus de pouvoir d'abord
const trier = (liste) => [...liste].sort((a, b) => (RANGS[a.role] ?? 2) - (RANGS[b.role] ?? 2) || a.civilisation.title.localeCompare(b.civilisation.title, "fr"));

const garder = (userId, liste, date) => ecrire(CLE, JSON.stringify({ user: userId, date, liste: trier(liste) }));

// Liste complète des civilisations, telle que renvoyée par getCivilisations
export function noterCivilisations(liste) {
  const user = getSessionUser();
  if (user && Array.isArray(liste)) garder(user.id, liste.map((infos) => reduire(infos, user.id)).filter(Boolean), Date.now());
}

// Une seule fiche ({ civilisation, members, villes }) : ajoutée, mise à jour, ou retirée si le joueur n'en est plus membre
export function noterCivilisation(infos) {
  const user = getSessionUser();
  if (!user || !infos?.civilisation) return;
  const garde = decoder(lire(CLE), user.id);
  const sienne = reduire(infos, user.id);
  const autres = asList(garde?.liste).filter(({ civilisation }) => civilisation.id !== infos.civilisation.id);
  if (!sienne && autres.length === asList(garde?.liste).length) return;
  // La date reste celle de la dernière liste complète
  garder(user.id, sienne ? [...autres, sienne] : autres, garde?.date ?? 0);
}

const abonner = (rappel) => {
  window.addEventListener(EVENEMENT, rappel);
  window.addEventListener("storage", rappel);
  return () => {
    window.removeEventListener(EVENEMENT, rappel);
    window.removeEventListener("storage", rappel);
  };
};

// { miennes, courante, choisir } ; courante : celle choisie sur « Mon royaume », sinon la première. relire : demande la liste à l'API quand elle date.
export function useMesCivilisations({ relire = false } = {}) {
  const user = useSessionUser();
  const userId = user?.id ?? null;
  const texte = useSyncExternalStore(abonner, () => lire(CLE));
  const choix = Number(useSyncExternalStore(abonner, () => lire(CLE_CHOIX))) || null;
  const garde = useMemo(() => (userId === null ? null : decoder(texte, userId)), [texte, userId]);

  useEffect(() => {
    if (!relire || userId === null) return;
    if (Date.now() - (decoder(lire(CLE), userId)?.date ?? 0) < FRAICHEUR_MS) return;
    getCivilisations().then(noterCivilisations).catch(() => { /* hors ligne : la dernière liste connue reste */ });
  }, [relire, userId]);

  const miennes = garde?.liste ?? [];
  const choisir = useCallback((id) => ecrire(CLE_CHOIX, String(id)), []);
  return {
    miennes,
    courante: miennes.find(({ civilisation }) => civilisation.id === choix) ?? miennes[0] ?? null,
    choisir,
  };
}
