import { useEffect, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import Modale from "@/components/scoreRp/Modale";
import { declarerBatiment, getReligions, modifierBatiment } from "@/services/api";
import { ORDRE_CATEGORIES, UNITES, iconeBatiment } from "@/config/scoreRp";
import { alerteErreur } from "@/utils/alerteErreur";

// ===== Déclarer ou modifier un bâtiment =====
// Type choisi dans le catalogue (non modifiable ensuite), nom libre, puis seulement les champs utiles au type : lits
// d'un logement (maison ou immeuble selon leur nombre), religion d'un bâtiment religieux, animaux d'un pâturage, et
// « dans les remparts » si la ville en a. L'API refuse ce qui enfreint une règle (limite par ville…) : son message
// s'affiche tel quel. onEnregistre(score de la ville recalculé).

const vide = { type: "", nom: "", lits: "", religion_id: "", animaux: {}, interieur_remparts: false };

function ResumeType({ type, catalogue }) {
    if (!type) return null;
    const items = Object.fromEntries(catalogue.items_finis.map((item) => [item.item, item]));
    const bruts = Object.fromEntries(catalogue.items_bruts.map((item) => [item.item, item.label]));
    const libelle = (cle) => catalogue.batiments.find((t) => t.type === cle)?.label ?? cle;
    const lignes = [];
    const points = Object.entries(type.points || {}).filter(([, v]) => v);
    if (points.length) lignes.push(`Rapporte ${points.map(([u, v]) => `${v} ${u}`).join(" et ")}.`);
    if (type.type === "logement") lignes.push(catalogue.logements.map((l) => `${l.label} : ${l.points.UC} UC`).join(" · ") + ` (immeuble à partir de ${catalogue.constantes.seuil_immeuble} lits).`);
    if (type.categorie === "source") lignes.push(`Produit ${type.type === "paturage" ? "selon ses animaux" : type.produit.map((i) => bruts[i]).join(", ")} pour ${catalogue.constantes.places_par_source} bâtiments à bonus au plus.`);
    if (type.categorie === "bonus") lignes.push(`Transforme ${type.accepte.map((i) => bruts[i]).join(", ")} en ${items[type.item]?.label} : +${catalogue.constantes.points_par_item} ${items[type.item]?.unite} par source, pour ${type.renforce.map(libelle).join(", ")}.`);
    if (type.sans_source) lignes.push(`Produit 1 ${items[type.item]?.label} sans source : +${catalogue.constantes.points_par_item} ${items[type.item]?.unite} pour ${type.renforce.map(libelle).join(", ")}.`);
    if (type.limite === "ville") lignes.push("Un seul par ville.");
    if (type.limite === "civilisation") lignes.push("Un seul par civilisation.");
    if (type.limite === "port") lignes.push("Un par port de la ville.");
    if (type.effet) lignes.push(type.effet);
    return (
        <div className="flex items-start gap-3 bg-base-200 rounded-2xl p-3 text-sm">
            <FontAwesomeIcon icon={iconeBatiment(type.type, type.categorie)} className="mt-0.5 opacity-70" />
            <div className="flex flex-col gap-1">{lignes.map((ligne) => <span key={ligne}>{ligne}</span>)}</div>
        </div>
    );
}

export default function BatimentFormModal({ ouverte, batiment = null, villeId, catalogue, remparts = false, onFermer, onEnregistre }) {
    // Montée à l'ouverture (clé changée à chaque fois) : les valeurs de départ viennent du bâtiment modifié
    const [valeurs, setValeurs] = useState(() => batiment ? {
        type: batiment.type,
        nom: batiment.nom,
        lits: batiment.lits ?? "",
        religion_id: batiment.religion?.id ?? "",
        animaux: batiment.animaux ?? {},
        interieur_remparts: Boolean(batiment.interieur_remparts),
    } : vide);
    const [religions, setReligions] = useState(null);
    const [occupe, setOccupe] = useState(false);
    const edition = Boolean(batiment);

    const type = catalogue?.batiments.find((t) => t.type === valeurs.type) ?? null;
    const champs = type?.champs ?? [];
    const veutReligion = champs.includes("religion");

    useEffect(() => {
        if (!veutReligion || religions !== null) return;
        getReligions()
            .then((liste) => setReligions((liste || []).map((item) => item.religion).sort((a, b) => a.title.localeCompare(b.title))))
            .catch(() => setReligions([]));
    }, [veutReligion, religions]);

    const parCategorie = useMemo(() => ORDRE_CATEGORIES
        .map((categorie) => ({ categorie, types: (catalogue?.batiments ?? []).filter((t) => t.categorie === categorie) }))
        .filter(({ types }) => types.length), [catalogue]);

    const changer = (cle, valeur) => setValeurs((prev) => ({ ...prev, [cle]: valeur }));
    const changerAnimal = (espece, valeur) => setValeurs((prev) => ({ ...prev, animaux: { ...prev.animaux, [espece]: valeur === "" ? "" : Math.max(0, Number.parseInt(valeur, 10) || 0) } }));

    const lits = Number.parseInt(valeurs.lits, 10) || 0;
    const seuil = catalogue?.constantes.seuil_immeuble ?? 6;

    const enregistrer = async () => {
        const corps = { nom: valeurs.nom.trim() };
        if (champs.includes("lits")) corps.lits = lits;
        if (champs.includes("religion")) corps.religion_id = Number(valeurs.religion_id) || null;
        if (champs.includes("animaux")) corps.animaux = Object.fromEntries(Object.entries(valeurs.animaux).filter(([, n]) => n !== "" && n > 0));
        if (remparts) corps.interieur_remparts = valeurs.interieur_remparts;
        setOccupe(true);
        try {
            const donnees = edition
                ? await modifierBatiment(batiment.id, corps)
                : await declarerBatiment({ ...corps, ville_id: villeId, type: valeurs.type });
            onEnregistre(donnees);
        } catch (error) {
            alerteErreur(edition ? "Modification impossible" : "Déclaration impossible", error);
        } finally {
            setOccupe(false);
        }
    };

    const incomplet = !valeurs.type || !valeurs.nom.trim()
        || (champs.includes("lits") && lits < 1)
        || (champs.includes("religion") && !valeurs.religion_id);

    return (
        <Modale
            ouverte={ouverte}
            titre={edition ? `Modifier « ${batiment.nom} »` : "Déclarer un bâtiment"}
            valider={edition ? "Enregistrer" : "Déclarer"}
            onFermer={onFermer}
            onValider={enregistrer}
            occupe={occupe}
            desactive={incomplet}
            large
        >
            <fieldset className="fieldset">
                <legend className="fieldset-legend">Bâtiment</legend>
                <select
                    className="select select-ghost bg-base-100 brightness-98 w-full"
                    value={valeurs.type}
                    onChange={(e) => changer("type", e.target.value)}
                    disabled={edition}
                    required
                    aria-label="Type de bâtiment"
                >
                    <option value="" disabled>Choisissez dans la liste</option>
                    {parCategorie.map(({ categorie, types }) => (
                        <optgroup key={categorie} label={catalogue.categories[categorie]}>
                            {types.map((t) => <option key={t.type} value={t.type}>{t.type === "logement" ? "Logement (maison, immeuble)" : t.label}</option>)}
                        </optgroup>
                    ))}
                </select>
                {edition ? <p className="label text-xs">Le type ne change pas : supprimez le bâtiment pour en déclarer un autre.</p> : null}
            </fieldset>

            <ResumeType type={type} catalogue={catalogue} />

            <fieldset className="fieldset">
                <legend className="fieldset-legend">Nom</legend>
                <input
                    type="text"
                    className="input input-ghost bg-base-100 brightness-98 w-full"
                    value={valeurs.nom}
                    maxLength={100}
                    placeholder="Ex. La forge du Val, Maison Dupré"
                    onChange={(e) => changer("nom", e.target.value)}
                    required
                    aria-label="Nom du bâtiment"
                />
            </fieldset>

            {champs.includes("lits") ? (
                <fieldset className="fieldset">
                    <legend className="fieldset-legend">Lits</legend>
                    <div className="flex items-center gap-3">
                        <input
                            type="number"
                            min={1}
                            className="input input-ghost bg-base-100 brightness-98 w-32"
                            value={valeurs.lits}
                            onChange={(e) => changer("lits", e.target.value)}
                            required
                            aria-label="Nombre de lits"
                        />
                        {lits >= 1 ? (
                            <span className="badge badge-soft badge-primary">
                                {lits >= seuil ? "Immeuble" : "Maison"} · {lits >= seuil ? catalogue.logements[1].points.UC : catalogue.logements[0].points.UC} UC
                            </span>
                        ) : null}
                    </div>
                </fieldset>
            ) : null}

            {champs.includes("religion") ? (
                <fieldset className="fieldset">
                    <legend className="fieldset-legend">Religion</legend>
                    <select
                        className="select select-ghost bg-base-100 brightness-98 w-full"
                        value={valeurs.religion_id}
                        onChange={(e) => changer("religion_id", e.target.value)}
                        required
                        aria-label="Religion du bâtiment"
                    >
                        <option value="" disabled>{religions === null ? "Chargement…" : "Choisissez une religion"}</option>
                        {(religions ?? []).map((religion) => <option key={religion.id} value={religion.id}>{religion.title}</option>)}
                    </select>
                    <p className="label text-xs">Les {UNITES.UR.court} du bâtiment vont à cette religion.</p>
                </fieldset>
            ) : null}

            {champs.includes("animaux") ? (
                <fieldset className="fieldset">
                    <legend className="fieldset-legend">Animaux</legend>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {catalogue.especes.map((espece) => (
                            <label key={espece.espece} className="flex flex-col gap-1">
                                <span className="text-sm">{espece.label}</span>
                                <input
                                    type="number"
                                    min={0}
                                    className="input input-ghost input-sm bg-base-100 brightness-98 w-full"
                                    value={valeurs.animaux[espece.espece] ?? ""}
                                    onChange={(e) => changerAnimal(espece.espece, e.target.value)}
                                    aria-label={`Nombre de ${espece.label.toLowerCase()}`}
                                />
                            </label>
                        ))}
                    </div>
                    <p className="label text-xs whitespace-normal">
                        Une espèce compte à partir de {catalogue.constantes.animaux_min} animaux. Une seule espèce : {catalogue.constantes.places_par_source} bâtiments alimentés ; plusieurs : {catalogue.constantes.places_paturage_mixte} en tout.
                    </p>
                </fieldset>
            ) : null}

            {remparts && type && type.type !== "remparts" ? (
                <label className="flex items-center gap-3 cursor-pointer">
                    <input type="checkbox" className="checkbox" checked={valeurs.interieur_remparts} onChange={(e) => changer("interieur_remparts", e.target.checked)} />
                    <span>À l'intérieur des remparts <span className="opacity-60 text-sm">(ne peut pas être occupé tant qu'ils tiennent)</span></span>
                </label>
            ) : null}
        </Modale>
    );
}
