// ===== Livres en jeu (Minecraft 1.20.5 et plus) =====
// - Du site vers le jeu : le texte d'un chapitre (ou du livre) devient les pages d'un livre écrit, puis une commande
//   /give à lancer depuis la console ou un bloc de commande (trop longue pour le tchat, limité à 256 caractères).
// - Du jeu vers le site : on colle la sortie de /data get entity @s SelectedItem (livre en main), une commande /give,
//   ou simplement le texte des pages ; on obtient le titre, l'auteur et les pages.
// Limites du jeu : 100 pages par livre, titre de 32 caractères ; une page affiche 14 lignes de 114 pixels. La largeur
// des caractères est estimée (police par défaut) : on garde une marge pour que le jeu ne coupe aucun texte.

export const PAGES_MAX = 100;
export const TITRE_MAX = 32;
// Bloc de commande : 32 767 caractères au plus
export const COMMANDE_MAX = 32000;
const LIGNES_PAR_PAGE = 13;
const LARGEUR_LIGNE = 110;

export const FORMATS = {
    recent: { label: "1.21.5 et plus", aide: "Pages en texte simple (format des composants depuis la 1.21.5)." },
    ancien: { label: "1.20.5 à 1.21.4", aide: "Pages en JSON, comme avant la 1.21.5." },
};

// Largeur en pixels (espacement compris) des caractères de la police par défaut ; 6 pour les autres
const LARGEURS = new Map([
    ...[..."!,.:;|i'`"].map((c) => [c, 2]),
    ...[..."l"].map((c) => [c, 3]),
    ...[..."It[] "].map((c) => [c, 4]),
    ...[...'fk<>(){}"*'].map((c) => [c, 5]),
    ...[..."@~"].map((c) => [c, 7]),
]);
const largeur = (texte) => [...texte].reduce((total, c) => total + (LARGEURS.get(c) ?? 6), 0);

// Markdown → texte brut (titres, gras, liens, images, citations, listes)
export function texteBrut(markdown) {
    return String(markdown || "")
        .replace(/\r\n?/g, "\n")
        .replace(/```[\s\S]*?```/g, (bloc) => bloc.replace(/```\w*\n?/g, ""))
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/^\s{0,3}#{1,6}\s+/gm, "")
        .replace(/^\s{0,3}>\s?/gm, "")
        .replace(/^\s*[-*+]\s+/gm, "• ")
        .replace(/(\*\*|__)(.+?)\1/g, "$2")
        .replace(/(\*|_)(\S(?:.*?\S)?)\1/g, "$2")
        .replace(/~~(.+?)~~/g, "$1")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/^\s*([-*_]\s*){3,}$/gm, "")
        .replace(/§./g, "")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

// Lignes d'un paragraphe telles que le jeu les coupe (mots entiers ; un mot trop long est coupé)
function couper(paragraphe) {
    const lignes = [];
    let ligne = "";
    for (const mot of paragraphe.split(/ +/).filter(Boolean)) {
        const essai = ligne ? `${ligne} ${mot}` : mot;
        if (largeur(essai) <= LARGEUR_LIGNE) {
            ligne = essai;
            continue;
        }
        if (ligne) lignes.push(ligne);
        let reste = mot;
        while (largeur(reste) > LARGEUR_LIGNE) {
            let n = reste.length;
            while (n > 1 && largeur(reste.slice(0, n)) > LARGEUR_LIGNE) n -= 1;
            lignes.push(reste.slice(0, n));
            reste = reste.slice(n);
        }
        ligne = reste;
    }
    lignes.push(ligne);
    return lignes;
}

// Pages d'un texte brut : les paragraphes se suivent, séparés d'une ligne vide (sauf en haut d'une page)
export function paginer(texte) {
    const pages = [];
    let page = [];
    const finir = () => {
        while (page.length && page[page.length - 1].texte === "") page.pop();
        if (page.length) pages.push(page);
        page = [];
    };
    const paragraphes = String(texte || "").split("\n");
    for (const paragraphe of paragraphes) {
        // Chaque ligne : { texte, debut } (debut : première ligne d'un paragraphe ; texte vide : ligne vide)
        const lignes = paragraphe.trim() === "" ? [{ texte: "", debut: true }] : couper(paragraphe.trim()).map((texte, n) => ({ texte, debut: n === 0 }));
        for (const ligne of lignes) {
            if (page.length >= LIGNES_PAR_PAGE) finir();
            if (ligne.texte === "" && page.length === 0) continue;
            page.push(ligne);
        }
    }
    finir();
    // Le jeu recoupe lui-même les lignes : on ne garde que les retours à la ligne des paragraphes
    return pages.map((lignes) => regrouper(lignes));
}

// Lignes d'une page → texte : les lignes coupées d'un même paragraphe se rejoignent par une espace, chaque paragraphe
// (et chaque ligne vide) commence une nouvelle ligne
function regrouper(lignes) {
    return lignes.map((ligne, n) => {
        if (n === 0) return ligne.texte;
        return ligne.debut ? `\n${ligne.texte}` : ` ${ligne.texte}`;
    }).join("");
}

const titreCourt = (titre, suffixe = "") => {
    const place = TITRE_MAX - suffixe.length;
    const base = String(titre || "Sans titre").trim();
    return `${base.length > place ? `${base.slice(0, Math.max(1, place - 1)).trimEnd()}…` : base}${suffixe}`;
};

const chaineSnbt = (texte) => `"${String(texte).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n")}"`;
// Avant la 1.21.5 : une chaîne SNBT n'échappe que \ et le guillemet ; la page est un texte JSON
const chaineSnbtAncienne = (texte) => `"${String(texte).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
const pageAncienne = (texte) => `'${JSON.stringify({ text: texte }).replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;

function commande(titre, auteur, pages, format) {
    const contenu = format === "ancien"
        ? `{title:${chaineSnbtAncienne(titre)},author:${chaineSnbtAncienne(auteur)},pages:[${pages.map(pageAncienne).join(",")}]}`
        : `{title:${chaineSnbt(titre)},author:${chaineSnbt(auteur)},pages:[${pages.map(chaineSnbt).join(",")}]}`;
    return `give @p minecraft:written_book[minecraft:written_book_content=${contenu}] 1`;
}

const ROMAINS = [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
const romainCourt = (n) => ROMAINS.reduce((texte, [valeur, lettres]) => {
    let reste = texte.reste;
    let suite = texte.suite;
    while (reste >= valeur) { suite += lettres; reste -= valeur; }
    return { reste, suite };
}, { reste: n, suite: "" }).suite;

// Livres prêts à donner : { titre, pages, commande }[] ; au-delà de 100 pages (ou d'une commande trop longue), le
// texte est réparti en tomes « Titre (I) », « Titre (II) »…
export function livresEnJeu({ titre, auteur, texte, format = "recent" }) {
    const pages = paginer(texteBrut(texte));
    if (!pages.length) return [];
    const tomes = [];
    let tome = [];
    const auteurCourt = String(auteur || "Inconnu").trim().slice(0, 64) || "Inconnu";
    for (const page of pages) {
        const essai = [...tome, page];
        if (tome.length && (essai.length > PAGES_MAX || commande(titre, auteurCourt, essai, format).length > COMMANDE_MAX)) {
            tomes.push(tome);
            tome = [page];
        } else {
            tome = essai;
        }
    }
    if (tome.length) tomes.push(tome);
    return tomes.map((pagesTome, index) => {
        const titreTome = tomes.length > 1 ? titreCourt(titre, ` (${romainCourt(index + 1)})`) : titreCourt(titre);
        return { titre: titreTome, pages: pagesTome, commande: commande(titreTome, auteurCourt, pagesTome, format) };
    });
}

// ===== Lecture d'un livre copié depuis le jeu =====

// SNBT (format des données du jeu) → valeurs JavaScript ; nombres et tableaux typés gardés en nombres
function lireSnbt(source, depart) {
    let i = depart;
    const espaces = () => { while (i < source.length && /\s/.test(source[i])) i += 1; };
    const erreur = (message) => { throw new Error(`${message} (caractère ${i + 1})`); };
    const chaine = () => {
        const guillemet = source[i];
        i += 1;
        let texte = "";
        while (i < source.length && source[i] !== guillemet) {
            if (source[i] === "\\") {
                const suivant = source[i + 1];
                const echappes = { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", s: " " };
                if (suivant === "u") { texte += String.fromCharCode(parseInt(source.slice(i + 2, i + 6), 16)); i += 6; continue; }
                texte += echappes[suivant] ?? suivant;
                i += 2;
                continue;
            }
            texte += source[i];
            i += 1;
        }
        if (source[i] !== guillemet) erreur("Texte non fermé");
        i += 1;
        return texte;
    };
    // Mot sans guillemets ; une clé s'arrête au « : » (une valeur peut en contenir : minecraft:written_book)
    const nu = (cle = false) => {
        const debut = i;
        const permis = cle ? /[A-Za-z0-9_\-.+]/ : /[A-Za-z0-9_\-.+:]/;
        while (i < source.length && permis.test(source[i])) i += 1;
        if (debut === i) erreur("Valeur attendue");
        const mot = source.slice(debut, i);
        if (/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?[bslfdBSLFD]?$/.test(mot)) return Number(mot.replace(/[bslfdBSLFD]$/, ""));
        if (mot === "true") return true;
        if (mot === "false") return false;
        return mot;
    };
    const valeur = () => {
        espaces();
        const c = source[i];
        if (c === "{") {
            i += 1;
            const objet = {};
            espaces();
            if (source[i] === "}") { i += 1; return objet; }
            for (;;) {
                espaces();
                const cle = source[i] === '"' || source[i] === "'" ? chaine() : nu(true);
                espaces();
                if (source[i] !== ":") erreur("« : » attendu");
                i += 1;
                objet[String(cle)] = valeur();
                espaces();
                if (source[i] === ",") { i += 1; continue; }
                if (source[i] === "}") { i += 1; return objet; }
                erreur("« , » ou « } » attendu");
            }
        }
        if (c === "[") {
            i += 1;
            espaces();
            if (/[BIL]/.test(source[i]) && source[i + 1] === ";") i += 2;
            const liste = [];
            espaces();
            if (source[i] === "]") { i += 1; return liste; }
            for (;;) {
                liste.push(valeur());
                espaces();
                if (source[i] === ",") { i += 1; continue; }
                if (source[i] === "]") { i += 1; return liste; }
                erreur("« , » ou « ] » attendu");
            }
        }
        if (c === '"' || c === "'") return chaine();
        return nu();
    };
    return valeur();
}

// Texte d'un composant de texte : chaîne (éventuellement du JSON), { text, extra }, liste, ou { raw } d'un livre
function texteComposant(composant) {
    if (composant == null) return "";
    if (typeof composant === "string") {
        const nette = composant.trim();
        if ((nette.startsWith("{") && nette.endsWith("}")) || (nette.startsWith("[") && nette.endsWith("]")) || (nette.startsWith('"') && nette.endsWith('"'))) {
            try {
                return texteComposant(JSON.parse(nette));
            } catch {
                // Pas du JSON : le texte tel quel
            }
        }
        return composant;
    }
    if (typeof composant === "number" || typeof composant === "boolean") return String(composant);
    if (Array.isArray(composant)) return composant.map(texteComposant).join("");
    if ("raw" in composant) return texteComposant(composant.raw);
    const extra = Array.isArray(composant.extra) ? composant.extra.map(texteComposant).join("") : "";
    return `${composant.text ?? composant[""] ?? ""}${extra}`;
}

// Contenu d'un livre dans les données lues : written_book_content / writable_book_content (1.20.5+), ou les anciens
// tags (pages, title, author)
function trouverLivre(donnees) {
    if (!donnees || typeof donnees !== "object") return null;
    for (const cle of ["minecraft:written_book_content", "written_book_content", "minecraft:writable_book_content", "writable_book_content"]) {
        if (donnees[cle]?.pages) return donnees[cle];
    }
    if (Array.isArray(donnees.pages)) return donnees;
    for (const valeur of Object.values(donnees)) {
        const trouve = typeof valeur === "object" ? trouverLivre(valeur) : null;
        if (trouve) return trouve;
    }
    return null;
}

const nettoyer = (texte) => String(texte).replace(/§./g, "").replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").trim();

// Livre collé depuis le jeu → { titre, auteur, pages: [texte] } ; texte sans données du jeu : pages séparées par une
// ligne « --- » (ou une page unique)
export function lireLivreMinecraft(collage) {
    const source = String(collage || "").trim();
    if (!source) throw new Error("Collez le livre copié depuis le jeu.");
    const debut = source.indexOf("{");
    const ressembleDonnees = debut >= 0 && /pages\s*:/.test(source);
    if (ressembleDonnees) {
        let donnees;
        try {
            donnees = lireSnbt(source, debut);
        } catch (e) {
            throw new Error(`Les données du livre sont illisibles : ${e.message}.`, { cause: e });
        }
        const livre = trouverLivre(donnees);
        if (!livre) throw new Error("Aucun livre trouvé dans ces données : tenez le livre en main avant /data get entity @s SelectedItem.");
        const pages = livre.pages.map((page) => nettoyer(texteComposant(page))).filter(Boolean);
        if (!pages.length) throw new Error("Ce livre n'a aucune page écrite.");
        return { titre: nettoyer(texteComposant(livre.title)) || null, auteur: nettoyer(texteComposant(livre.author)) || null, pages };
    }
    const pages = source.split(/\n\s*-{3,}\s*\n/).map(nettoyer).filter(Boolean);
    return { titre: null, auteur: null, pages };
}

// Pages du jeu → Markdown d'un chapitre : une page par paragraphe (les retours à la ligne gardés)
export const pagesEnMarkdown = (pages) => pages.map((page) => page.replace(/\n/g, "  \n")).join("\n\n");
