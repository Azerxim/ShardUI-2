import { useEffect, useId, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

// Choix d'une valeur sans liste déroulante : tous les choix sont de vrais boutons radio (clavier, lecteur d'écran).
// La forme suit le nombre de choix (maquette « Sans listes déroulantes » de la refonte des modales) :
//   - 2 à 5 choix : des boutons, tous visibles (une ligne d'explication avec opt.aide) ;
//   - plus de 5 : une liste posée dans la fenêtre, avec une recherche au-delà de 8 choix ;
//   - plus de 8 choix rangés par opt.groupe : un catalogue, des pastilles de catégorie et des tuiles.
// options : [{ value, label, aide?, detail?, icone?, couleur?, groupe?, disabled? }]
//   icone : nom FontAwesome (ou dessin au même format) ; teinte : sa couleur
//   detail : texte court à droite (« 4 villes », « +5 UC ») ; couleur : pastille (blason d'une entité)
// value : valeur choisie (comparée en texte) ; onChange(valeur en texte, "" pour aucune)
// required : sinon un premier choix « vide » (libellé vide, « Aucun » par défaut) permet de ne rien choisir
// Un seul choix possible et requis : il est choisi d'office.
// champ : nom du champ du formulaire (attribut data-champ, lu par les tests)
// forme : "boutons" | "liste" | "catalogue" pour forcer la forme ; groupes : libellés des groupes { clé: libellé }
export default function Choix({ label, options = [], value, onChange, required = false, vide = "Aucun", forme = null, groupes = {}, name = null, recherche = null, champ = null }) {
    const auto = useId();
    const nom = name || `choix-${auto}`;
    const [filtre, setFiltre] = useState("");
    const [groupe, setGroupe] = useState("");
    const choisie = value === null || value === undefined ? "" : String(value);

    const tous = useMemo(
        () => (required ? options : [{ value: "", label: vide, icone: "fa-solid fa-ban" }, ...options]),
        [options, required, vide],
    );
    const groupesPresents = useMemo(() => [...new Set(options.map((opt) => opt.groupe).filter(Boolean))], [options]);
    const laForme = forme
        ?? (groupesPresents.length > 1 && options.length > 8 ? "catalogue" : tous.length <= 5 ? "boutons" : "liste");
    const avecRecherche = recherche ?? (laForme !== "boutons" && options.length > 8);

    // Un seul choix requis : choisi d'office
    const unique = required && options.length === 1 && !options[0].disabled ? String(options[0].value) : null;
    useEffect(() => {
        if (unique !== null && choisie !== unique) onChange(unique);
    }, [unique, choisie, onChange]);

    const texte = filtre.trim().toLocaleLowerCase("fr");
    const visibles = tous.filter((opt) => {
        if (texte && !String(opt.label).toLocaleLowerCase("fr").includes(texte)) return false;
        if (laForme === "catalogue" && groupe && !texte && opt.groupe !== groupe) return false;
        return true;
    });

    const tuile = (opt) => {
        const v = String(opt.value);
        const actif = v === choisie;
        return (
            <label key={v || "-"} className={`choix ${actif ? "choix-actif" : ""} ${opt.disabled ? "choix-inactif" : ""} ${laForme === "catalogue" ? "choix-tuile" : ""}`}>
                <input
                    type="radio"
                    className="sr-only"
                    name={nom}
                    aria-label={String(opt.label)}
                    value={v}
                    checked={actif}
                    disabled={opt.disabled}
                    required={required}
                    onChange={() => onChange(v)}
                />
                {opt.couleur
                    ? <span className="choix-blason" style={{ background: opt.couleur }} aria-hidden="true"></span>
                    : opt.icone ? <FontAwesomeIcon icon={opt.icone} className="choix-icone" style={opt.teinte ? { "--case-couleur": opt.teinte } : undefined} fixedWidth /> : null}
                <span className="choix-texte">
                    <span className="choix-label">{opt.label}</span>
                    {opt.aide ? <span className="choix-aide">{opt.aide}</span> : null}
                </span>
                {opt.detail ? <span className="choix-detail">{opt.detail}</span> : null}
                {actif && laForme !== "catalogue" ? <FontAwesomeIcon icon="fa-solid fa-circle-check" className="choix-coche" /> : null}
            </label>
        );
    };

    const avecAide = tous.some((opt) => opt.aide);
    return (
        <div className="choix-bloc" data-champ={champ || undefined}>
            {avecRecherche ? (
                <label className="input input-ghost bg-base-100 brightness-98 w-full">
                    <FontAwesomeIcon icon="fa-solid fa-magnifying-glass" className="opacity-60" />
                    <input type="search" value={filtre} onChange={(e) => setFiltre(e.target.value)} placeholder="Rechercher…" aria-label="Rechercher un choix" />
                </label>
            ) : null}
            {laForme === "catalogue" ? (
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Catégories">
                    {["", ...groupesPresents].map((g) => (
                        <button key={g || "-"} type="button" aria-pressed={groupe === g} onClick={() => setGroupe(g)} className={`btn btn-sm rounded-full ${groupe === g ? "btn-neutral" : "btn-ghost bg-base-100"}`}>
                            {g ? (groupes[g] ?? g) : "Tous"}
                        </button>
                    ))}
                </div>
            ) : null}
            <div
                role="radiogroup"
                aria-label={label}
                aria-required={required || undefined}
                className={laForme === "catalogue" ? "choix-grille" : laForme === "liste" ? "choix-liste" : avecAide ? "choix-pile" : "choix-boutons"}
            >
                {laForme === "catalogue" && !groupe && !texte
                    // Tous : les tuiles rangées sous le titre de leur catégorie
                    ? [...(required ? [] : [""]), ...groupesPresents].map((g) => {
                        const tuiles = visibles.filter((opt) => (opt.groupe ?? "") === g || (g === "" && String(opt.value) === ""));
                        if (tuiles.length === 0) return null;
                        return (
                            <div key={g || "-"} className="contents">
                                {g ? <p className="choix-titre-groupe">{groupes[g] ?? g}</p> : null}
                                {tuiles.map(tuile)}
                            </div>
                        );
                    })
                    : visibles.map(tuile)}
                {visibles.length === 0 ? <p className="italic opacity-70 px-1">{texte ? `Aucun choix ne contient « ${filtre.trim()} ».` : "Aucun choix disponible."}</p> : null}
            </div>
            {avecRecherche && texte && visibles.length > 0 ? (
                <p className="text-sm opacity-70">{visibles.length} sur {tous.length} contiennent « {filtre.trim()} ».</p>
            ) : null}
        </div>
    );
}
