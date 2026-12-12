import { useEffect, useId, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import { PALETTE_COULEURS, couleurValide, encreSur, nomCouleur, normaliserHex } from "@/utils/couleurFiche";

// Sélecteur de couleur du site : aperçu, palette de la charte (émaux et teintures, PALETTE_COULEURS), code hexadécimal
// et sélecteur du navigateur pour toute autre couleur. Remplace les <input type="color"> bruts.
//  value / onChange(couleur) : couleur CSS ("#b3263a"), "" = aucune ;
//  allowEmpty : couleur facultative (bouton « Retirer », aperçu en damier tant qu'aucune n'est choisie) ;
//  compact : une pastille qui déplie la palette (barres d'outils), sinon tout est affiché (formulaires) ;
//  name : porté par le sélecteur natif (formulaires et tests qui le cherchent par son nom).
export default function ColorPicker({ value = "", onChange = () => { }, label = "Couleur", name, required = false, allowEmpty = false, compact = false }) {
    const [ouvert, setOuvert] = useState(false);
    const racine = useRef(null);

    // Variante compacte : se referme au clic à l'extérieur ou sur Échap
    useEffect(() => {
        if (!compact || !ouvert) return undefined;
        const fermer = (event) => {
            if (event.type === "keydown" ? event.key === "Escape" : !racine.current?.contains(event.target)) setOuvert(false);
        };
        document.addEventListener("mousedown", fermer);
        document.addEventListener("keydown", fermer);
        return () => {
            document.removeEventListener("mousedown", fermer);
            document.removeEventListener("keydown", fermer);
        };
    }, [compact, ouvert]);

    const panneau = <PanneauCouleur value={value} onChange={onChange} label={label} name={name} required={required} allowEmpty={allowEmpty} />;
    if (!compact) return panneau;

    return (
        <div ref={racine} className="relative inline-flex">
            <button
                type="button"
                className="flex items-center gap-2 h-8 pl-1 pr-2 rounded-3xl bg-base-100 brightness-98 cursor-pointer"
                aria-expanded={ouvert}
                aria-label={`${label} : ${libelle(value)}`}
                onClick={() => setOuvert((etat) => !etat)}
            >
                <Pastille couleur={value} taille="w-6 h-6" />
                <FontAwesomeIcon icon={ouvert ? "fa-solid fa-chevron-up" : "fa-solid fa-chevron-down"} className="text-xs opacity-60" />
            </button>
            {ouvert ? (
                <div className="absolute left-0 top-full mt-2 z-50 w-72 max-w-[calc(100vw-2rem)] bg-base-100 rounded-2xl shadow-lg p-3 border border-base-300">
                    {panneau}
                </div>
            ) : null}
        </div>
    );
}

// Libellé lu par les lecteurs d'écran : nom de la palette, sinon le code
function libelle(couleur) {
    if (!couleur) return "aucune";
    const nom = nomCouleur(couleur);
    return nom ? `${nom} (${couleur})` : couleur;
}

// Aperçu d'une couleur ; damier quand il n'y en a pas
function Pastille({ couleur, taille = "w-10 h-10", children = null }) {
    const valide = couleurValide(couleur);
    return (
        <span
            className={`${taille} shrink-0 inline-flex items-center justify-center rounded-full border border-base-content/20`}
            style={valide ? { backgroundColor: valide, color: encreSur(valide) } : {
                backgroundImage: "repeating-conic-gradient(var(--color-base-300) 0 25%, var(--color-base-100) 0 50%)",
                backgroundSize: "10px 10px",
            }}
            aria-hidden="true"
        >
            {children}
        </span>
    );
}

function PanneauCouleur({ value, onChange, label, name, required, allowEmpty }) {
    const idHex = useId();
    // Saisie du code en cours : appliquée dès qu'elle forme une couleur valide
    const [saisie, setSaisie] = useState(value || "");
    // Couleur changée ailleurs (palette, sélecteur du navigateur, « Retirer ») : la saisie la reprend, sauf si elle
    // l'écrit déjà autrement (« B3263A » pendant la frappe)
    const [valeurVue, setValeurVue] = useState(value);
    if (valeurVue !== value) {
        setValeurVue(value);
        if (!(saisie && normaliserHex(saisie) === normaliserHex(value))) setSaisie(value || "");
    }
    const saisieInvalide = saisie.trim() !== "" && !normaliserHex(saisie);
    const actuelle = normaliserHex(value);
    const nom = nomCouleur(value);

    return (
        <div className="flex flex-col gap-3 w-full min-w-0">
            <div className="flex flex-row flex-wrap items-center gap-2 min-w-0">
                <Pastille couleur={value}>
                    {couleurValide(value) ? <span className="text-sm font-bold">Aa</span> : null}
                </Pastille>
                <div className="flex flex-col min-w-0 grow basis-24">
                    <label htmlFor={idHex} className="text-xs opacity-70">
                        {value ? (nom ?? "Couleur personnalisée") : allowEmpty ? "Aucune couleur" : "Code de la couleur"}
                    </label>
                    <input
                        id={idHex}
                        type="text"
                        inputMode="text"
                        autoComplete="off"
                        spellCheck={false}
                        maxLength={7}
                        placeholder="#rrggbb"
                        value={saisie}
                        aria-label={`${label} : code hexadécimal`}
                        aria-invalid={saisieInvalide || undefined}
                        className={`input input-sm input-ghost bg-base-100 brightness-98 font-mono w-full max-w-32 ${saisieInvalide ? "input-error" : ""}`}
                        onChange={(e) => {
                            setSaisie(e.target.value);
                            const hex = normaliserHex(e.target.value);
                            if (hex) onChange(hex);
                            else if (allowEmpty && e.target.value.trim() === "") onChange("");
                        }}
                        onBlur={() => setSaisie(value || "")}
                    />
                </div>
                <div className="flex flex-row gap-1 shrink-0">
                    {/* Toute autre couleur : le sélecteur du navigateur, posé invisible sur le bouton */}
                    <label className="btn btn-sm btn-ghost rounded-3xl relative overflow-hidden" title="Autre couleur">
                        <FontAwesomeIcon icon="fa-solid fa-eye-dropper" />
                        <span className="sr-only sm:not-sr-only">Autre</span>
                        <input
                            type="color"
                            name={name}
                            required={required}
                            value={actuelle || "#000000"}
                            onChange={(e) => onChange(e.target.value)}
                            aria-label={`${label} : autre couleur`}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        />
                    </label>
                    {allowEmpty && value ? (
                        <button type="button" className="btn btn-sm btn-ghost rounded-3xl" onClick={() => onChange("")}>
                            Retirer
                        </button>
                    ) : null}
                </div>
            </div>

            {PALETTE_COULEURS.map(({ groupe, couleurs }) => (
                <div key={groupe} className="flex flex-col gap-1 min-w-0">
                    <span className="text-xs opacity-70">{groupe}</span>
                    <div className="flex flex-row flex-wrap gap-1.5" role="group" aria-label={`${label} : ${groupe.toLowerCase()}`}>
                        {couleurs.map((couleur) => {
                            const choisie = actuelle === couleur.valeur;
                            return (
                                <button
                                    key={couleur.valeur}
                                    type="button"
                                    title={`${couleur.nom} (${couleur.valeur})`}
                                    aria-label={couleur.nom}
                                    aria-pressed={choisie}
                                    onClick={() => onChange(couleur.valeur)}
                                    className={`w-7 h-7 rounded-full border border-base-content/20 inline-flex items-center justify-center cursor-pointer transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-base-content ${choisie ? "ring-2 ring-offset-2 ring-offset-base-100 ring-base-content" : ""}`}
                                    style={{ backgroundColor: couleur.valeur, color: encreSur(couleur.valeur) }}
                                >
                                    {choisie ? <FontAwesomeIcon icon="fa-solid fa-check" className="text-xs" /> : null}
                                </button>
                            );
                        })}
                    </div>
                </div>
            ))}

            {allowEmpty && !value ? (
                <span className="text-xs opacity-70">Aucune couleur choisie : la couleur par défaut s'applique.</span>
            ) : null}
        </div>
    );
}
