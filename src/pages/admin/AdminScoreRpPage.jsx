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
    creerItemComplexe, creerTypeBatiment, getScoreCatalogueAdmin, modifierItemComplexe, modifierReglagesScoreRp, modifierTypeBatiment,
    retablirTypeBatiment, supprimerItemComplexe, supprimerTypeBatiment,
} from "@/services/api";
import { CATEGORIE_ICONES, ORDRE_CATEGORIES, iconeBatiment, pointsTexte } from "@/config/scoreRp";
import { confirmer, toast } from "@/utils/fenetres";
import { alerteErreur, messageErreur } from "@/utils/alerteErreur";

// ===== Bâtiments du score RP (administrateurs) =====
// Le catalogue du code (Shard-API score_rp/catalogue.py) ajusté depuis le site : taux généraux (places d'une source,
// production d'un bâtiment à bonus, points des items, délais d'alerte), bâtiments modifiés, ajoutés, retirés ou
// rétablis, et items complexes avec leur recette (score_rp/admin.py). Les règles côté API : la catégorie d'un bâtiment
// ne change pas ; un bâtiment déclaré dans une ville, ou nécessaire aux règles, ne se supprime pas ; un item complexe
// produit ou reçu non plus ; baisser un taux ne supprime rien (ce qui ne peut plus être produit passe en manque).

const LIMITES = [
    { value: "", label: "Aucune" },
    { value: "ville", label: "Une par ville" },
    { value: "civilisation", label: "Une par civilisation" },
    { value: "port", label: "Une par port" },
];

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

function TypeModal({ ouverte, type, donnees, onFermer, onEnregistre }) {
    const creation = !type;
    const reglage = (cle) => donnees.reglages.find((r) => r.cle === cle)?.valeur;
    const [valeurs, setValeurs] = useState(() => ({
        type: type?.type ?? "",
        label: type?.label ?? "",
        categorie: type?.categorie ?? "",
        points: { UC: type?.points?.UC ?? "", UM: type?.points?.UM ?? "", UR: type?.points?.UR ?? "" },
        limite: type?.limite ?? "",
        produit: type?.produit ?? [],
        places: type?.places ?? "",
        accepte: type?.accepte ?? [],
        production_max: type?.production_max ?? "",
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
    // Un bâtiment à bonus produit un item fini (pas un item sans source) ou un item complexe (il prend alors sa recette)
    const produits = [
        ...donnees.items_finis.filter((i) => !i.sans_source).map((i) => ({ value: i.item, label: i.label, groupe: i.unite })),
        ...(donnees.items_complexes ?? []).map((i) => ({ value: i.item, label: i.label, groupe: "complexe" })),
    ];
    const complexe = (donnees.items_complexes ?? []).some((i) => i.item === valeurs.item);

    const enregistrer = async () => {
        const corps = {
            label: valeurs.label,
            points: Object.fromEntries(Object.entries(valeurs.points).map(([u, v]) => [u, entier(v)]).filter(([, v]) => v)),
            limite: valeurs.limite || null,
            effet: valeurs.effet,
        };
        if (categorie === "source") Object.assign(corps, { produit: valeurs.produit, places: entier(valeurs.places) });
        if (categorie === "bonus") Object.assign(corps, { accepte: complexe ? [] : valeurs.accepte, item: valeurs.item || null, production_max: entier(valeurs.production_max) });
        if (categorie === "special") corps.item = valeurs.item || null;
        setOccupe(true);
        setErreur(null);
        try {
            onEnregistre(creation
                ? await creerTypeBatiment({ ...corps, type: valeurs.type, categorie })
                : await modifierTypeBatiment(type.type, corps), creation ? "Bâtiment ajouté" : "Bâtiment modifié");
        } catch (error) {
            setErreur(`${creation ? "Ajout impossible" : "Modification impossible"} : ${messageErreur(error)}`);
        } finally {
            setOccupe(false);
        }
    };

    const incomplet = !valeurs.label.trim() || (creation && (!valeurs.type || !categorie))
        || (categorie === "source" && !paturage && !valeurs.produit.length)
        || (categorie === "bonus" && (!valeurs.item || (!complexe && !valeurs.accepte.length)));

    return (
        <Modale ouverte={ouverte} titre={creation ? "Ajouter un bâtiment" : `Modifier « ${type.label} »`} valider={creation ? "Ajouter" : "Enregistrer"}
            onFermer={onFermer} onValider={enregistrer} occupe={occupe} desactive={incomplet} large erreur={erreur}>
            <fieldset className="fieldset">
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
            </fieldset>

            {creation ? (
                <fieldset className="fieldset">
                    <legend className="fieldset-legend">Catégorie</legend>
                    <Choix label="Catégorie" name="categorie-type" required value={categorie} onChange={(v) => changer("categorie", v)}
                        options={donnees.categories_creables.map((c) => ({ value: c, label: donnees.categories[c], icone: CATEGORIE_ICONES[c] }))} />
                    <p className="label text-xs">Ne change plus ensuite.</p>
                </fieldset>
            ) : null}

            {categorie ? (
                <>
                    <fieldset className="fieldset">
                        <legend className="fieldset-legend">Points</legend>
                        <div className="grid grid-cols-3 gap-2">
                            {donnees.unites.map((u) => (
                                <Nombre key={u} label={u} value={valeurs.points[u]} max={1000} placeholder="0"
                                    onChange={(v) => setValeurs((prev) => ({ ...prev, points: { ...prev.points, [u]: v } }))} />
                            ))}
                        </div>
                    </fieldset>

                    {categorie === "source" ? (
                        <fieldset className="fieldset">
                            <legend className="fieldset-legend">Production</legend>
                            {paturage
                                ? <p className="text-sm opacity-70">Le pâturage produit selon ses animaux.</p>
                                : <Pastilles label="Items bruts produits" options={bruts} valeurs={valeurs.produit} onChange={(v) => changer("produit", v)} />}
                            <Nombre label="Items produits" value={valeurs.places} min={1} max={donnees.taux_max} onChange={(v) => changer("places", v)}
                                placeholder={`Taux général : ${reglage("places_par_source")}`} aide="Vide : le taux général. Items bruts que la source met dans l'inventaire." />
                        </fieldset>
                    ) : null}

                    {categorie === "bonus" ? (
                        <fieldset className="fieldset">
                            <legend className="fieldset-legend">Production</legend>
                            <span className="text-sm">Item produit</span>
                            <Choix label="Item produit" name="item-fini" required forme="catalogue" groupes={{ ...groupesFinis, complexe: "Complexes" }} value={valeurs.item} onChange={(v) => changer("item", v)} options={produits} />
                            {complexe ? (
                                <p className="text-sm opacity-70 mt-2">Item complexe : chacun prend sa recette dans l'inventaire.</p>
                            ) : (
                                <>
                                    <span className="text-sm mt-2">Items bruts transformés</span>
                                    <Pastilles label="Items bruts acceptés" options={bruts} valeurs={valeurs.accepte} onChange={(v) => changer("accepte", v)} />
                                </>
                            )}
                            <Nombre label="Production au plus" value={valeurs.production_max} min={1} max={donnees.taux_max} onChange={(v) => changer("production_max", v)}
                                placeholder={`Taux général : ${reglage("production_max")}`} aide="Vide : le taux général. Items que le bâtiment produit au plus." />
                        </fieldset>
                    ) : null}

                    {categorie === "special" ? (
                        <fieldset className="fieldset">
                            <legend className="fieldset-legend">Item fini sans source</legend>
                            <Choix label="Item fini sans source" name="item-special" forme="catalogue" groupes={groupesFinis} value={valeurs.item} onChange={(v) => changer("item", v)} options={finis} vide="Aucun" />
                        </fieldset>
                    ) : null}

                    {categorie !== "monument" ? (
                        <fieldset className="fieldset">
                            <legend className="fieldset-legend">Limite</legend>
                            <Choix label="Limite" name="limite-type" required value={valeurs.limite} onChange={(v) => changer("limite", v)} options={LIMITES} />
                        </fieldset>
                    ) : <p className="text-sm opacity-70">Un monument se construit une fois par civilisation.</p>}

                    <fieldset className="fieldset">
                        <legend className="fieldset-legend">Effet <span className="font-normal opacity-60">(facultatif)</span></legend>
                        <textarea className="textarea textarea-ghost bg-base-100 brightness-98 w-full" rows={2} maxLength={500} value={valeurs.effet}
                            onChange={(e) => changer("effet", e.target.value)} aria-label="Effet" placeholder="Ce qu'il fait en RP, affiché aux joueurs" />
                    </fieldset>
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
                Une source ou un bâtiment à bonus peut avoir son propre taux, qui passe avant celui-ci. Baisser un taux ne supprime rien :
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

function LigneType({ type, donnees, onModifier, onRetablir, onSupprimer }) {
    const reglage = (cle) => donnees.reglages.find((r) => r.cle === cle)?.valeur;
    const fini = (cle) => [...donnees.items_finis, ...(donnees.items_complexes ?? [])].find((i) => i.item === cle)?.label ?? cle;
    const brut = (cle) => donnees.items_bruts.find((i) => i.item === cle)?.label ?? cle;
    const details = [
        pointsTexte(type.points) === "aucun point" ? null : pointsTexte(type.points),
        type.categorie === "source" ? `${type.produit.length ? type.produit.map(brut).join(", ") : "selon ses animaux"} · ${type.places ?? reglage("places_par_source")} items${type.places ? "" : " (taux général)"}` : null,
        type.categorie === "bonus" ? `${type.accepte.length ? type.accepte.map(brut).join(", ") : "recette"} → ${fini(type.item)} · ${type.production_max ?? reglage("production_max")} au plus${type.production_max ? "" : " (taux général)"}` : null,
        type.categorie === "special" && type.item ? `${fini(type.item)} sans source` : null,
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
                    {type.origine === "ajoute" ? <span className="badge badge-sm badge-soft badge-success">ajouté</span> : null}
                    {type.modifie ? <span className="badge badge-sm badge-soft badge-warning">modifié</span> : null}
                    {type.declares ? <span className="badge badge-sm badge-ghost">{type.declares} déclaré{type.declares > 1 ? "s" : ""}</span> : null}
                </span>
                {details.length ? <span className="text-sm opacity-70 break-words">{details.join(" · ")}</span> : null}
            </span>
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

function ItemModal({ ouverte, item, donnees, onFermer, onEnregistre }) {
    const creation = !item;
    const [valeurs, setValeurs] = useState(() => ({
        item: item?.item ?? "",
        label: item?.label ?? "",
        recette: item?.recette ?? {},
        donne_a: item?.donne_a ?? [],
        unite: item?.unite ?? "UC",
    }));
    const [identifiantLibre, setIdentifiantLibre] = useState(false);
    const [occupe, setOccupe] = useState(false);
    const [erreur, setErreur] = useState(null);
    const changer = (cle, valeur) => setValeurs((prev) => ({ ...prev, [cle]: valeur }));
    const ingredients = Object.keys(valeurs.recette);
    const recette = (cles) => setValeurs((prev) => ({ ...prev, recette: Object.fromEntries(cles.map((c) => [c, prev.recette[c] ?? 1])) }));

    const enregistrer = async () => {
        setOccupe(true);
        setErreur(null);
        try {
            const corps = { ...valeurs, recette: Object.fromEntries(Object.entries(valeurs.recette).map(([c, n]) => [c, entier(n)])) };
            onEnregistre(creation ? await creerItemComplexe(corps) : await modifierItemComplexe(item.item, corps), creation ? "Item ajouté" : "Item modifié");
        } catch (error) {
            setErreur(`${creation ? "Ajout impossible" : "Modification impossible"} : ${messageErreur(error)}`);
        } finally {
            setOccupe(false);
        }
    };

    const incomplet = !valeurs.label.trim() || !valeurs.item || !ingredients.length || !valeurs.donne_a.length
        || Object.values(valeurs.recette).some((n) => !(entier(n) >= 1));

    return (
        <Modale ouverte={ouverte} titre={creation ? "Ajouter un item complexe" : `Modifier « ${item.label} »`} valider={creation ? "Ajouter" : "Enregistrer"}
            onFermer={onFermer} onValider={enregistrer} occupe={occupe} desactive={incomplet} large erreur={erreur}>
            <fieldset className="fieldset">
                <legend className="fieldset-legend">Nom</legend>
                <input type="text" className="input input-ghost bg-base-100 brightness-98 w-full" value={valeurs.label} maxLength={80} aria-label="Nom de l'item"
                    placeholder="Ex. Festin"
                    onChange={(e) => { const label = e.target.value; setValeurs((prev) => ({ ...prev, label, item: creation && !identifiantLibre ? identifiant(label) : prev.item })); }} />
                {creation ? (
                    <label className="flex flex-col gap-1 mt-2">
                        <span className="text-sm">Identifiant</span>
                        <input type="text" className="input input-ghost input-sm bg-base-100 brightness-98 w-full font-mono" value={valeurs.item} maxLength={40}
                            onChange={(e) => { setIdentifiantLibre(true); changer("item", e.target.value); }} aria-label="Identifiant de l'item" />
                    </label>
                ) : <p className="label text-xs font-mono">{item.item}</p>}
            </fieldset>
            <fieldset className="fieldset">
                <legend className="fieldset-legend">Recette</legend>
                <Pastilles label="Items finis de la recette" options={donnees.items_finis.map((i) => ({ value: i.item, label: i.label }))}
                    valeurs={ingredients} onChange={recette} />
                {ingredients.length ? (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-2">
                        {ingredients.map((c) => (
                            <Nombre key={c} label={donnees.items_finis.find((i) => i.item === c)?.label ?? c} value={valeurs.recette[c]} min={1} max={donnees.taux_max}
                                onChange={(v) => setValeurs((prev) => ({ ...prev, recette: { ...prev.recette, [c]: v } }))} />
                        ))}
                    </div>
                ) : null}
                <p className="label text-xs">Items finis pris dans l'inventaire pour en produire un.</p>
            </fieldset>
            <fieldset className="fieldset">
                <legend className="fieldset-legend">Reçu par</legend>
                <Pastilles label="Bâtiments qui le reçoivent" options={(donnees.receveurs_possibles ?? []).map((b) => ({ value: b.type, label: b.label }))}
                    valeurs={valeurs.donne_a} onChange={(v) => changer("donne_a", v)} />
            </fieldset>
            <fieldset className="fieldset">
                <legend className="fieldset-legend">Unité</legend>
                <Choix label="Unité" name="unite-item" required value={valeurs.unite} onChange={(v) => changer("unite", v)}
                    options={donnees.unites.map((u) => ({ value: u, label: u }))} />
            </fieldset>
        </Modale>
    );
}

function LigneItem({ item, donnees, onModifier, onSupprimer }) {
    const fini = (cle) => donnees.items_finis.find((i) => i.item === cle)?.label ?? cle;
    const batiment = (cle) => donnees.batiments.find((b) => b.type === cle)?.label ?? cle;
    const blocage = item.produit_par.length ? `Produit par ${item.produit_par.map(batiment).join(", ")}` : item.utilise ? `Reçu ${item.utilise} fois dans les villes` : null;
    return (
        <li className="flex items-center gap-3 bg-base-200 rounded-2xl p-3" data-item={item.item}>
            <FontAwesomeIcon icon="fa-solid fa-gem" className="opacity-70 w-5" />
            <span className="flex flex-col flex-1 min-w-0">
                <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold break-words">{item.label}</span>
                    <span className="text-xs font-mono opacity-50">{item.item}</span>
                </span>
                <span className="text-sm opacity-70 break-words">
                    {Object.entries(item.recette).map(([c, n]) => `${n} × ${fini(c)}`).join(" + ")} · +{donnees.reglages.find((r) => r.cle === "points_par_item_complexe")?.valeur} {item.unite} pour {item.donne_a.map(batiment).join(", ")}
                    {item.produit_par.length ? ` · produit par ${item.produit_par.map(batiment).join(", ")}` : " · aucun bâtiment ne le produit"}
                </span>
            </span>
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
    const [modale, setModale] = useState(null);   // { type } ou { item } : null pour un ajout
    const [filtre, setFiltre] = useState("");
    const [version, setVersion] = useState(0);    // remonte le formulaire des taux après un enregistrement

    useEffect(() => {
        if (!autorise) return;
        getScoreCatalogueAdmin().then(setDonnees).catch((error) => setErreur(messageErreur(error)));
    }, [autorise]);

    const groupes = useMemo(() => {
        if (!donnees) return [];
        const texte = normaliser(filtre.trim());
        const visibles = donnees.batiments.filter((t) => !texte || normaliser(t.label).includes(texte) || t.type.includes(texte));
        return ORDRE_CATEGORIES
            .map((categorie) => ({ categorie, types: visibles.filter((t) => t.categorie === categorie) }))
            .filter(({ types }) => types.length);
    }, [donnees, filtre]);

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
        if (ok) action(() => supprimerItemComplexe(item.item), "Item supprimé");
    };

    return (
        <>
            <Navbar active="admin-score-rp" />
            <main className="container mx-auto p-4">
                <div className="flex flex-col gap-6 w-full">
                    <TitleH1 text="Bâtiments des Ouvrages Tempérance" icon="fa-solid fa-building" />
                    <p className="text-sm opacity-70 px-1">
                        Ce que les joueurs peuvent déclarer dans leurs villes, et ce que chaque bâtiment rapporte. Chaque changement s'applique
                        aussitôt à toutes les villes. Pensez à reporter les règles dans SCORE_RP.md.
                    </p>

                    {erreur ? <p className="text-error">{erreur}</p> : !donnees ? (
                        <div className="flex justify-center py-12"><span className="loading loading-spinner loading-lg"></span></div>
                    ) : (
                        <>
                            <section className="flex flex-col gap-2">
                                <TitleH2 text="Taux" icon="fa-solid fa-sliders" />
                                <Taux key={version} donnees={donnees} onEnregistre={recu} />
                            </section>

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
                                    text={`Items complexes (${(donnees.items_complexes ?? []).length})`}
                                    icon="fa-solid fa-gem"
                                    fonctions={[{ id: 1, title: "Ajouter", icon: "fas fa-plus", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: true, tooltip: { text: "Ajouter un item complexe", position: "bottom" }, function: () => setModale({ item: null }) }]}
                                />
                                <p className="text-sm opacity-70 px-1">
                                    Un item complexe se produit à partir d'items finis (sa recette), par un bâtiment à bonus qui le produit, et rapporte
                                    +{donnees.reglages.find((r) => r.cle === "points_par_item_complexe")?.valeur} au bâtiment qui le reçoit.
                                </p>
                                {(donnees.items_complexes ?? []).length === 0 ? <p className="italic opacity-70 px-1">Aucun item complexe pour l'instant.</p> : (
                                    <ul className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                                        {donnees.items_complexes.map((item) => (
                                            <LigneItem key={item.item} item={item} donnees={donnees} onModifier={(i) => setModale({ item: i })} onSupprimer={supprimerItem} />
                                        ))}
                                    </ul>
                                )}
                            </section>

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
                    <TypeModal key={modale.type?.type ?? "nouveau"} ouverte type={modale.type} donnees={donnees}
                        onFermer={() => setModale(null)} onEnregistre={recu} />
                ) : null}
                {modale && "item" in modale ? (
                    <ItemModal key={modale.item?.item ?? "nouvel-item"} ouverte item={modale.item} donnees={donnees}
                        onFermer={() => setModale(null)} onEnregistre={recu} />
                ) : null}
            </main>
        </>
    );
}
