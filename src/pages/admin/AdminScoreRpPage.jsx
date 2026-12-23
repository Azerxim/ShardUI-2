import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import Navbar from "@/components/layout/Navbar";
import TitleH1 from "@/components/ui/TitleH1";
import TitleH2 from "@/components/ui/TitleH2";
import Choix from "@/components/ui/Choix";
import Modale from "@/components/scoreRp/Modale";
import { getSessionUser } from "@/services/session";
import {
    activerItemScore, activerTypeBatiment, creerItemScore, creerTypeBatiment, getScoreCatalogueAdmin, modifierItemScore, modifierReglagesScoreRp, modifierTypeBatiment,
    retablirItemScore, retablirTypeBatiment, supprimerItemScore, supprimerTypeBatiment,
} from "@/services/api";
import { CATEGORIE_ICONES, ORDRE_CATEGORIES, iconeBatiment, labelItem, pointsTexte } from "@/config/scoreRp";
import { confirmer, toast } from "@/utils/fenetres";
import { alerteErreur, messageErreur } from "@/utils/alerteErreur";

// ===== Bâtiments du score RP (administrateurs) =====
// Le catalogue du code (Shard-API score_rp/catalogue.py) ajusté depuis le site : taux généraux (items d'une source,
// production d'un atelier, emplacements, habitants employés, points des items, délais d'alerte), bâtiments modifiés,
// ajoutés, retirés ou rétablis, productions (sources, espèces du pâturage, recettes des ateliers, spéciaux sans source)
// et items bruts, finis et complexes (score_rp/admin.py). Bâtiments et items s'activent et se désactivent ; un ajout
// commence désactivé. Les règles côté API : la catégorie d'un bâtiment et le genre
// d'un item ne changent pas ; un bâtiment déclaré dans une ville, ou nécessaire aux règles, ne se supprime pas ; un item
// d'origine, produit, pris par une recette ou déclaré dans une ville non plus ; baisser un taux ne supprime rien (ce qui ne peut plus être produit passe en manque).

const LIMITES = [
    { value: "", label: "Aucune" },
    { value: "ville", label: "Une par ville" },
    { value: "civilisation", label: "Une par civilisation" },
    { value: "port", label: "Une par port" },
];

// Items, du plus simple au plus travaillé : clé de la liste renvoyée par l'API, et textes de la section
const GENRES = [
    {
        genre: "brut", liste: "items_bruts", titre: "Items bruts", ajout: "Ajouter un item brut", icone: "fa-solid fa-wheat-awn", exemple: "Ex. Olive",
        aide: "Produits par les sources, et pris par les recettes des ateliers. Un item brut ne se donne pas à un bâtiment : il ne rapporte rien seul.",
    },
    {
        genre: "fini", liste: "items_finis", titre: "Items finis", ajout: "Ajouter un item fini", icone: "fa-solid fa-box", exemple: "Ex. Huile",
        aide: "Produits par un atelier avec des items bruts, ou sans source par un bâtiment spécial. Ils renforcent les bâtiments qui les reçoivent.",
    },
    {
        genre: "complexe", liste: "items_complexes", titre: "Items complexes", ajout: "Ajouter un item complexe", icone: "fa-solid fa-gem", exemple: "Ex. Festin",
        aide: "Produits par un atelier, avec un ingrédient de plus qu'un item fini. Ils rapportent davantage au bâtiment qui les reçoit.",
    },
];
// Catégories de bâtiments qui mettent des items dans l'inventaire
const PRODUCTRICES = ["source", "bonus", "special"];

const normaliser = (texte) => (texte || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const identifiant = (label) => normaliser(label).replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").replace(/^[0-9_]+/, "").slice(0, 40);
const entier = (valeur) => (valeur === "" || valeur === null || valeur === undefined ? null : Number.parseInt(valeur, 10));

function AccesRefuse({ texte, lien, label }) {
    return (
        <>
            <Navbar active="admin-score-rp" />
            <div className="text-center py-12 px-4">
                <p className="text-xl">{texte}</p>
                <Link to={lien} className="btn btn-primary mt-4">{label}</Link>
            </div>
        </>
    );
}

// Cases à cocher en pastilles : plusieurs items bruts possibles
function Pastilles({ label, options, valeurs, onChange }) {
    const basculer = (v) => onChange(valeurs.includes(v) ? valeurs.filter((x) => x !== v) : [...valeurs, v]);
    return (
        <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
            {options.map((opt) => (
                <label key={opt.value} className={`btn btn-sm ${valeurs.includes(opt.value) ? "btn-primary" : "btn-ghost bg-base-200"}`}>
                    <input type="checkbox" className="sr-only" checked={valeurs.includes(opt.value)} onChange={() => basculer(opt.value)} aria-label={opt.label} />
                    {opt.label}
                </label>
            ))}
        </div>
    );
}

function Nombre({ label, value, onChange, min = 0, max, placeholder, aide }) {
    return (
        <label className="flex flex-col gap-1">
            <span className="text-sm">{label}</span>
            <input type="number" className="input input-ghost bg-base-100 brightness-98 w-full" min={min} max={max} value={value ?? ""} placeholder={placeholder}
                onChange={(e) => onChange(e.target.value)} aria-label={label} />
            {aide ? <span className="text-xs opacity-60">{aide}</span> : null}
        </label>
    );
}

// Un ingrédient « a|b » : plusieurs items au choix
const SEPARATEUR = "|";
const versRecettes = (recettes) => Object.entries(recettes || {}).map(([item, besoins]) => ({
    item,
    ingredients: Object.entries(besoins).map(([cle, nombre]) => ({ items: cle.split(SEPARATEUR), nombre })),
}));
const depuisRecettes = (lignes) => Object.fromEntries(lignes.map((r) => [
    r.item,
    Object.fromEntries(r.ingredients.filter((i) => i.items.length).map((i) => [i.items.join(SEPARATEUR), entier(i.nombre)])),
]));

// Volet repliable, ouvert au départ si demandé, puis laissé à l'utilisateur
function Volet({ ouvert, titre, children }) {
    const [ouvre, setOuvre] = useState(ouvert);
    return (
        <details open={ouvre} onToggle={(e) => setOuvre(e.currentTarget.open)}>
            <summary className="text-xs cursor-pointer opacity-70">{titre}</summary>
            {children}
        </details>
    );
}

// Recettes d'un atelier : item produit et ses ingrédients (chacun un item, ou plusieurs au choix)
function Recettes({ recettes, onChange, donnees }) {
    const produits = [
        ...donnees.items_finis.filter((i) => !i.sans_source).map((i) => ({ value: i.item, label: i.label, groupe: "fini" })),
        ...(donnees.items_complexes ?? []).map((i) => ({ value: i.item, label: i.label, groupe: "complexe" })),
    ];
    const tous = [
        ...donnees.items_bruts.map((i) => ({ value: i.item, label: i.label, groupe: "Bruts" })),
        ...produits.map((i) => ({ ...i, groupe: i.groupe === "fini" ? "Finis" : "Complexes" })),
    ];
    const label = (cle) => tous.find((i) => i.value === cle)?.label ?? cle;
    const changer = (index, recette) => onChange(recettes.map((r, i) => (i === index ? recette : r)));
    const changerIngredient = (recette, index, j, ingredient) => changer(index, { ...recette, ingredients: recette.ingredients.map((x, k) => (k === j ? ingredient : x)) });

    return (
        <div className="flex flex-col gap-3">
            {recettes.map((recette, index) => (
                <div key={index} className="flex flex-col gap-2 bg-base-100 rounded-xl p-3" data-recette={index}>
                    <div className="flex items-center gap-2">
                        <span className="font-semibold flex-1">Recette {index + 1}{recette.item ? ` : ${label(recette.item)}` : ""}</span>
                        <button type="button" className="btn btn-sm btn-ghost btn-circle text-error" aria-label={`Retirer la recette ${index + 1}`}
                            onClick={() => onChange(recettes.filter((_, i) => i !== index))}>
                            <FontAwesomeIcon icon="fa-solid fa-trash" />
                        </button>
                    </div>
                    <span className="text-sm">Item produit</span>
                    <Choix label={`Item produit, recette ${index + 1}`} name={`recette-${index}`} required forme="catalogue"
                        groupes={{ fini: "Finis", complexe: "Complexes" }} value={recette.item} onChange={(v) => changer(index, { ...recette, item: v })}
                        options={produits.filter((p) => p.value === recette.item || !recettes.some((r) => r.item === p.value))} />
                    <span className="text-sm mt-1">Ingrédients pris dans l'inventaire</span>
                    {recette.ingredients.map((ingredient, j) => (
                        <div key={j} className="flex flex-col gap-1 border-l-2 border-base-300 pl-2">
                            <div className="flex items-end gap-2">
                                <span className="flex-1 text-sm break-words">
                                    {ingredient.items.length ? ingredient.items.map(label).join(" ou ") : <span className="italic opacity-60">Choisissez un item</span>}
                                </span>
                                <span className="w-24">
                                    <Nombre label={`Nombre, ingrédient ${j + 1}`} value={ingredient.nombre} min={1} max={donnees.taux_max}
                                        onChange={(v) => changerIngredient(recette, index, j, { ...ingredient, nombre: v })} />
                                </span>
                                <button type="button" className="btn btn-sm btn-ghost btn-circle" aria-label={`Retirer l'ingrédient ${j + 1}`}
                                    onClick={() => changer(index, { ...recette, ingredients: recette.ingredients.filter((_, k) => k !== j) })}>
                                    <FontAwesomeIcon icon="fa-solid fa-xmark" />
                                </button>
                            </div>
                            <Volet ouvert={!ingredient.items.length} titre="Items possibles (plusieurs : au choix)">
                                {["Bruts", "Finis", "Complexes"].map((groupe) => (
                                    <div key={groupe} className="mt-1">
                                        <span className="text-xs opacity-60">{groupe}</span>
                                        <Pastilles label={`${groupe}, ingrédient ${j + 1} de la recette ${index + 1}`}
                                            options={tous.filter((i) => i.groupe === groupe && i.value !== recette.item)} valeurs={ingredient.items}
                                            onChange={(v) => changerIngredient(recette, index, j, { ...ingredient, items: v })} />
                                    </div>
                                ))}
                            </Volet>
                        </div>
                    ))}
                    <button type="button" className="btn btn-sm btn-ghost self-start" disabled={recette.ingredients.length >= 4}
                        onClick={() => changer(index, { ...recette, ingredients: [...recette.ingredients, { items: [], nombre: 1 }] })}>
                        <FontAwesomeIcon icon="fa-solid fa-plus" /> Ajouter un ingrédient
                    </button>
                </div>
            ))}
            <button type="button" className="btn btn-sm self-start" disabled={recettes.length >= 6}
                onClick={() => onChange([...recettes, { item: "", ingredients: [{ items: [], nombre: 2 }] }])}>
                <FontAwesomeIcon icon="fa-solid fa-plus" /> Ajouter une recette
            </button>
        </div>
    );
}

// production : la fenêtre ouverte depuis « Productions » ne montre que ce que le bâtiment produit
function TypeModal({ ouverte, type, production = false, donnees, onFermer, onEnregistre }) {
    const creation = !type;
    const reduite = production && !creation;
    const reglage = (cle) => donnees.reglages.find((r) => r.cle === cle)?.valeur;
    const [valeurs, setValeurs] = useState(() => ({
        type: type?.type ?? "",
        label: type?.label ?? "",
        categorie: type?.categorie ?? "",
        points: { UC: type?.points?.UC ?? "", UM: type?.points?.UM ?? "", UR: type?.points?.UR ?? "" },
        limite: type?.limite ?? "",
        produit: type?.produit ?? [],
        especes: type?.especes ?? null,
        places: type?.places ?? "",
        recettes: versRecettes(type?.recettes),
        production_max: type?.production_max ?? "",
        emplacements: type?.emplacements ?? "",
        item: type?.item ?? "",
        effet: type?.effet ?? "",
    }));
    const [identifiantLibre, setIdentifiantLibre] = useState(false);
    const [occupe, setOccupe] = useState(false);
    const [erreur, setErreur] = useState(null);

    const changer = (cle, valeur) => setValeurs((prev) => ({ ...prev, [cle]: valeur }));
    const changerLabel = (label) => setValeurs((prev) => ({ ...prev, label, type: creation && !identifiantLibre ? identifiant(label) : prev.type }));
    const categorie = valeurs.categorie;
    const paturage = type?.champs?.includes("animaux");
    const bruts = donnees.items_bruts.map((i) => ({ value: i.item, label: i.label }));
    // Rangés par unité (catalogue à pastilles UC / UM / UR) : la liste reste courte
    const finis = donnees.items_finis.map((i) => ({ value: i.item, label: i.label, groupe: i.unite }));
    const groupesFinis = Object.fromEntries(donnees.unites.map((u) => [u, u]));
    const receveur = ["civil", "militaire", "religieux"].includes(categorie);

    const enregistrer = async () => {
        const corps = {
            label: valeurs.label,
            points: Object.fromEntries(Object.entries(valeurs.points).map(([u, v]) => [u, entier(v)]).filter(([, v]) => v)),
            limite: valeurs.limite || null,
            effet: valeurs.effet,
        };
        if (categorie === "source") Object.assign(corps, { produit: valeurs.produit, places: entier(valeurs.places), especes: valeurs.especes });
        if (categorie === "bonus") Object.assign(corps, { recettes: depuisRecettes(valeurs.recettes), production_max: entier(valeurs.production_max) });
        if (receveur) corps.emplacements = entier(valeurs.emplacements);
        if (categorie === "special") corps.item = valeurs.item || null;
        setOccupe(true);
        setErreur(null);
        try {
            onEnregistre(creation
                ? await creerTypeBatiment({ ...corps, type: valeurs.type, categorie })
                : await modifierTypeBatiment(type.type, corps), creation ? "Bâtiment ajouté, désactivé : activez-le quand il sera prêt" : reduite ? "Production modifiée" : "Bâtiment modifié");
        } catch (error) {
            setErreur(`${creation ? "Ajout impossible" : "Modification impossible"} : ${messageErreur(error)}`);
        } finally {
            setOccupe(false);
        }
    };

    const incomplet = !valeurs.label.trim() || (creation && (!valeurs.type || !categorie))
        || (categorie === "source" && !paturage && !valeurs.produit.length)
        || (paturage && Object.values(valeurs.especes ?? {}).some((items) => !items.length))
        || (categorie === "bonus" && (!valeurs.recettes.length || valeurs.recettes.some((r) => !r.item || !r.ingredients.length
            || r.ingredients.some((i) => !i.items.length || !(entier(i.nombre) >= 1)))));

    return (
        <Modale ouverte={ouverte} titre={creation ? (production ? "Ajouter un bâtiment producteur" : "Ajouter un bâtiment") : reduite ? `Production de « ${type.label} »` : `Modifier « ${type.label} »`} valider={creation ? "Ajouter" : "Enregistrer"}
            onFermer={onFermer} onValider={enregistrer} occupe={occupe} desactive={incomplet} large erreur={erreur}>
            {reduite ? null : <fieldset className="fieldset">
                <legend className="fieldset-legend">Nom</legend>
                <input type="text" className="input input-ghost bg-base-100 brightness-98 w-full" value={valeurs.label} maxLength={80}
                    onChange={(e) => changerLabel(e.target.value)} aria-label="Nom du type de bâtiment" placeholder="Ex. Moulin à eau" />
                {creation ? (
                    <label className="flex flex-col gap-1 mt-2">
                        <span className="text-sm">Identifiant</span>
                        <input type="text" className="input input-ghost input-sm bg-base-100 brightness-98 w-full font-mono" value={valeurs.type} maxLength={40}
                            onChange={(e) => { setIdentifiantLibre(true); changer("type", e.target.value); }} aria-label="Identifiant du type" />
                        <span className="text-xs opacity-60">Lettres minuscules sans accent, chiffres et _ ; ne change plus ensuite.</span>
                    </label>
                ) : <p className="label text-xs font-mono">{type.type}</p>}
            </fieldset>}

            {creation ? (
                <fieldset className="fieldset">
                    <legend className="fieldset-legend">Catégorie</legend>
                    <Choix label="Catégorie" name="categorie-type" required value={categorie} onChange={(v) => changer("categorie", v)}
                        options={donnees.categories_creables.filter((c) => !production || PRODUCTRICES.includes(c)).map((c) => ({ value: c, label: donnees.categories[c], icone: CATEGORIE_ICONES[c] }))} />
                    <p className="label text-xs">Ne change plus ensuite.</p>
                </fieldset>
            ) : null}

            {categorie ? (
                <>
                    {reduite ? null : <fieldset className="fieldset">
                        <legend className="fieldset-legend">Points</legend>
                        <div className="grid grid-cols-3 gap-2">
                            {donnees.unites.map((u) => (
                                <Nombre key={u} label={u} value={valeurs.points[u]} max={1000} placeholder="0"
                                    onChange={(v) => setValeurs((prev) => ({ ...prev, points: { ...prev.points, [u]: v } }))} />
                            ))}
                        </div>
                    </fieldset>}

                    {categorie === "source" ? (
                        <fieldset className="fieldset">
                            <legend className="fieldset-legend">Production</legend>
                            {paturage
                                ? donnees.especes.map((e) => (
                                    <div key={e.espece} className="flex flex-col gap-1 mb-1">
                                        <span className="text-sm">{e.label}</span>
                                        <Pastilles label={`Items bruts, ${e.label}`} options={bruts} valeurs={valeurs.especes?.[e.espece] ?? []}
                                            onChange={(v) => changer("especes", { ...valeurs.especes, [e.espece]: v })} />
                                    </div>
                                ))
                                : <Pastilles label="Items bruts produits" options={bruts} valeurs={valeurs.produit} onChange={(v) => changer("produit", v)} />}
                            <Nombre label="Items produits" value={valeurs.places} min={1} max={donnees.taux_max} onChange={(v) => changer("places", v)}
                                placeholder={`Taux général : ${reglage("places_par_source")}`} aide="Vide : le taux général. Items bruts, du type choisi par le joueur, que la source met dans l'inventaire." />
                        </fieldset>
                    ) : null}

                    {categorie === "bonus" ? (
                        <fieldset className="fieldset">
                            <legend className="fieldset-legend">Recettes</legend>
                            <Recettes recettes={valeurs.recettes} onChange={(v) => changer("recettes", v)} donnees={donnees} />
                            <Nombre label="Production au plus" value={valeurs.production_max} min={1} max={donnees.taux_max} onChange={(v) => changer("production_max", v)}
                                placeholder={`Taux général : ${reglage("production_max")}`} aide="Vide : le taux général. Items que l'atelier produit au plus, toutes recettes confondues." />
                        </fieldset>
                    ) : null}

                    {receveur ? (
                        <fieldset className="fieldset">
                            <legend className="fieldset-legend">Items reçus</legend>
                            <Nombre label="Emplacements" value={valeurs.emplacements} min={1} max={donnees.taux_max} onChange={(v) => changer("emplacements", v)}
                                placeholder={`Taux général : ${reglage("emplacements_par_batiment")}`} aide="Vide : le taux général. Items que le bâtiment reçoit au plus." />
                        </fieldset>
                    ) : null}

                    {categorie === "special" ? (
                        <fieldset className="fieldset">
                            <legend className="fieldset-legend">Item fini sans source</legend>
                            <Choix label="Item fini sans source" name="item-special" forme="catalogue" groupes={groupesFinis} value={valeurs.item} onChange={(v) => changer("item", v)} options={finis} vide="Aucun" />
                        </fieldset>
                    ) : null}

                    {reduite ? null : categorie !== "monument" ? (
                        <fieldset className="fieldset">
                            <legend className="fieldset-legend">Limite</legend>
                            <Choix label="Limite" name="limite-type" required value={valeurs.limite} onChange={(v) => changer("limite", v)} options={LIMITES} />
                        </fieldset>
                    ) : <p className="text-sm opacity-70">Un monument se construit une fois par civilisation.</p>}

                    {reduite ? null : <fieldset className="fieldset">
                        <legend className="fieldset-legend">Effet <span className="font-normal opacity-60">(facultatif)</span></legend>
                        <textarea className="textarea textarea-ghost bg-base-100 brightness-98 w-full" rows={2} maxLength={500} value={valeurs.effet}
                            onChange={(e) => changer("effet", e.target.value)} aria-label="Effet" placeholder="Ce qu'il fait en RP, affiché aux joueurs" />
                    </fieldset>}
                </>
            ) : null}
        </Modale>
    );
}

function Taux({ donnees, onEnregistre }) {
    const [valeurs, setValeurs] = useState(() => Object.fromEntries(donnees.reglages.map((r) => [r.cle, r.valeur])));
    const [occupe, setOccupe] = useState(false);
    const change = donnees.reglages.some((r) => entier(valeurs[r.cle]) !== r.valeur);
    const valide = donnees.reglages.every((r) => { const v = entier(valeurs[r.cle]); return v >= r.min && v <= r.max; });

    const enregistrer = async (event) => {
        event.preventDefault();
        setOccupe(true);
        try {
            onEnregistre(await modifierReglagesScoreRp(Object.fromEntries(Object.entries(valeurs).map(([c, v]) => [c, entier(v)]))), "Taux enregistrés");
        } catch (error) {
            alerteErreur("Taux non enregistrés", error);
        } finally {
            setOccupe(false);
        }
    };

    return (
        <form onSubmit={enregistrer} className="flex flex-col gap-3 bg-base-200 rounded-2xl p-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {donnees.reglages.map((r) => (
                    <Nombre key={r.cle} label={r.label} value={valeurs[r.cle]} min={r.min} max={r.max}
                        onChange={(v) => setValeurs((prev) => ({ ...prev, [r.cle]: v }))}
                        aide={`${r.aide}${r.valeur !== r.base ? ` Valeur d'origine : ${r.base}.` : ""}`} />
                ))}
            </div>
            <p className="text-xs opacity-70">
                Une source, un atelier ou un bâtiment qui reçoit des items peut avoir son propre taux, qui passe avant celui-ci. Baisser un taux ne supprime rien :
                ce qui ne peut plus être produit passe en manque, et c'est signalé aux joueurs.
            </p>
            <div className="flex justify-end gap-2">
                <button type="button" className="btn btn-ghost" disabled={!change || occupe}
                    onClick={() => setValeurs(Object.fromEntries(donnees.reglages.map((r) => [r.cle, r.valeur])))}>Annuler</button>
                <button type="submit" className="btn btn-primary" disabled={!change || !valide || occupe}>
                    {occupe ? <span className="loading loading-spinner loading-sm"></span> : null}
                    Enregistrer les taux
                </button>
            </div>
        </form>
    );
}

// « Pain ← 2 Blé », une ligne par recette
const recettesTexte = (donnees, type) => Object.entries(type.recettes ?? {})
    .map(([item, besoins]) => `${labelItem(donnees, item)} ← ${Object.entries(besoins).map(([c, n]) => `${n} ${labelItem(donnees, c)}`).join(" + ")}`);

// Ce qu'un bâtiment met dans l'inventaire : { lignes, quantite }
function productionDe(donnees, type) {
    const taux = (propre, cle) => (propre ? `${propre}` : `${donnees.reglages.find((r) => r.cle === cle)?.valeur} (taux général)`);
    const noms = (items) => items.map((i) => labelItem(donnees, i)).join(" ou ");
    if (type.categorie === "source") {
        return {
            lignes: type.especes ? donnees.especes.map((e) => `${e.label} : ${noms(e.items)}`) : [noms(type.produit)],
            quantite: `Items produits : ${taux(type.places, "places_par_source")}`,
        };
    }
    if (type.categorie === "bonus") return { lignes: recettesTexte(donnees, type), quantite: `Production au plus : ${taux(type.production_max, "production_max")}` };
    return { lignes: [labelItem(donnees, type.item)], quantite: "1 item, sans source" };
}

// Proposé ou non aux joueurs
function Activation({ actif, label, onChange }) {
    return (
        <span className="tooltip tooltip-left" data-tip={actif ? "Proposé aux joueurs" : "Désactivé : pas proposé aux joueurs"}>
            <input type="checkbox" role="switch" className="toggle toggle-sm toggle-success" checked={actif} onChange={() => onChange(!actif)} aria-label={`Activer ${label}`} />
        </span>
    );
}

const Desactive = () => <span className="badge badge-sm badge-neutral">désactivé</span>;

function LigneProduction({ type, donnees, onModifier }) {
    const { lignes, quantite } = productionDe(donnees, type);
    return (
        <li className="flex items-center gap-3 bg-base-200 rounded-2xl p-3" data-production={type.type}>
            <FontAwesomeIcon icon={iconeBatiment(type.type, type.categorie)} className="opacity-70 w-5" />
            <span className="flex flex-col flex-1 min-w-0">
                <span className="flex flex-wrap items-center gap-2"><span className="font-semibold break-words">{type.label}</span>{type.actif ? null : <Desactive />}</span>
                {lignes.map((ligne) => <span key={ligne} className="text-sm break-words">{ligne}</span>)}
                <span className="text-xs opacity-70">{quantite}</span>
            </span>
            <button type="button" className="btn btn-sm btn-ghost btn-circle" aria-label={`Modifier la production : ${type.label}`} onClick={() => onModifier(type)}>
                <FontAwesomeIcon icon="fa-solid fa-pen" />
            </button>
        </li>
    );
}

function LigneType({ type, donnees, onActiver, onModifier, onRetablir, onSupprimer }) {
    const reglage = (cle) => donnees.reglages.find((r) => r.cle === cle)?.valeur;
    const recettes = recettesTexte(donnees, type);
    const details = [
        pointsTexte(type.points) === "aucun point" ? null : pointsTexte(type.points),
        type.categorie === "source" ? `${type.produit.length ? type.produit.map((i) => labelItem(donnees, i)).join(", ") : "selon ses animaux"} · ${type.places ?? reglage("places_par_source")} items${type.places ? "" : " (taux général)"}` : null,
        type.categorie === "bonus" ? `${recettes.join(" ; ") || "aucune recette"} · ${type.production_max ?? reglage("production_max")} au plus${type.production_max ? "" : " (taux général)"}` : null,
        ["civil", "militaire", "religieux"].includes(type.categorie)
            ? `${type.emplacements ?? reglage("emplacements_par_batiment")} emplacement${(type.emplacements ?? reglage("emplacements_par_batiment")) > 1 ? "s" : ""}${type.emplacements ? "" : " (taux général)"}` : null,
        type.categorie === "special" && type.item ? `${labelItem(donnees, type.item)} sans source` : null,
        type.limite ? LIMITES.find((l) => l.value === type.limite)?.label.toLowerCase() : null,
    ].filter(Boolean);
    const blocage = type.requis ? "Nécessaire aux règles (connexions, capitale, items…)" : type.declares ? `Déclaré ${type.declares} fois dans les villes` : null;
    return (
        <li className="flex items-center gap-3 bg-base-200 rounded-2xl p-3" data-type={type.type}>
            <FontAwesomeIcon icon={iconeBatiment(type.type, type.categorie)} className="opacity-70 w-5" />
            <span className="flex flex-col flex-1 min-w-0">
                <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold break-words">{type.label}</span>
                    <span className="text-xs font-mono opacity-50">{type.type}</span>
                    {type.actif ? null : <Desactive />}
                    {type.origine === "ajoute" ? <span className="badge badge-sm badge-soft badge-success">ajouté</span> : null}
                    {type.modifie ? <span className="badge badge-sm badge-soft badge-warning">modifié</span> : null}
                    {type.declares ? <span className="badge badge-sm badge-ghost">{type.declares} déclaré{type.declares > 1 ? "s" : ""}</span> : null}
                </span>
                {details.length ? <span className="text-sm opacity-70 break-words">{details.join(" · ")}</span> : null}
                {type.actif && !type.disponible ? (
                    <span className="text-sm text-warning-content bg-warning rounded-lg px-2 py-1 mt-1">
                        Pas encore proposé aux joueurs : {type.categorie === "source" ? "activez un item qu'elle produit" : "activez l'item et les ingrédients d'une de ses recettes"}.
                    </span>
                ) : null}
            </span>
            <Activation actif={type.actif} label={type.label} onChange={(actif) => onActiver(type, actif)} />
            {type.modifie ? (
                <button type="button" className="btn btn-sm btn-ghost btn-circle" aria-label={`Rétablir ${type.label}`} title="Rendre la valeur d'origine" onClick={() => onRetablir(type)}>
                    <FontAwesomeIcon icon="fa-solid fa-rotate-left" />
                </button>
            ) : null}
            <button type="button" className="btn btn-sm btn-ghost btn-circle" aria-label={`Modifier ${type.label}`} onClick={() => onModifier(type)}>
                <FontAwesomeIcon icon="fa-solid fa-pen" />
            </button>
            <span className={blocage ? "tooltip tooltip-left" : ""} data-tip={blocage ?? undefined}>
                <button type="button" className={`btn btn-sm btn-ghost btn-circle ${blocage ? "" : "text-error"}`} aria-label={`Supprimer ${type.label}`} disabled={Boolean(blocage)} onClick={() => onSupprimer(type)}>
                    <FontAwesomeIcon icon="fa-solid fa-trash" />
                </button>
            </span>
        </li>
    );
}

function ItemModal({ ouverte, item, genre, donnees, onFermer, onEnregistre }) {
    const creation = !item;
    const [valeurs, setValeurs] = useState(() => ({
        item: item?.item ?? "",
        label: item?.label ?? "",
        donne_a: item?.donne_a ?? [],
        unite: item?.unite ?? "UC",
        sans_source: item?.sans_source ?? false,
    }));
    const infos = GENRES.find((g) => g.genre === genre);
    const recevable = genre !== "brut";
    const [identifiantLibre, setIdentifiantLibre] = useState(false);
    const [occupe, setOccupe] = useState(false);
    const [erreur, setErreur] = useState(null);
    const changer = (cle, valeur) => setValeurs((prev) => ({ ...prev, [cle]: valeur }));

    const enregistrer = async () => {
        setOccupe(true);
        setErreur(null);
        try {
            const corps = { genre, item: valeurs.item, label: valeurs.label };
            if (recevable) Object.assign(corps, { donne_a: valeurs.donne_a, unite: valeurs.unite, sans_source: valeurs.sans_source });
            onEnregistre(creation ? await creerItemScore(corps) : await modifierItemScore(item.item, corps), creation ? "Item ajouté, désactivé : activez-le quand il sera prêt" : "Item modifié");
        } catch (error) {
            setErreur(`${creation ? "Ajout impossible" : "Modification impossible"} : ${messageErreur(error)}`);
        } finally {
            setOccupe(false);
        }
    };

    const incomplet = !valeurs.label.trim() || !valeurs.item || (recevable && !valeurs.donne_a.length);

    return (
        <Modale ouverte={ouverte} titre={creation ? infos.ajout : `Modifier « ${item.label} »`} valider={creation ? "Ajouter" : "Enregistrer"}
            onFermer={onFermer} onValider={enregistrer} occupe={occupe} desactive={incomplet} large erreur={erreur}>
            <fieldset className="fieldset">
                <legend className="fieldset-legend">Nom</legend>
                <input type="text" className="input input-ghost bg-base-100 brightness-98 w-full" value={valeurs.label} maxLength={80} aria-label="Nom de l'item"
                    placeholder={infos.exemple}
                    onChange={(e) => { const label = e.target.value; setValeurs((prev) => ({ ...prev, label, item: creation && !identifiantLibre ? identifiant(label) : prev.item })); }} />
                {creation ? (
                    <label className="flex flex-col gap-1 mt-2">
                        <span className="text-sm">Identifiant</span>
                        <input type="text" className="input input-ghost input-sm bg-base-100 brightness-98 w-full font-mono" value={valeurs.item} maxLength={40}
                            onChange={(e) => { setIdentifiantLibre(true); changer("item", e.target.value); }} aria-label="Identifiant de l'item" />
                    </label>
                ) : <p className="label text-xs font-mono">{item.item}</p>}
            </fieldset>
            {genre === "fini" && creation ? (
                <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" className="checkbox checkbox-sm" checked={valeurs.sans_source} onChange={(e) => changer("sans_source", e.target.checked)} />
                    <span className="text-sm">Sans source : produit par un bâtiment spécial, sans recette. Ne change plus ensuite.</span>
                </label>
            ) : null}
            <p className="text-sm opacity-70">
                {genre === "brut" ? "Choisissez ensuite, dans « Productions », les sources qui le produisent et les recettes qui le prennent."
                    : valeurs.sans_source ? "Choisissez ensuite, dans « Productions », le bâtiment spécial qui le produit."
                        : "Sa recette se donne dans l'atelier qui le produit, dans « Productions »."}
            </p>
            {recevable ? <><fieldset className="fieldset">
                <legend className="fieldset-legend">Reçu par</legend>
                <Pastilles label="Bâtiments qui le reçoivent" options={(donnees.receveurs_possibles ?? []).map((b) => ({ value: b.type, label: b.label }))}
                    valeurs={valeurs.donne_a} onChange={(v) => changer("donne_a", v)} />
            </fieldset>
            <fieldset className="fieldset">
                <legend className="fieldset-legend">Unité</legend>
                <Choix label="Unité" name="unite-item" required value={valeurs.unite} onChange={(v) => changer("unite", v)}
                    options={donnees.unites.map((u) => ({ value: u, label: u }))} />
            </fieldset></> : null}
        </Modale>
    );
}

function LigneItem({ item, icone, donnees, onActiver, onModifier, onRetablir, onSupprimer }) {
    const batiment = (cle) => donnees.batiments.find((b) => b.type === cle)?.label ?? cle;
    const noms = (types) => types.map(batiment).join(", ");
    const details = [
        item.donne_a ? `+${item.points} ${item.unite} pour ${noms(item.donne_a)}` : null,
        item.produit_par.length ? `produit par ${noms(item.produit_par)}` : "aucun bâtiment ne le produit",
        item.ingredient_de.length ? `pris par ${noms(item.ingredient_de)}` : item.donne_a ? null : "aucune recette ne le prend",
        item.sans_source ? "sans source" : null,
    ].filter(Boolean);
    const blocage = item.origine === "code" ? "Item d'origine (catalogue du code)"
        : item.produit_par.length ? `Produit par ${noms(item.produit_par)}` : item.ingredient_de.length ? `Pris par ${noms(item.ingredient_de)}`
            : item.utilise ? `Déclaré ${item.utilise} fois dans les villes` : null;
    return (
        <li className="flex items-center gap-3 bg-base-200 rounded-2xl p-3" data-item={item.item}>
            <FontAwesomeIcon icon={icone} className="opacity-70 w-5" />
            <span className="flex flex-col flex-1 min-w-0">
                <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold break-words">{item.label}</span>
                    <span className="text-xs font-mono opacity-50">{item.item}</span>
                    {item.actif ? null : <Desactive />}
                    {item.origine === "ajoute" ? <span className="badge badge-sm badge-soft badge-success">ajouté</span> : null}
                    {item.modifie ? <span className="badge badge-sm badge-soft badge-warning">modifié</span> : null}
                </span>
                <span className="text-sm opacity-70 break-words">{details.join(" · ")}</span>
            </span>
            <Activation actif={item.actif} label={item.label} onChange={(actif) => onActiver(item, actif)} />
            {item.modifie ? (
                <button type="button" className="btn btn-sm btn-ghost btn-circle" aria-label={`Rétablir ${item.label}`} title="Rendre la valeur d'origine" onClick={() => onRetablir(item)}>
                    <FontAwesomeIcon icon="fa-solid fa-rotate-left" />
                </button>
            ) : null}
            <button type="button" className="btn btn-sm btn-ghost btn-circle" aria-label={`Modifier ${item.label}`} onClick={() => onModifier(item)}>
                <FontAwesomeIcon icon="fa-solid fa-pen" />
            </button>
            <span className={blocage ? "tooltip tooltip-left" : ""} data-tip={blocage ?? undefined}>
                <button type="button" className={`btn btn-sm btn-ghost btn-circle ${blocage ? "" : "text-error"}`} aria-label={`Supprimer ${item.label}`} disabled={Boolean(blocage)} onClick={() => onSupprimer(item)}>
                    <FontAwesomeIcon icon="fa-solid fa-trash" />
                </button>
            </span>
        </li>
    );
}

export default function AdminScoreRpPage() {
    const user = getSessionUser();
    const autorise = Boolean(user?.is_admin);
    const [donnees, setDonnees] = useState(null);
    const [erreur, setErreur] = useState(null);
    const [modale, setModale] = useState(null);   // { type, production? } ou { item, genre } : null pour un ajout
    const [filtre, setFiltre] = useState("");
    const [inactifsSeuls, setInactifsSeuls] = useState(false);
    const [version, setVersion] = useState(0);    // remonte le formulaire des taux après un enregistrement

    useEffect(() => {
        if (!autorise) return;
        getScoreCatalogueAdmin().then(setDonnees).catch((error) => setErreur(messageErreur(error)));
    }, [autorise]);

    const groupes = useMemo(() => {
        if (!donnees) return [];
        const texte = normaliser(filtre.trim());
        const visibles = donnees.batiments.filter((t) => !(inactifsSeuls && t.actif)).filter((t) => !texte || normaliser(t.label).includes(texte) || t.type.includes(texte));
        return ORDRE_CATEGORIES
            .map((categorie) => ({ categorie, types: visibles.filter((t) => t.categorie === categorie) }))
            .filter(({ types }) => types.length);
    }, [donnees, filtre, inactifsSeuls]);
    const inactifs = donnees ? [donnees.batiments, ...GENRES.map((g) => donnees[g.liste])].flat().filter((x) => !x.actif).length : 0;

    const productions = useMemo(() => (donnees ? [
        { categorie: "source", titre: "Sources", types: donnees.batiments.filter((t) => t.categorie === "source") },
        { categorie: "bonus", titre: "Ateliers", types: donnees.batiments.filter((t) => t.categorie === "bonus") },
        { categorie: "special", titre: "Spéciaux sans source", types: donnees.batiments.filter((t) => t.categorie === "special" && t.item) },
    ].map((g) => ({ ...g, types: g.types.filter((t) => !(inactifsSeuls && t.actif)) })).filter(({ types }) => types.length) : []), [donnees, inactifsSeuls]);

    if (!user) return <AccesRefuse texte="Vous devez être connecté pour accéder à cette page." lien="/login" label="Se connecter" />;
    if (!autorise) return <AccesRefuse texte="Seuls les administrateurs gèrent les bâtiments des Ouvrages Tempérance." lien="/" label="Retour à l'accueil" />;

    const recu = (data, message) => {
        setDonnees(data);
        setModale(null);
        setVersion((v) => v + 1);
        toast(message);
    };

    const action = async (appel, message) => {
        try {
            recu(await appel(), message);
        } catch (error) {
            alerteErreur("Action impossible", error);
        }
    };

    const activer = (appel, label, actif) => action(appel, `${label} : ${actif ? "activé" : "désactivé"}`);

    const supprimer = async (type) => {
        const ok = await confirmer({
            titre: `Supprimer « ${type.label} » ?`,
            texte: type.origine === "code"
                ? "Il disparaît de la liste des joueurs. Vous pourrez le rétablir depuis « Bâtiments retirés »."
                : "Il disparaît de la liste des joueurs, définitivement.",
            valider: "Supprimer",
            danger: true,
        });
        if (ok) action(() => supprimerTypeBatiment(type.type), "Bâtiment supprimé");
    };

    const supprimerItem = async (item) => {
        const ok = await confirmer({ titre: `Supprimer « ${item.label} » ?`, texte: "Il disparaît des recettes et de la liste des joueurs, définitivement.", valider: "Supprimer", danger: true });
        if (ok) action(() => supprimerItemScore(item.item), "Item supprimé");
    };

    return (
        <>
            <Navbar active="admin-score-rp" />
            <main className="container mx-auto p-4">
                <div className="flex flex-col gap-6 w-full">
                    <TitleH1 text="Bâtiments des Ouvrages Tempérance" icon="fa-solid fa-building" />
                    <p className="text-sm opacity-70 px-1">
                        Ce que les joueurs peuvent déclarer dans leurs villes, ce que chaque bâtiment rapporte et produit, et les items. Chaque changement s'applique
                        aussitôt à toutes les villes. Pensez à reporter les règles dans SCORE_RP.md.
                        Un bâtiment ou un item désactivé n'est plus proposé aux joueurs ; ce qui est déjà déclaré dans les villes reste et compte toujours.
                        Tout ce que vous ajoutez commence désactivé.
                    </p>

                    {erreur ? <p className="text-error">{erreur}</p> : !donnees ? (
                        <div className="flex justify-center py-12"><span className="loading loading-spinner loading-lg"></span></div>
                    ) : (
                        <>
                            <section className="flex flex-col gap-2">
                                <TitleH2 text="Taux" icon="fa-solid fa-sliders" />
                                <Taux key={version} donnees={donnees} onEnregistre={recu} />
                            </section>

                            <label className="flex items-center gap-3 cursor-pointer px-1 self-start">
                                <input type="checkbox" className="checkbox" checked={inactifsSeuls} onChange={(e) => setInactifsSeuls(e.target.checked)} />
                                <span>Ne montrer que les bâtiments et les items désactivés ({inactifs})</span>
                            </label>

                            <section className="flex flex-col gap-3">
                                <TitleH2
                                    text={`Bâtiments (${donnees.batiments.length})`}
                                    icon="fa-solid fa-building"
                                    fonctions={[{ id: 1, title: "Ajouter", icon: "fas fa-plus", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: true, tooltip: { text: "Ajouter un bâtiment", position: "bottom" }, function: () => setModale({ type: null }) }]}
                                />
                                <input type="search" className="input input-ghost bg-base-200 w-full md:w-80" placeholder="Rechercher un bâtiment" value={filtre}
                                    onChange={(e) => setFiltre(e.target.value)} aria-label="Rechercher un bâtiment" />
                                {groupes.length === 0 ? <p className="italic opacity-70">Aucun bâtiment ne correspond.</p> : groupes.map(({ categorie, types }) => (
                                    <div key={categorie} className="flex flex-col gap-2">
                                        <h3 className="font-semibold flex items-center gap-2 px-1">
                                            <FontAwesomeIcon icon={CATEGORIE_ICONES[categorie] ?? "fa-solid fa-building"} className="opacity-70" />
                                            {donnees.categories[categorie] ?? categorie} <span className="opacity-50 font-normal">({types.length})</span>
                                        </h3>
                                        <ul className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                                            {types.map((type) => (
                                                <LigneType key={type.type} type={type} donnees={donnees}
                                                    onActiver={(t, actif) => activer(() => activerTypeBatiment(t.type, actif), t.label, actif)}
                                                    onModifier={(t) => setModale({ type: t })}
                                                    onRetablir={(t) => action(() => retablirTypeBatiment(t.type), "Valeur d'origine rétablie")}
                                                    onSupprimer={supprimer} />
                                            ))}
                                        </ul>
                                    </div>
                                ))}
                            </section>

                            <section className="flex flex-col gap-3">
                                <TitleH2
                                    text={`Productions (${productions.reduce((total, { types }) => total + types.length, 0)})`}
                                    icon="fa-solid fa-boxes-stacked"
                                    fonctions={[{ id: 1, title: "Ajouter", icon: "fas fa-plus", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: true, tooltip: { text: "Ajouter un bâtiment producteur", position: "bottom" }, function: () => setModale({ type: null, production: true }) }]}
                                />
                                <p className="text-sm opacity-70 px-1">
                                    Ce que chaque bâtiment met dans l'inventaire : le type d'item au choix du joueur pour une source, les recettes d'un atelier.
                                </p>
                                {productions.map(({ categorie, titre, types }) => (
                                    <div key={categorie} className="flex flex-col gap-2">
                                        <h3 className="font-semibold flex items-center gap-2 px-1">
                                            <FontAwesomeIcon icon={CATEGORIE_ICONES[categorie]} className="opacity-70" />
                                            {titre} <span className="opacity-50 font-normal">({types.length})</span>
                                        </h3>
                                        <ul className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                                            {types.map((type) => (
                                                <LigneProduction key={type.type} type={type} donnees={donnees} onModifier={(t) => setModale({ type: t, production: true })} />
                                            ))}
                                        </ul>
                                    </div>
                                ))}
                            </section>

                            {GENRES.map(({ genre, liste, titre, ajout, icone, aide }) => (
                                <section key={genre} className="flex flex-col gap-3">
                                    <TitleH2
                                        text={`${titre} (${donnees[liste].length})`}
                                        icon={icone}
                                        fonctions={[{ id: 1, title: "Ajouter", icon: "fas fa-plus", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: true, tooltip: { text: ajout, position: "bottom" }, function: () => setModale({ item: null, genre }) }]}
                                    />
                                    <p className="text-sm opacity-70 px-1">{aide}</p>
                                    <ul className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                                        {donnees[liste].filter((i) => !(inactifsSeuls && i.actif)).map((item) => (
                                            <LigneItem key={item.item} item={item} icone={icone} donnees={donnees}
                                                onActiver={(i, actif) => activer(() => activerItemScore(i.item, actif), i.label, actif)} onModifier={(i) => setModale({ item: i, genre })}
                                                onRetablir={(i) => action(() => retablirItemScore(i.item), "Valeur d'origine rétablie")} onSupprimer={supprimerItem} />
                                        ))}
                                    </ul>
                                </section>
                            ))}

                            {donnees.retires.length ? (
                                <section className="flex flex-col gap-2">
                                    <TitleH2 text={`Bâtiments retirés (${donnees.retires.length})`} icon="fa-solid fa-box-archive" />
                                    <ul className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                                        {donnees.retires.map((type) => (
                                            <li key={type.type} className="flex items-center gap-3 bg-base-200 rounded-2xl p-3 opacity-80" data-type={type.type}>
                                                <FontAwesomeIcon icon={iconeBatiment(type.type, type.categorie)} className="opacity-70 w-5" />
                                                <span className="flex-1 min-w-0 font-semibold">{type.label} <span className="text-xs font-mono opacity-50 font-normal">{type.type}</span></span>
                                                <button type="button" className="btn btn-sm" onClick={() => action(() => retablirTypeBatiment(type.type), "Bâtiment rétabli")}>
                                                    <FontAwesomeIcon icon="fa-solid fa-rotate-left" /> Rétablir
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                </section>
                            ) : null}
                        </>
                    )}
                </div>

                {modale && "type" in modale ? (
                    <TypeModal key={modale.type?.type ?? "nouveau"} ouverte type={modale.type} production={modale.production} donnees={donnees}
                        onFermer={() => setModale(null)} onEnregistre={recu} />
                ) : null}
                {modale && "item" in modale ? (
                    <ItemModal key={modale.item?.item ?? "nouvel-item"} ouverte item={modale.item} genre={modale.genre} donnees={donnees}
                        onFermer={() => setModale(null)} onEnregistre={recu} />
                ) : null}
            </main>
        </>
    );
}
