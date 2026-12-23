import { useEffect, useRef } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

// ===== Fenêtre : le socle de toutes les modales du site =====
// En-tête (icône, titre, sous-titre, croix), corps qui défile, pied avec les boutons. L'en-tête et le pied restent
// toujours visibles : seul le corps défile, si bien que la croix, « Annuler » et le bouton de validation ne
// disparaissent jamais, même dans une longue fenêtre ou au-dessus du clavier d'un téléphone. Sur mobile, la fenêtre
// monte depuis le bas de l'écran et prend toute la largeur ; sur ordinateur, elle reste centrée.
//
// Deux façons de l'ouvrir :
// - pilotée par React : `ouverte` (vrai ou faux) et `onFermer`, appelé par la croix, Échap et le fond ;
// - à l'ancienne : un `id`, puis showModalID(id) ; `onFermer` est alors appelé après la fermeture.
//
// ton : « normal » (liseré or), « danger » (gueules : suppression), « succes » (sinople : validation).
// taille : « petite » (confirmation), « normale » (formulaire), « large » (chaînes, cartes),
// « tres-large » (deux colonnes : le formulaire et son effet).
// onSubmit : le corps et le pied forment alors un formulaire (le bouton type="submit" du pied l'envoie).
// erreur : texte affiché en haut du corps ; la fenêtre reste ouverte.
// classe : classes ajoutées à la boîte (ex. « alerte » pour utils/alerte.jsx).
// fondFerme : un clic à côté ferme la fenêtre (faux par défaut pour un formulaire, qu'on ne perd pas d'un clic).

const TAILLES = { petite: "max-w-md", normale: "", large: "sm:max-w-2xl", "tres-large": "sm:max-w-4xl" };

export default function Fenetre({
    id, ouverte, onFermer, titre, sousTitre = null, icone = null, ton = "normal", taille = "normale",
    erreur = null, onSubmit = null, pied = null, fondFerme, classe = "", children,
}) {
    const ref = useRef(null);
    const pilotee = ouverte !== undefined;
    const fermeAuFond = fondFerme ?? !onSubmit;

    useEffect(() => {
        const dialog = ref.current;
        if (!dialog || !pilotee) return;
        if (ouverte && !dialog.open) dialog.showModal();
        if (!ouverte && dialog.open) dialog.close();
    }, [ouverte, pilotee]);

    // Pilotée : c'est à la page de fermer (elle passe `ouverte` à faux) ; sinon la fenêtre se ferme elle-même
    const fermer = () => {
        if (pilotee) onFermer?.();
        else ref.current?.close();
    };

    const Corps = onSubmit ? "form" : "div";

    return (
        <dialog
            ref={ref}
            id={id}
            className="modal modal-bottom sm:modal-middle"
            aria-labelledby={id ? `${id}-titre` : undefined}
            onClose={pilotee ? undefined : onFermer}
            onCancel={pilotee ? (event) => { event.preventDefault(); fermer(); } : undefined}
        >
            <div className={`modal-box fenetre fenetre-${ton} ${TAILLES[taille] ?? ""} ${classe}`}>
                <div className="fenetre-tete">
                    {icone ? (
                        <span className="fenetre-pastille" aria-hidden="true"><FontAwesomeIcon icon={icone} /></span>
                    ) : null}
                    <div className="flex-1 min-w-0">
                        <h3 id={id ? `${id}-titre` : undefined} className="fenetre-titre">{titre}</h3>
                        {sousTitre ? <p className="text-sm opacity-70 break-words">{sousTitre}</p> : null}
                    </div>
                    <button type="button" className="btn btn-sm btn-circle btn-ghost shrink-0" aria-label="Fermer" title="Fermer" onClick={fermer}>
                        <FontAwesomeIcon icon="fa-solid fa-xmark" size="lg" />
                    </button>
                </div>
                <Corps className="fenetre-forme" onSubmit={onSubmit ?? undefined}>
                    <div className="fenetre-corps">
                        {erreur ? (
                            <div role="alert" className="alert alert-error alert-soft items-start">
                                <FontAwesomeIcon icon="fa-solid fa-circle-exclamation" className="mt-0.5" />
                                <span className="whitespace-pre-line">{erreur}</span>
                            </div>
                        ) : null}
                        {children}
                    </div>
                    {pied ? <div className="fenetre-pied">{pied}</div> : null}
                </Corps>
            </div>
            {fermeAuFond ? (
                <form method="dialog" className="modal-backdrop" onSubmit={pilotee ? (event) => { event.preventDefault(); fermer(); } : undefined}>
                    <button type="submit" tabIndex={-1}>Fermer</button>
                </form>
            ) : <div className="modal-backdrop" aria-hidden="true"></div>}
        </dialog>
    );
}
