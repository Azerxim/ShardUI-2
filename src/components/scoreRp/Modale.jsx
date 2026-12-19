import Fenetre from "@/components/ui/Fenetre";

// Fenêtre modale pilotée par React (ouverte tant que `ouverte` est vrai), sur le socle des fenêtres du site
// (components/ui/Fenetre.jsx) : en-tête et pied toujours visibles, Annuler / valider en bas. Échap et la croix
// appellent onFermer. erreur : message affiché en haut de la fenêtre, qui reste ouverte.
export default function Modale({ ouverte, titre, onFermer, onValider, valider = "Enregistrer", occupe = false, desactive = false, large = false, icone = null, sousTitre = null, erreur = null, children }) {
    const soumettre = (event) => {
        event.preventDefault();
        if (!occupe && !desactive) onValider();
    };

    return (
        <Fenetre
            ouverte={ouverte}
            onFermer={onFermer}
            titre={titre}
            sousTitre={sousTitre}
            icone={icone}
            taille={large ? "large" : "normale"}
            erreur={erreur}
            onSubmit={soumettre}
            pied={(
                <>
                    <button type="button" className="btn btn-ghost" onClick={onFermer}>Annuler</button>
                    <button type="submit" className="btn btn-primary" disabled={occupe || desactive}>
                        {occupe ? <span className="loading loading-spinner loading-sm"></span> : null}
                        {valider}
                    </button>
                </>
            )}
        >
            {ouverte ? children : null}
        </Fenetre>
    );
}
