import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import Fenetre from "@/components/ui/Fenetre";

// Composants des messages et questions de utils/fenetres.jsx (toast, confirmer, demander), montés par ces fonctions.

const TYPES = {
    succes: "fa-solid fa-check",
    info: "fa-solid fa-info",
    erreur: "fa-solid fa-xmark",
};

// Classes communes avec les questions de utils/alerte.jsx (lues par les tests)
const ALERTE = { succes: "success", erreur: "error", info: "info" };

export function Toasts({ brancher }) {
    const [messages, setMessages] = useState([]);
    useEffect(() => {
        // Un message à la fois (comme une alerte) ; null : tout retirer
        brancher((message) => setMessages(message ? [message] : []));
    }, [brancher]);
    const retirer = (id) => setMessages((prev) => prev.filter((m) => m.id !== id));
    return messages.map((m) => (
        <div key={m.id} className={`toast-message toast-${m.type} alerte alerte-${ALERTE[m.type] ?? "info"}`} role={m.type === "erreur" ? "alert" : "status"}>
            <span className="toast-pastille" aria-hidden="true"><FontAwesomeIcon icon={TYPES[m.type] ?? TYPES.info} /></span>
            <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                <strong className="break-words">{m.titre}</strong>
                {m.texte ? <span className="text-sm opacity-80 break-words">{m.texte}</span> : null}
            </div>
            <button type="button" className="btn btn-xs btn-circle btn-ghost text-inherit alerte-confirm" aria-label="Fermer le message" onClick={() => retirer(m.id)}>
                <FontAwesomeIcon icon="fa-solid fa-xmark" />
            </button>
            {m.duree ? <span className="toast-barre" style={{ animationDuration: `${m.duree}ms` }} onAnimationEnd={() => retirer(m.id)} /> : null}
        </div>
    ));
}

export function Confirmation({ titre, texte, valider, danger, icone, onFin }) {
    const [ouverte, setOuverte] = useState(true);
    const finir = (reponse) => { setOuverte(false); onFin(reponse); };
    return (
        <Fenetre
            ouverte={ouverte}
            onFermer={() => finir(false)}
            titre={titre}
            icone={icone ?? (danger ? "fa-solid fa-trash" : "fa-solid fa-circle-question")}
            ton={danger ? "danger" : "normal"}
            taille="petite"
            pied={(
                <>
                    <button type="button" className="btn btn-ghost" autoFocus onClick={() => finir(false)}>Annuler</button>
                    <button type="button" className={`btn ${danger ? "btn-error" : "btn-primary"}`} onClick={() => finir(true)}>{valider}</button>
                </>
            )}
        >
            {texte ? <p className="whitespace-pre-line">{texte}</p> : null}
        </Fenetre>
    );
}

export function Question({ titre, sousTitre, label, aide, valeur, longue, requis, valider, icone, onFin }) {
    const [ouverte, setOuverte] = useState(true);
    const [texte, setTexte] = useState(valeur ?? "");
    const finir = (reponse) => { setOuverte(false); onFin(reponse); };
    const vide = requis && !texte.trim();
    const champ = { value: texte, onChange: (event) => setTexte(event.target.value), required: requis, autoFocus: true };
    return (
        <Fenetre
            ouverte={ouverte}
            onFermer={() => finir(null)}
            titre={titre}
            sousTitre={sousTitre}
            icone={icone}
            taille="petite"
            onSubmit={(event) => { event.preventDefault(); if (!vide) finir(texte.trim()); }}
            pied={(
                <>
                    <button type="button" className="btn btn-ghost" onClick={() => finir(null)}>Annuler</button>
                    <button type="submit" className="btn btn-primary" disabled={vide}>{valider}</button>
                </>
            )}
        >
            <label className="flex flex-col gap-1.5">
                <span className="font-semibold text-sm">{label}{requis ? " *" : ""}</span>
                {longue
                    ? <textarea className="textarea w-full" rows={4} {...champ} />
                    : <input className="input w-full" {...champ} />}
                {aide ? <span className="text-sm opacity-70">{aide}</span> : null}
            </label>
        </Fenetre>
    );
}
