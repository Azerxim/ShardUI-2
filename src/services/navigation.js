// ===== Navigation sans rechargement =====
// Les liens du site sont de simples <a href> : components/layout/NavigationInterne.jsx intercepte leur clic et change de
// page sans recharger le site. Le code qui change de page lui-même passe par aller().
let naviguer = null;
export const brancherNavigation = (fonction) => { naviguer = fonction; };

// Hors de l'application : API (même origine en production) et fichiers (image, archive, sitemap.xml…)
const HORS_SITE = /^\/api(\/|$)|\.[a-z0-9]{2,5}$/i;

// Une « page » est remontée quand sa clé change : /ville/1 et /ville/2 en sont deux, comme après un rechargement. Les
// chapitres d'un livre partagent la leur : la fiche du livre passe elle-même de l'un à l'autre.
export const clePage = (chemin) => /^\/bibliotheque\/livre\/\d+(?=\/chapitre\/|$)/.exec(chemin)?.[0] ?? chemin;

// Une autre page du site ? La même page (ancre, recherche ?…) reste au navigateur, qui descend à l'ancre ou recharge.
export const estAutrePage = (url) => url.origin === window.location.origin
  && !HORS_SITE.test(url.pathname)
  && clePage(url.pathname) !== clePage(window.location.pathname);

export function aller(adresse) {
  const url = new URL(adresse, window.location.href);
  if (naviguer && estAutrePage(url)) naviguer(url.pathname + url.search + url.hash);
  else window.location.assign(url.href);
}
