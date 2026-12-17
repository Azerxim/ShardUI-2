// Marque-pages des livres, gardés dans ce navigateur (localStorage) : dernier chapitre lu de chaque livre.
// { [livreId]: { chapitreId, titre, date } } ; le numéro du chapitre se recalcule à l'affichage (les chapitres peuvent
// être réordonnés). Un marque-page dont le chapitre n'existe plus est ignoré.
const CLE = "marque-pages-livres";
const MAX_LIVRES = 200;

function lireTout() {
    try {
        const valeur = JSON.parse(localStorage.getItem(CLE));
        return valeur && typeof valeur === "object" && !Array.isArray(valeur) ? valeur : {};
    } catch {
        return {};
    }
}

function ecrireTout(marques) {
    // Les plus anciens s'effacent au-delà de MAX_LIVRES
    const entrees = Object.entries(marques).sort(([, a], [, b]) => String(b.date).localeCompare(String(a.date))).slice(0, MAX_LIVRES);
    try {
        localStorage.setItem(CLE, JSON.stringify(Object.fromEntries(entrees)));
    } catch {
        // Stockage plein ou refusé : le marque-page n'est simplement pas gardé
    }
}

export function lireMarquePage(livreId) {
    return lireTout()[String(livreId)] ?? null;
}

export function poserMarquePage(livreId, chapitre) {
    if (!livreId || !chapitre?.id) return;
    const marques = lireTout();
    if (marques[String(livreId)]?.chapitreId === chapitre.id) return;
    marques[String(livreId)] = { chapitreId: chapitre.id, titre: chapitre.chapitre ?? "", date: new Date().toISOString() };
    ecrireTout(marques);
}

export function retirerMarquePage(livreId) {
    const marques = lireTout();
    delete marques[String(livreId)];
    ecrireTout(marques);
}
