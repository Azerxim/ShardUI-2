// Surlignage des mots cherchés dans une page, sans toucher au DOM rendu par React : API « CSS Custom Highlight »
// (::highlight(recherche-livre) dans App.css). Navigateur sans cette API : rien n'est surligné.
// Même pliage que la recherche de Shard-API (services/recherche_livres.py) : sans accents ni casse, « œ » = « oe ».
const NOM = "recherche-livre";

const plier = (caractere) => caractere.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").replace(/œ/g, "oe").replace(/æ/g, "ae");

export const motsRecherches = (q) => [...new Set((q || "").split(/\s+/).map((mot) => [...mot].map(plier).join("")).filter(Boolean))];

// Texte plié et, pour chacune de ses lettres, la position du caractère d'origine
function indexer(texte) {
    let plie = "";
    const positions = [];
    [...texte].forEach((caractere, i) => {
        // [...texte] découpe par point de code : la position d'origine se compte en unités UTF-16
        for (const lettre of plier(caractere)) {
            plie += lettre;
            positions.push(i);
        }
    });
    return { plie, positions };
}

// Surligne dans les éléments donnés ; renvoie le nombre d'occurrences et la première plage (pour y faire défiler)
export function surligner(elements, q) {
    effacerSurlignage();
    const mots = motsRecherches(q);
    if (!mots.length || typeof CSS === "undefined" || !CSS.highlights || typeof Highlight === "undefined") return { nombre: 0, premiere: null };
    const plages = [];
    for (const element of elements) {
        if (!element) continue;
        const marcheur = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        for (let noeud = marcheur.nextNode(); noeud; noeud = marcheur.nextNode()) {
            const caracteres = [...noeud.data];
            // Décalage UTF-16 de chaque point de code
            const decalages = [];
            let total = 0;
            for (const c of caracteres) { decalages.push(total); total += c.length; }
            decalages.push(total);
            const { plie, positions } = indexer(noeud.data);
            for (const mot of mots) {
                for (let debut = plie.indexOf(mot); debut !== -1; debut = plie.indexOf(mot, debut + mot.length)) {
                    const plage = new Range();
                    plage.setStart(noeud, decalages[positions[debut]]);
                    plage.setEnd(noeud, decalages[positions[debut + mot.length - 1] + 1]);
                    plages.push(plage);
                }
            }
        }
    }
    if (plages.length) CSS.highlights.set(NOM, new Highlight(...plages));
    return { nombre: plages.length, premiere: plages[0] ?? null };
}

export function effacerSurlignage() {
    if (typeof CSS !== "undefined" && CSS.highlights) CSS.highlights.delete(NOM);
}

// Extrait renvoyé par l'API, découpé en morceaux [{ texte, surligne }] selon surlignes ([[début, fin]] en caractères)
export function morceauxExtrait(extrait, surlignes = []) {
    const caracteres = [...(extrait || "")];
    const morceaux = [];
    let curseur = 0;
    for (const [debut, fin] of surlignes) {
        if (debut < curseur) continue;
        if (debut > curseur) morceaux.push({ texte: caracteres.slice(curseur, debut).join(""), surligne: false });
        morceaux.push({ texte: caracteres.slice(debut, fin).join(""), surligne: true });
        curseur = fin;
    }
    if (curseur < caracteres.length) morceaux.push({ texte: caracteres.slice(curseur).join(""), surligne: false });
    return morceaux;
}
