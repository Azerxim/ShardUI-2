import { useEffect, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import Fenetre from "@/components/ui/Fenetre";
import Choix from "@/components/ui/Choix";
import CaseItem from "@/components/scoreRp/CaseItem";
import { declarerBatiment, getCommerces, getReligions, modifierBatiment, simulerBatiment, supprimerBatiment } from "@/services/api";
import { ORDRE_CATEGORIES, iconeBatiment, itemsRecevables, labelItem, nombreScore, pointsTexte } from "@/config/scoreRp";
import { apparenceItem } from "@/config/itemsScore";
import { catalogueActif, itemsProduits, produitsPossibles, producteurs, sansAccents } from "@/utils/scoreVille";
import { messageErreur } from "@/utils/alerteErreur";
import { getSessionUser } from "@/services/session";

// ===== Déclarer, régler ou supprimer un bâtiment =====
// Une seule fenêtre : d'abord le type (catalogue), puis tout ce qui se règle sur ce type : ce qu'il produit ou reçoit,
// sa religion, ses animaux, le commerce exploitant, son nom. « Effet immédiat » montre, avant d'enregistrer, ce que
// deviennent le score, l'inventaire et les autres bâtiments (simulation de l'API, qui n'écrit rien) ; ce que l'API
// refuserait s'affiche dans le pied et bloque la validation. Tout s'enregistre en une fois.
// Montée à l'ouverture (clé changée à chaque fois). onEnregistre(score de la ville recalculé, message).

const memesNombres = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].every((cle) => (a[cle] ?? 0) === (b[cle] ?? 0));
const compter = (liste) => liste.reduce((c, i) => ({ ...c, [i]: (c[i] ?? 0) + 1 }), {});
const minuscule = (texte) => texte.charAt(0).toLocaleLowerCase("fr") + texte.slice(1);

function Compteur({ label, valeur, plusBloque, onChange }) {
    return (
        <span className="flex items-center shrink-0">
            <button type="button" className="btn btn-square h-11 w-11 text-xl" disabled={valeur <= 0} onClick={() => onChange(valeur - 1)} aria-label={`${label} : un de moins`}>−</button>
            <span className="w-9 text-center font-bold text-lg tabular-nums" data-compteur={label}>{valeur}</span>
            <button type="button" className="btn btn-square h-11 w-11 text-xl" disabled={plusBloque} onClick={() => onChange(valeur + 1)} aria-label={`${label} : un de plus`}>+</button>
        </span>
    );
}

// ----- Première étape : le type -----

function resumeCourt(type, catalogue) {
    if (type.categorie === "source" || type.categorie === "bonus") {
        const labels = itemsProduits(catalogue, type).map((i) => labelItem(catalogue, i).toLowerCase());
        return labels.length > 3 ? `${labels.slice(0, 3).join(", ")}…` : labels.join(", ");
    }
    const points = pointsTexte(type.points);
    if (points !== "aucun point") return `+${points}${type.emplacements ? `, reçoit ${type.emplacements} item${type.emplacements > 1 ? "s" : ""}` : ""}`;
    if (type.sans_source && type.item) return `Produit 1 ${labelItem(catalogue, type.item).toLowerCase()}`;
    return type.effet ?? "";
}

function Catalogue({ catalogue, donnees, onChoisir }) {
    const [recherche, setRecherche] = useState("");
    const [categorie, setCategorie] = useState("");
    const batis = new Set(donnees.batiments.map((b) => b.type));
    const bati = (type) => type.limite === "ville" && batis.has(type.type);
    // Ce qui vous manque : ce qui produit les items en manque
    const manquants = (donnees.inventaire?.items ?? []).filter((i) => i.manque > 0);
    const utiles = [];
    for (const { item, label } of manquants) {
        const type = producteurs(catalogue, item).find((t) => !bati(t));
        const deja = utiles.find((u) => u.type.type === type?.type);
        if (deja) deja.labels.push(label.toLowerCase());
        else if (type) utiles.push({ type, item, labels: [label.toLowerCase()] });
    }
    const cherche = sansAccents(recherche.trim());
    const correspond = (type) => !cherche || sansAccents([type.label, ...itemsProduits(catalogue, type).map((i) => labelItem(catalogue, i))].join(" ")).includes(cherche);
    const groupes = ORDRE_CATEGORIES
        .filter((c) => cherche || !categorie || c === categorie)
        .map((c) => ({ categorie: c, types: catalogue.batiments.filter((t) => t.categorie === c && correspond(t)) }))
        .filter(({ types }) => types.length);

    const tuile = (type, { aide, item = null, suggestion = false }) => (
        <button key={`${suggestion ? "utile-" : ""}${type.type}`} type="button" className="choix choix-tuile text-left" disabled={bati(type)} onClick={() => onChoisir(type.type, item)}
            data-type={suggestion ? undefined : type.type} data-utile={suggestion ? type.type : undefined}>
            <FontAwesomeIcon icon={iconeBatiment(type.type, type.categorie)} className="choix-icone" fixedWidth />
            <span className="choix-texte">
                <span className="choix-label">{type.label}</span>
                <span className="choix-aide">{bati(type) ? "Déjà bâti" : aide}</span>
            </span>
        </button>
    );

    return (
        <>
            <label className="input w-full shrink-0">
                <FontAwesomeIcon icon="fa-solid fa-magnifying-glass" className="opacity-60" />
                <input type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Un bâtiment, ou un item : pain, armes…" aria-label="Chercher un bâtiment ou un item" />
            </label>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Catégories">
                {["", ...ORDRE_CATEGORIES.filter((c) => catalogue.batiments.some((t) => t.categorie === c))].map((c) => (
                    <button key={c || "-"} type="button" aria-pressed={categorie === c} onClick={() => { setCategorie(c); setRecherche(""); }} className={`btn btn-sm rounded-full ${categorie === c ? "btn-neutral" : "btn-ghost bg-base-200"}`}>
                        {c ? catalogue.categories[c] : "Tous"}
                    </button>
                ))}
            </div>
            {utiles.length && !cherche && !categorie ? (
                <div className="flex flex-col gap-2">
                    <h4 className="font-bold">Ce qui vous manque</h4>
                    <div className="catalogue-types">{utiles.slice(0, 6).map(({ type, item, labels }) => tuile(type, { aide: `Donnerait : ${labels.join(", ")}`, item, suggestion: true }))}</div>
                </div>
            ) : null}
            <div role="group" aria-label="Type de bâtiment" className="flex flex-col gap-4">
                {groupes.map(({ categorie: c, types }) => (
                    <div key={c} className="flex flex-col gap-2">
                        <h4 className="font-bold">{catalogue.categories[c]}</h4>
                        <div className="catalogue-types">{types.map((t) => tuile(t, { aide: resumeCourt(t, catalogue) }))}</div>
                    </div>
                ))}
                {groupes.length === 0 ? <p className="italic opacity-70">Aucun bâtiment ne correspond à « {recherche.trim()} ».</p> : null}
            </div>
        </>
    );
}

// ----- Deuxième étape : les réglages -----

function Production({ type, catalogue, quantites, dispo, onChange }) {
    const maximum = type.production_max ?? catalogue.constantes.production_max;
    const total = Object.values(quantites).reduce((t, n) => t + n, 0);
    const besoins = {};
    for (const r of type.recettes) for (const [ing, n] of Object.entries(r.entrees)) besoins[ing] = (besoins[ing] ?? 0) + n * (quantites[r.item] ?? 0);
    const disponible = (ing) => ing.split("|").reduce((t, i) => t + (dispo[i] ?? 0), 0);
    const regles = Object.fromEntries([...catalogue.items_finis, ...(catalogue.items_complexes ?? [])].map((i) => [i.item, i]));
    const cases = type.recettes.flatMap((r) => Array(quantites[r.item] ?? 0).fill(r.item));
    return (
        <fieldset className="flex flex-col gap-2 min-w-0">
            <legend className="font-bold mb-2">Production</legend>
            <span className="flex flex-wrap items-center gap-1.5">
                {Array.from({ length: maximum }, (_, i) => <CaseItem key={i} item={cases[i] ?? null} />)}
                <span className="opacity-70 ml-1">{total} sur {maximum}</span>
            </span>
            <ul>
                {type.recettes.map((r) => (
                    <li key={r.item} className="reglage-item" data-recette={r.item}>
                        <CaseItem item={r.item} />
                        <span className="flex-1 min-w-0 leading-snug">
                            <b>{labelItem(catalogue, r.item)}</b> <span className="text-sm opacity-70">+{regles[r.item]?.points} {regles[r.item]?.unite}</span>
                            <span className="flex flex-wrap gap-x-3 text-sm">
                                {Object.entries(r.entrees).map(([ing, n]) => {
                                    const manque = disponible(ing) < Math.max(n, quantites[r.item] ? besoins[ing] : 0);
                                    return <span key={ing} className={manque ? "text-error font-semibold" : "opacity-80"}>{n} {labelItem(catalogue, ing).toLowerCase()} ({disponible(ing)} disponible{disponible(ing) > 1 ? "s" : ""})</span>;
                                })}
                            </span>
                        </span>
                        <Compteur label={labelItem(catalogue, r.item)} valeur={quantites[r.item] ?? 0} plusBloque={total >= maximum} onChange={(n) => onChange({ ...quantites, [r.item]: n })} />
                    </li>
                ))}
            </ul>
        </fieldset>
    );
}

function Receptions({ type, catalogue, items, gardes, dispo, ordre, onChange }) {
    const places = type.emplacements ?? catalogue.constantes.emplacements_par_batiment;
    const compte = compter(items);
    // Ce qui est disponible d'abord ; l'ordre reste celui de l'ouverture, pour que rien ne bouge sous le doigt
    const recevables = useMemo(() => itemsRecevables(catalogue, type.type).filter((i) => i.actif !== false || gardes.includes(i.item))
        .sort((a, b) => Number((ordre[b.item] ?? 0) > 0) - Number((ordre[a.item] ?? 0) > 0) || b.points - a.points || a.label.localeCompare(b.label, "fr")), [catalogue, type.type, ordre, gardes]);
    if (!recevables.length) return null;
    const changer = (item, n) => {
        const autres = items.filter((i) => i !== item);
        // Un seul emplacement : le nouvel item prend la place de l'ancien
        onChange(places === 1 ? Array(Math.min(n, 1)).fill(item) : [...autres, ...Array(n).fill(item)]);
    };
    return (
        <fieldset className="flex flex-col gap-2 min-w-0">
            <legend className="font-bold mb-2">Items reçus</legend>
            <span className="flex flex-wrap items-center gap-1.5">
                {Array.from({ length: places }, (_, i) => <CaseItem key={i} item={items[i] ?? null} />)}
                <span className="opacity-70 ml-1">{items.length} sur {places}</span>
            </span>
            <ul>
                {recevables.map((i) => {
                    const n = compte[i.item] ?? 0;
                    const libre = dispo[i.item] ?? 0;
                    return (
                        <li key={i.item} className="reglage-item" data-reception={i.item}>
                            <CaseItem item={i.item} />
                            <span className={`flex-1 min-w-0 leading-snug ${!n && !libre ? "opacity-70" : ""}`}>
                                <b>{i.label}</b> <span className="text-sm opacity-80">+{i.points} {i.unite}</span>
                                <span className={`block text-sm ${n > libre ? "text-error font-semibold" : "opacity-80"}`}>{libre} disponible{libre > 1 ? "s" : ""}</span>
                            </span>
                            <Compteur label={i.label} valeur={n} plusBloque={places === 1 ? n >= 1 : items.length >= places} onChange={(v) => changer(i.item, v)} />
                        </li>
                    );
                })}
            </ul>
        </fieldset>
    );
}

function Effet({ effet, enCours, donnees }) {
    const { score } = donnees;
    const lignes = [["Habitants", "UC", score.UC], ["Soldats", "UM", score.UM_retenues], ["Religion", "UR", score.UR_total]];
    const avantApres = (avant, apres) => (
        <span className="tabular-nums whitespace-nowrap">{nombreScore(avant)} <span className="opacity-70" aria-label="devient">→</span> <b className={apres > avant ? "text-success" : apres < avant ? "text-error" : ""}>{nombreScore(apres)}</b></span>
    );
    const noms = (liste) => liste.map((b) => `« ${b.nom} »`).join(", ");
    return (
        <aside className="effet-batiment" aria-label="Effet immédiat" aria-busy={enCours}>
            <h4 className="font-bold">Effet immédiat</h4>
            <ul className="flex flex-col gap-1.5">
                {lignes.map(([label, unite, actuel]) => (
                    <li key={unite} data-effet={unite} className="flex justify-between gap-2"><span>{label} ({unite})</span>{avantApres(effet?.score[unite].avant ?? actuel, effet?.score[unite].apres ?? actuel)}</li>
                ))}
            </ul>
            {effet?.plafonne ? <p className="text-sm opacity-80">Soldats plafonnés à 75 % des habitants : {nombreScore(effet.UM_declarees)} déclarés.</p> : null}
            {effet?.inventaire.length ? (
                <div>
                    <h5 className="font-semibold pb-1">Libre dans l'inventaire</h5>
                    <ul className="flex flex-col gap-1.5">
                        {effet.inventaire.map((i) => <li key={i.item} data-effet-item={i.item} className="flex justify-between gap-2"><span>{i.label}</span>{avantApres(i.avant, i.apres)}</li>)}
                    </ul>
                </div>
            ) : null}
            {effet?.retablis.length ? <p className="text-sm"><FontAwesomeIcon icon="fa-solid fa-circle-check" className="text-success mr-1.5" />Ne manque plus de rien : {noms(effet.retablis)}</p> : null}
            {effet?.en_manque.length ? <p className="text-sm"><FontAwesomeIcon icon="fa-solid fa-triangle-exclamation" className="text-error mr-1.5" />Passe en manque : {noms(effet.en_manque)}</p> : null}
        </aside>
    );
}

export default function BatimentFenetre({ batiment = null, typeInitial = null, itemInitial = null, villeId, donnees, catalogue, onFermer, onEnregistre }) {
    const edition = Boolean(batiment);
    const quantitesDe = (b) => Object.fromEntries((b?.recettes ?? []).filter((r) => r.quantite > 0).map((r) => [r.item, r.quantite]));
    const [depart] = useState(() => ({
        item: Object.keys(batiment?.production ?? {})[0] ?? "",
        productions: quantitesDe(batiment),
        items: (batiment?.receptions ?? []).map((r) => r.item),
    }));
    const [typeCle, setTypeCle] = useState(batiment?.type ?? typeInitial ?? "");
    const [valeurs, setValeurs] = useState({
        nom: batiment && batiment.nom !== batiment.label ? batiment.nom : "",
        religion_id: batiment?.religion?.id ?? "",
        commerce_id: batiment?.commerce?.id ?? "",
        animaux: batiment?.animaux ?? {},
        interieur_remparts: Boolean(batiment?.interieur_remparts),
        item: batiment ? depart.item : (itemInitial ?? ""),
        productions: depart.productions,
        items: depart.items,
    });
    const [religions, setReligions] = useState(null);
    const [commerces, setCommerces] = useState(null);
    const [simulation, setSimulation] = useState(null);
    const [enCours, setEnCours] = useState(false);
    const [occupe, setOccupe] = useState(false);
    const [erreur, setErreur] = useState(null);
    const [suppression, setSuppression] = useState(false);

    const changer = (cle, valeur) => setValeurs((prev) => ({ ...prev, [cle]: valeur }));
    // Choix ouverts aux joueurs, plus ce que ce bâtiment produit ou reçoit déjà (désactivé depuis par un administrateur)
    const choix = useMemo(() => catalogueActif(catalogue), [catalogue]);
    const type = useMemo(() => {
        const entier = (edition ? catalogue : choix).batiments.find((t) => t.type === typeCle);
        return entier ? { ...entier, recettes: entier.recettes.filter((r) => r.actif !== false || depart.productions[r.item]) } : null;
    }, [catalogue, choix, edition, typeCle, depart]);
    const champs = type?.champs ?? [];
    const veutReligion = champs.includes("religion");
    const veutAnimaux = champs.includes("animaux");
    const estSource = type?.categorie === "source";
    const estAtelier = type?.categorie === "bonus";
    const recoit = Boolean(type?.emplacements);
    const remparts = donnees.batiments.some((b) => b.type === "remparts" && b.actif);

    const animaux = Object.fromEntries(Object.entries(valeurs.animaux).filter(([, n]) => n > 0));
    const ouverts = new Set(choix.items_bruts.map((i) => i.item));
    const possibles = estSource ? produitsPossibles(catalogue, type, veutAnimaux ? animaux : null).filter((i) => ouverts.has(i) || i === depart.item) : [];
    const produit = possibles.includes(valeurs.item) ? valeurs.item : possibles[0] ?? "";

    useEffect(() => {
        if (!veutReligion || religions !== null) return;
        getReligions()
            .then((liste) => setReligions((liste || []).map((item) => item.religion).sort((a, b) => a.title.localeCompare(b.title, "fr"))))
            .catch(() => setReligions([]));
    }, [veutReligion, religions]);

    // Commerces qu'on peut choisir : ceux que l'on dirige, soi-même ou par leur commerce dirigeant (tous pour les
    // modérateurs RP et les administrateurs) ; même règle que l'API (_commerce_exploitant)
    useEffect(() => {
        if (!estSource || commerces !== null) return;
        const user = getSessionUser();
        getCommerces()
            .then((data) => {
                const liste = Array.isArray(data) ? data : [];
                const diriges = new Set(liste
                    .filter(({ members }) => (members ?? []).some((m) => m.user_id === user?.id && ["Fondateur", "Admin"].includes(m.role)))
                    .map(({ commerce }) => commerce.id));
                setCommerces(liste
                    .map(({ commerce }) => commerce)
                    .filter((c) => user?.is_admin || user?.is_moderateur || diriges.has(c.id)
                        || (c.is_commerce_dirigeant === false && diriges.has(c.dirigeant_commerce_id)))
                    .sort((a, b) => a.title.localeCompare(b.title, "fr")));
            })
            .catch(() => setCommerces([]));
    }, [estSource, commerces]);
    // Celui déjà choisi reste proposé, même s'il manque à la liste
    const choixCommerces = [
        ...(batiment?.commerce && !(commerces ?? []).some((c) => c.id === batiment.commerce.id) ? [batiment.commerce] : []),
        ...(commerces ?? []),
    ];

    // Ce que la simulation et l'enregistrement ont en commun. À la modification, la production et les items reçus ne
    // partent que s'ils changent : un bâtiment déjà en manque garde le droit de changer de nom.
    const reglages = {};
    if (type) {
        if (veutReligion) reglages.religion_id = Number(valeurs.religion_id) || null;
        if (veutAnimaux) reglages.animaux = animaux;
        if (estSource && produit && (!edition || produit !== depart.item)) reglages.item = produit;
        if (estAtelier && !memesNombres(valeurs.productions, depart.productions)) reglages.productions = Object.fromEntries(Object.entries(valeurs.productions).filter(([, n]) => n > 0));
        if (recoit && !memesNombres(compter(valeurs.items), compter(depart.items))) reglages.items = valeurs.items;
    }
    const nom = valeurs.nom.trim();
    const attendReligion = veutReligion && !valeurs.religion_id;
    const demande = type && !attendReligion ? JSON.stringify({ ...(edition ? { batiment_id: batiment.id } : { ville_id: villeId, type: typeCle, nom }), ...reglages }) : null;

    useEffect(() => {
        if (!demande) return undefined;
        let actif = true;
        const minuteur = setTimeout(() => {
            setEnCours(true);
            simulerBatiment(JSON.parse(demande))
                .then((resultat) => { if (actif) setSimulation(resultat); })
                // Sans simulation, on peut encore enregistrer : l'API vérifie de toute façon
                .catch(() => { if (actif) setSimulation(null); })
                .finally(() => { if (actif) setEnCours(false); });
        }, 200);
        return () => { actif = false; clearTimeout(minuteur); };
    }, [demande]);
    const effet = demande ? simulation : null;

    const libres = useMemo(() => Object.fromEntries((donnees.inventaire?.items ?? []).map((i) => [i.item, i.libre])), [donnees]);
    const ordre = useMemo(() => {
        const servis = compter((batiment?.receptions ?? []).map((r) => r.item));
        return Object.fromEntries([...new Set([...Object.keys(libres), ...Object.keys(servis)])].map((i) => [i, (libres[i] ?? 0) + (servis[i] ?? 0)]));
    }, [libres, batiment]);
    const dispo = effet?.disponibles ?? ordre;

    const envoyer = async (appel, message, echec) => {
        setOccupe(true);
        setErreur(null);
        try {
            onEnregistre(await appel(), message);
        } catch (error) {
            // Dans la fenêtre, qui reste ouverte avec ce qui a été saisi
            setErreur(`${echec} : ${messageErreur(error)}`);
            setOccupe(false);
        }
    };
    const enregistrer = (event) => {
        event.preventDefault();
        if (!type || attendReligion || effet?.refus || occupe) return;
        const corps = { nom, ...reglages };
        // Envoyé seulement s'il change : un commerce privé, que l'on ne voit pas, n'est pas retiré par mégarde
        if (estSource && String(valeurs.commerce_id) !== String(batiment?.commerce?.id ?? "")) corps.commerce_id = Number(valeurs.commerce_id) || null;
        if (remparts) corps.interieur_remparts = valeurs.interieur_remparts;
        if (edition) envoyer(() => modifierBatiment(batiment.id, corps), `« ${nom || type.label} » : enregistré`, "Modification impossible");
        else envoyer(() => declarerBatiment({ ...corps, ville_id: villeId, type: typeCle }), `« ${nom || type.label} » : déclaré`, "Déclaration impossible");
    };

    if (!type) {
        return (
            <Fenetre ouverte onFermer={onFermer} titre="Déclarer un bâtiment" sousTitre="Choisissez son type ; ses réglages viennent ensuite." icone="fa-solid fa-plus"
                taille="tres-large" fondFerme={false} pied={<button type="button" className="btn" onClick={onFermer}>Annuler</button>}>
                <Catalogue catalogue={choix} donnees={donnees} onChoisir={(cle, item) => { setTypeCle(cle); if (item) changer("item", item); }} />
            </Fenetre>
        );
    }

    const limite = { ville: "Un seul par ville.", civilisation: "Un seul par civilisation.", port: "Un par port de la ville." }[type.limite];
    const sousTitre = [
        edition && batiment.nom !== batiment.label ? `${type.label}.` : null,
        pointsTexte(type.points) !== "aucun point" ? `Rapporte ${pointsTexte(type.points)}.` : null,
        type.cout_civil ? `${type.cout_civil > 1 ? `${type.cout_civil} habitants y travaillent` : "Un habitant y travaille"} : −${type.cout_civil} UC.` : null,
        type.effet, limite,
    ].filter(Boolean).join(" ");
    const refus = attendReligion ? "Choisissez la religion du bâtiment." : effet?.refus;

    const pied = suppression ? (
        <>
            <p className="flex-1 basis-60 min-w-0" role="alert">Supprimer « {batiment.nom} » ? Ce qu'il produisait quitte l'inventaire, ce qu'il prenait y revient.</p>
            <button type="button" className="btn" disabled={occupe} onClick={() => setSuppression(false)}>Garder</button>
            <button type="button" className="btn btn-error" disabled={occupe} onClick={() => envoyer(() => supprimerBatiment(batiment.id), `« ${batiment.nom} » : supprimé`, "Suppression impossible")}>
                {occupe ? <span className="loading loading-spinner loading-xs"></span> : null}Supprimer le bâtiment
            </button>
        </>
    ) : (
        <>
            {refus ? <p role="status" className="basis-full text-error font-semibold break-words">{refus}</p> : null}
            {edition
                ? <button type="button" className="btn btn-ghost text-error fenetre-pied-gauche" onClick={() => setSuppression(true)}>Supprimer</button>
                : <button type="button" className="btn btn-ghost fenetre-pied-gauche" onClick={() => { setErreur(null); setTypeCle(""); setValeurs((prev) => ({ ...prev, item: "", productions: {}, items: [] })); }}><FontAwesomeIcon icon="fa-solid fa-arrow-left" />Autre type</button>}
            <button type="button" className="btn" onClick={onFermer}>Annuler</button>
            <button type="submit" className="btn btn-primary" disabled={occupe || Boolean(refus)}>
                {occupe ? <span className="loading loading-spinner loading-xs"></span> : null}{edition ? "Enregistrer" : "Déclarer"}
            </button>
        </>
    );

    return (
        <Fenetre ouverte onFermer={onFermer} titre={edition ? batiment.nom : `Déclarer : ${minuscule(type.label)}`} sousTitre={sousTitre} icone={iconeBatiment(type.type, type.categorie)}
            ton={suppression ? "danger" : "normal"} taille="tres-large" erreur={erreur} onSubmit={enregistrer} pied={pied}>
            <div className="reglages-batiment">
                <div className="flex flex-col gap-6 min-w-0">
                    {veutReligion ? (
                        <fieldset>
                            <legend className="font-bold mb-2">Religion</legend>
                            {religions === null ? <p className="italic opacity-70">Chargement…</p> : (
                                <Choix label="Religion du bâtiment" name="religion-batiment" value={valeurs.religion_id} required onChange={(v) => changer("religion_id", v)}
                                    options={religions.map((r) => ({ value: r.id, label: r.title, icone: r.icon || "fa-solid fa-place-of-worship", couleur: r.color || null }))} />
                            )}
                            <p className="text-sm opacity-70 mt-1.5">Les UR du bâtiment vont à cette religion.</p>
                        </fieldset>
                    ) : null}

                    {veutAnimaux ? (
                        <fieldset>
                            <legend className="font-bold mb-2">Animaux</legend>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {catalogue.especes.map((espece) => (
                                    <label key={espece.espece} className="flex flex-col gap-1">
                                        <span className="text-sm">{espece.label}</span>
                                        <input type="number" min={0} inputMode="numeric" className="input w-full" value={valeurs.animaux[espece.espece] ?? ""} aria-label={`Nombre de ${espece.label.toLowerCase()}`}
                                            onChange={(e) => changer("animaux", { ...valeurs.animaux, [espece.espece]: e.target.value === "" ? "" : Math.max(0, Number.parseInt(e.target.value, 10) || 0) })} />
                                    </label>
                                ))}
                            </div>
                            <p className="text-sm opacity-70 mt-1.5">Une espèce compte à partir de {catalogue.constantes.animaux_min} animaux ; elle décide de ce que le pâturage peut produire.</p>
                        </fieldset>
                    ) : null}

                    {estSource && possibles.length ? (
                        <fieldset>
                            <legend className="font-bold mb-2">Production</legend>
                            <Choix label="Item produit" name="produit-batiment" champ="produit" forme="boutons" required value={produit} onChange={(v) => changer("item", v)}
                                options={possibles.map((i) => ({ value: i, label: labelItem(catalogue, i), icone: apparenceItem(i).icone, teinte: apparenceItem(i).couleur }))} />
                            <p className="text-sm opacity-70 mt-1.5">{type.places ?? catalogue.constantes.places_par_source} items d'un seul type, versés dans l'inventaire.</p>
                        </fieldset>
                    ) : null}

                    {estAtelier ? <Production type={type} catalogue={catalogue} quantites={valeurs.productions} dispo={dispo} onChange={(v) => changer("productions", v)} /> : null}
                    {recoit ? <Receptions type={type} catalogue={catalogue} items={valeurs.items} gardes={depart.items} dispo={dispo} ordre={ordre} onChange={(v) => changer("items", v)} /> : null}

                    {type.sans_source && type.item ? (
                        <p className="flex items-center gap-3"><CaseItem item={type.item} nombre={1} /><span>Produit 1 {labelItem(catalogue, type.item).toLowerCase()} pour l'inventaire, sans source.</span></p>
                    ) : null}

                    {estSource ? (
                        <fieldset>
                            <legend className="font-bold mb-2">Commerce exploitant <span className="font-normal opacity-70">(facultatif)</span></legend>
                            {commerces === null ? <p className="italic opacity-70">Chargement…</p> : choixCommerces.length === 0 ? <p className="opacity-70">Vous ne dirigez aucun commerce.</p> : (
                                <Choix label="Commerce exploitant" name="commerce-batiment" value={valeurs.commerce_id} onChange={(v) => changer("commerce_id", v)}
                                    options={choixCommerces.map((c) => ({ value: c.id, label: c.title, icone: "fa-solid fa-shop" }))} />
                            )}
                            <p className="text-sm opacity-70 mt-1.5">Un commerce que vous dirigez, sur la fiche duquel la source s'affichera. Le score ne change pas.</p>
                        </fieldset>
                    ) : null}

                    {remparts && type.type !== "remparts" ? (
                        <label className="flex items-center gap-3 cursor-pointer">
                            <input type="checkbox" className="checkbox" checked={valeurs.interieur_remparts} onChange={(e) => changer("interieur_remparts", e.target.checked)} />
                            <span>À l'intérieur des remparts <span className="opacity-70 text-sm">(ne peut pas être occupé tant qu'ils tiennent)</span></span>
                        </label>
                    ) : null}

                    <fieldset>
                        <legend className="font-bold mb-2">Nom <span className="font-normal opacity-70">(facultatif)</span></legend>
                        <input type="text" className="input w-full" value={valeurs.nom} maxLength={100} placeholder={type.label} onChange={(e) => changer("nom", e.target.value)} aria-label="Nom du bâtiment" />
                    </fieldset>
                </div>
                <Effet effet={effet} enCours={enCours} donnees={donnees} />
            </div>
        </Fenetre>
    );
}
