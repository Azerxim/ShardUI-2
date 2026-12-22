import { useEffect, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import Modale from "@/components/scoreRp/Modale";
import { declarerBatiment, getCommerces, getReligions, modifierBatiment } from "@/services/api";
import { ORDRE_CATEGORIES, UNITES, iconeBatiment, pointsTexte } from "@/config/scoreRp";
import Choix from "@/components/ui/Choix";
import { messageErreur } from "@/utils/alerteErreur";
import { getSessionUser } from "@/services/session";

// ===== Déclarer ou modifier un bâtiment =====
// Type choisi dans le catalogue (non modifiable ensuite : maison ou immeuble pour un logement, sans compter les lits),
// nom libre et facultatif (vide : l'API reprend le libellé du type), puis seulement les champs utiles au type : religion d'un bâtiment religieux, animaux d'un pâturage,
// commerce qui exploite une source (facultatif, sans effet sur le score), et
// « dans les remparts » si la ville en a. L'API refuse ce qui enfreint une règle (limite par ville…) : son message
// s'affiche tel quel. onEnregistre(score de la ville recalculé).

const vide = { type: "", nom: "", religion_id: "", commerce_id: "", animaux: {}, interieur_remparts: false };

function ResumeType({ type, catalogue }) {
    if (!type) return null;
    const items = Object.fromEntries([...catalogue.items_finis, ...(catalogue.items_complexes ?? [])].map((item) => [item.item, item]));
    const bruts = Object.fromEntries(catalogue.items_bruts.map((item) => [item.item, item.label]));
    const libelle = (cle) => catalogue.batiments.find((t) => t.type === cle)?.label ?? cle;
    const lignes = [];
    const points = Object.entries(type.points || {}).filter(([, v]) => v);
    // « coton|laine » : « coton ou laine »
    const ingredient = (cle) => cle.split("|").map((i) => (bruts[i] ?? items[i]?.label ?? i).toLowerCase()).join(" ou ");
    if (points.length) lignes.push(`Rapporte ${points.map(([u, v]) => `${v} ${u}`).join(" et ")}.`);
    if (type.emplacements) lignes.push(`Reçoit ${type.emplacements} item${type.emplacements > 1 ? "s" : ""} de l'inventaire au plus.`);
    if (type.categorie === "source") lignes.push(`Produit ${type.places ?? catalogue.constantes.places_par_source} items d'un seul type dans l'inventaire${type.type === "paturage" ? ", selon ses animaux" : ` : ${type.produit.map((i) => bruts[i]).join(", ")}`}.`);
    if (type.categorie === "bonus") {
        lignes.push(`Produit ${type.production_max ?? catalogue.constantes.production_max} items au plus, pris dans l'inventaire :`);
        for (const recette of type.recettes ?? []) {
            const item = items[recette.item];
            lignes.push(`· ${item?.label} (+${item?.points} ${item?.unite}) : ${Object.entries(recette.entrees).map(([i, n]) => `${n} ${ingredient(i)}`).join(" + ")}`);
        }
    }
    if (type.cout_civil) lignes.push(`Emploie ${type.cout_civil} habitant${type.cout_civil > 1 ? "s" : ""} : −${type.cout_civil} UC pour la ville.`);
    if (type.sans_source) lignes.push(`Produit 1 ${items[type.item]?.label} sans source : +${items[type.item]?.points ?? catalogue.constantes.points_par_item} ${items[type.item]?.unite} pour ${type.renforce.map(libelle).join(", ")}.`);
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

export default function BatimentFormModal({ ouverte, batiment = null, villeId, catalogue, remparts = false, typeInitial = null, onFermer, onEnregistre }) {
    // Montée à l'ouverture (clé changée à chaque fois) : les valeurs de départ viennent du bâtiment modifié
    const [valeurs, setValeurs] = useState(() => batiment ? {
        type: batiment.type,
        nom: batiment.nom,
        religion_id: batiment.religion?.id ?? "",
        commerce_id: batiment.commerce?.id ?? "",
        animaux: batiment.animaux ?? {},
        interieur_remparts: Boolean(batiment.interieur_remparts),
    } : { ...vide, ...(typeInitial ? { type: typeInitial } : {}) });
    const [religions, setReligions] = useState(null);
    const [commerces, setCommerces] = useState(null);
    const [occupe, setOccupe] = useState(false);
    const [erreur, setErreur] = useState(null);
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

    // Commerces qu'on peut choisir : ceux que l'on dirige, soi-même ou par leur commerce dirigeant (tous pour les
    // modérateurs RP et les administrateurs) ; même règle que l'API (_commerce_exploitant)
    const estSource = type?.categorie === "source";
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

    const parCategorie = useMemo(() => ORDRE_CATEGORIES
        .map((categorie) => ({ categorie, types: (catalogue?.batiments ?? []).filter((t) => t.categorie === categorie) }))
        .filter(({ types }) => types.length), [catalogue]);

    const changer = (cle, valeur) => setValeurs((prev) => ({ ...prev, [cle]: valeur }));
    const changerAnimal = (espece, valeur) => setValeurs((prev) => ({ ...prev, animaux: { ...prev.animaux, [espece]: valeur === "" ? "" : Math.max(0, Number.parseInt(valeur, 10) || 0) } }));

    const enregistrer = async () => {
        const corps = { nom: valeurs.nom.trim() };
        if (champs.includes("religion")) corps.religion_id = Number(valeurs.religion_id) || null;
        // Envoyé seulement s'il change : un commerce privé, que l'on ne voit pas, n'est pas retiré par mégarde
        if (estSource && String(valeurs.commerce_id) !== String(batiment?.commerce?.id ?? "")) corps.commerce_id = Number(valeurs.commerce_id) || null;
        if (champs.includes("animaux")) corps.animaux = Object.fromEntries(Object.entries(valeurs.animaux).filter(([, n]) => n !== "" && n > 0));
        if (remparts) corps.interieur_remparts = valeurs.interieur_remparts;
        setOccupe(true);
        setErreur(null);
        try {
            const donnees = edition
                ? await modifierBatiment(batiment.id, corps)
                : await declarerBatiment({ ...corps, ville_id: villeId, type: valeurs.type });
            onEnregistre(donnees);
        } catch (error) {
            // Dans la fenêtre, qui reste ouverte avec ce qui a été saisi
            setErreur(`${edition ? "Modification impossible" : "Déclaration impossible"} : ${messageErreur(error)}`);
        } finally {
            setOccupe(false);
        }
    };

    const incomplet = !valeurs.type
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
            erreur={erreur}
        >
            <fieldset className="fieldset">
                <legend className="fieldset-legend">Bâtiment</legend>
                <Choix
                    label="Type de bâtiment"
                    name="type-batiment"
                    forme={edition ? "boutons" : "catalogue"}
                    groupes={catalogue.categories}
                    options={(edition ? (type ? [type] : []) : parCategorie.flatMap(({ types }) => types)).map((t) => ({
                        value: t.type,
                        label: t.label,
                        groupe: t.categorie,
                        icone: iconeBatiment(t.type, t.categorie),
                        detail: pointsTexte(t.points) === "aucun point" ? null : pointsTexte(t.points),
                    }))}
                    value={valeurs.type}
                    required
                    onChange={(v) => changer("type", v)}
                />
                {edition ? <p className="label text-xs">Le type ne change pas : supprimez le bâtiment pour en déclarer un autre.</p> : null}
            </fieldset>

            <ResumeType type={type} catalogue={catalogue} />

            <fieldset className="fieldset">
                <legend className="fieldset-legend">Nom <span className="font-normal opacity-60">(facultatif)</span></legend>
                <input
                    type="text"
                    className="input input-ghost bg-base-100 brightness-98 w-full"
                    value={valeurs.nom}
                    maxLength={100}
                    placeholder="Ex. La forge du Val, Maison Dupré"
                    onChange={(e) => changer("nom", e.target.value)}
                    aria-label="Nom du bâtiment"
                />
                <p className="label text-xs">Laissé vide, le bâtiment prend le nom de son type{type ? ` (« ${type.label} »)` : ""}.</p>
            </fieldset>

            {champs.includes("religion") ? (
                <fieldset className="fieldset">
                    <legend className="fieldset-legend">Religion</legend>
                    {religions === null ? <p className="italic opacity-70">Chargement…</p> : (
                        <Choix
                            label="Religion du bâtiment"
                            name="religion-batiment"
                            options={religions.map((religion) => ({ value: religion.id, label: religion.title, icone: religion.icon || "fa-solid fa-place-of-worship", couleur: religion.color || null }))}
                            value={valeurs.religion_id}
                            required
                            onChange={(v) => changer("religion_id", v)}
                        />
                    )}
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
                        Une espèce compte à partir de {catalogue.constantes.animaux_min} animaux. Le pâturage produit {type.places ?? catalogue.constantes.places_par_source} items d'un type que donnent ses espèces (laine, lait, œufs…).
                    </p>
                </fieldset>
            ) : null}

            {estSource ? (
                <fieldset className="fieldset">
                    <legend className="fieldset-legend">Commerce exploitant <span className="font-normal opacity-60">(facultatif)</span></legend>
                    {commerces === null ? <p className="italic opacity-70">Chargement…</p> : choixCommerces.length === 0 ? (
                        <p className="opacity-70">Vous ne dirigez aucun commerce.</p>
                    ) : (
                        <Choix
                            label="Commerce exploitant"
                            name="commerce-batiment"
                            options={choixCommerces.map((commerce) => ({ value: commerce.id, label: commerce.title, icone: "fa-solid fa-shop" }))}
                            value={valeurs.commerce_id}
                            onChange={(v) => changer("commerce_id", v)}
                        />
                    )}
                    <p className="label text-xs whitespace-normal">Un commerce que vous dirigez, sur la fiche duquel la source s'affichera. Le score ne change pas.</p>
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
