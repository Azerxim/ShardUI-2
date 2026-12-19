import { useState } from "react";

import Fenetre from "@/components/ui/Fenetre";
import Choix from "@/components/ui/Choix";

// Question posée par utils/alerte.jsx (remplaçant de SweetAlert2) : une petite fenêtre du site, avec au plus un
// champ (texte, texte long, choix, case à cocher) et deux ou trois boutons. Les classes alerte-* servent aux tests.

const ICONES = {
    success: "fa-solid fa-check",
    error: "fa-solid fa-xmark",
    warning: "fa-solid fa-triangle-exclamation",
    info: "fa-solid fa-info",
    question: "fa-solid fa-circle-question",
};

// Bouton de validation rouge (gueules) pour ce qui détruit ou retire
const DESTRUCTEUR = /suppr|retir|exclu|quitt|dissou|efface|annuler l|renonc|refus|révoqu|rompre|ferm/i;

export default function Alerte({ options, onFin }) {
    const {
        icon, title, text, input, inputOptions, inputPlaceholder, inputLabel, inputValue, inputValidator,
        confirmButtonText = "OK", cancelButtonText = "Annuler", denyButtonText = "Non",
        showCancelButton = false, showDenyButton = false,
    } = options;
    const [ouverte, setOuverte] = useState(true);
    const [valeur, setValeur] = useState(() => {
        if (input === "checkbox") return Boolean(inputValue);
        return inputValue === undefined || inputValue === null ? "" : String(inputValue);
    });
    const [erreur, setErreur] = useState(null);
    const [occupe, setOccupe] = useState(false);

    const finir = (resultat) => {
        setOuverte(false);
        onFin(resultat);
    };
    const annuler = () => finir({ isConfirmed: false, isDenied: false, isDismissed: true, value: undefined });

    const valider = async (event) => {
        event?.preventDefault();
        const value = input === "checkbox" ? (valeur ? 1 : 0) : input ? valeur : true;
        if (inputValidator) {
            setOccupe(true);
            const message = await inputValidator(value);
            setOccupe(false);
            if (message) {
                setErreur(message);
                return;
            }
        }
        finir({ isConfirmed: true, isDenied: false, isDismissed: false, value });
    };

    const danger = icon === "warning" || (showCancelButton && DESTRUCTEUR.test(confirmButtonText));
    const ton = danger ? "danger" : icon === "success" ? "succes" : "normal";
    const etiquette = inputLabel || inputPlaceholder || title;
    // inputOptions : { valeur: libellé } ou Map ; une Map imbriquée est un groupe (son libellé est la clé)
    const entrees = (o) => (o instanceof Map ? [...o.entries()] : Object.entries(o || {}));
    const options_ = entrees(inputOptions).flatMap(([cle, val]) => (val instanceof Map || (val && typeof val === "object")
        ? entrees(val).map(([value, label]) => ({ value, label, groupe: cle }))
        : [{ value: cle, label: val }]));
    const choixVide = input === "select" && !valeur;

    let champ = null;
    if (input === "text" || input === "email" || input === "number") {
        champ = <input type={input} className="input input-ghost bg-base-100 brightness-98 w-full alerte-input" value={valeur} placeholder={inputPlaceholder} aria-label={etiquette} autoFocus onChange={(e) => setValeur(e.target.value)} />;
    } else if (input === "textarea") {
        champ = <textarea className="textarea textarea-ghost bg-base-100 brightness-98 w-full alerte-textarea" rows={4} value={valeur} placeholder={inputPlaceholder} aria-label={etiquette} autoFocus onChange={(e) => setValeur(e.target.value)} />;
    } else if (input === "select") {
        champ = (
            <div className="alerte-select">
                <Choix label={etiquette} champ="alerte" forme={options_.length > 5 ? "liste" : null} options={options_.map((opt) => ({ ...opt, aide: opt.groupe }))} value={valeur} required onChange={setValeur} />
            </div>
        );
    } else if (input === "checkbox") {
        champ = (
            <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" className="checkbox checkbox-primary alerte-checkbox" checked={valeur} onChange={(e) => setValeur(e.target.checked)} />
                <span>{inputPlaceholder}</span>
            </label>
        );
    }

    return (
        <Fenetre
            ouverte={ouverte}
            onFermer={annuler}
            titre={title || text}
            icone={ICONES[icon] ?? "fa-solid fa-circle-question"}
            ton={ton}
            taille="petite"
            classe={`alerte alerte-${icon || "question"}`}
            erreur={erreur}
            onSubmit={valider}
            pied={(
                <>
                    {showCancelButton ? <button type="button" className="btn btn-ghost alerte-cancel" autoFocus={!input} onClick={annuler}>{cancelButtonText}</button> : null}
                    {showDenyButton ? <button type="button" className="btn btn-outline alerte-deny" onClick={() => finir({ isConfirmed: false, isDenied: true, isDismissed: false, value: false })}>{denyButtonText}</button> : null}
                    <button type="submit" className={`btn ${danger ? "btn-error" : "btn-primary"} alerte-confirm`} disabled={occupe || choixVide}>{confirmButtonText}</button>
                </>
            )}
        >
            {title && text ? <p className="whitespace-pre-line">{text}</p> : null}
            {champ}
        </Fenetre>
    );
}
