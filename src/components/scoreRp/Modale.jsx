import { useEffect, useRef } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

// Fenêtre modale pilotée par React (ouverte tant que `ouverte` est vrai), au style des modales du site :
// titre centré, séparateur, croix de fermeture, boutons Annuler / valider en bas. Échap et la croix appellent onFermer.
export default function Modale({ ouverte, titre, onFermer, onValider, valider = "Enregistrer", occupe = false, desactive = false, large = false, children }) {
    const ref = useRef(null);

    useEffect(() => {
        const dialog = ref.current;
        if (!dialog) return;
        if (ouverte && !dialog.open) dialog.showModal();
        if (!ouverte && dialog.open) dialog.close();
    }, [ouverte]);

    const soumettre = (event) => {
        event.preventDefault();
        if (!occupe && !desactive) onValider();
    };

    return (
        <dialog ref={ref} className="modal" onClose={onFermer} onCancel={(event) => { event.preventDefault(); onFermer(); }}>
            <div className={`modal-box max-h-[90dvh] overflow-y-auto ${large ? "max-w-2xl" : ""}`}>
                <h3 className="flex justify-center w-full font-bold text-2xl px-8 text-center">{titre}</h3>
                <button className="btn btn-md btn-circle btn-ghost absolute right-4 top-4" type="button" onClick={onFermer} aria-label="Fermer">
                    <FontAwesomeIcon icon="fa-solid fa-xmark" size="xl" />
                </button>
                <div className="divider divider-neutral"></div>
                {ouverte ? (
                    <form onSubmit={soumettre} className="flex flex-col gap-4">
                        {children}
                        <div className="modal-action">
                            <button type="button" className="btn btn-ghost" onClick={onFermer}>Annuler</button>
                            <button type="submit" className="btn btn-primary" disabled={occupe || desactive}>
                                {occupe ? <span className="loading loading-spinner loading-sm"></span> : null}
                                {valider}
                            </button>
                        </div>
                    </form>
                ) : null}
            </div>
        </dialog>
    );
}
