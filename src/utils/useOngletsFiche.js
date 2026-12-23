import { useCallback, useEffect, useState } from "react";

// Onglets d'une fiche (civilisation, ville, quartier, commerce, religion, personnage, alliance, guerre, maison) : l'adresse suit l'onglet ouvert (#economie…) et un lien vers une
// section intérieure (#batiments, #commerce…) ouvre l'onglet qui la contient, puis y descend. Les panneaux fermés restent
// montés (PanneauOnglet) : on retrouve l'onglet d'une section par son panneau. `cle` relance le suivi (autre fiche).
const ancreActuelle = () => decodeURIComponent(window.location.hash.slice(1));

export function useOngletsFiche(onglets, prefixe, cle) {
    const existe = (id) => onglets.some((onglet) => onglet.id === id);
    const [onglet, setOnglet] = useState(() => (existe(ancreActuelle()) ? ancreActuelle() : onglets[0].id));

    // replaceState : l'adresse suit l'onglet sans faire défiler la page ni allonger l'historique
    const ouvrirOnglet = useCallback((ongletId) => {
        setOnglet(ongletId);
        window.history.replaceState(null, "", `#${ongletId}`);
    }, []);

    // Ancre d'une section intérieure : les sections se chargent chacune de leur côté, on attend qu'elle existe (5 s au plus)
    useEffect(() => {
        let minuteur = null;
        const ongletDeElement = (ancre) => {
            const panneau = document.getElementById(ancre)?.closest('[role="tabpanel"]');
            const id = panneau?.id?.startsWith(`${prefixe}-`) ? panneau.id.slice(prefixe.length + 1) : null;
            return onglets.some((o) => o.id === id) ? id : null;
        };
        const suivre = () => {
            const ancre = ancreActuelle();
            if (!ancre) return;
            if (onglets.some((o) => o.id === ancre)) {
                setOnglet(ancre);
                // Section du même nom que son onglet (#batiments) : on y descend quand elle s'affiche
                let attente = 0;
                const descendre = () => {
                    const section = document.getElementById(ancre);
                    if (section?.offsetParent) section.scrollIntoView({ block: "start" });
                    else if (attente++ < 50) minuteur = setTimeout(descendre, 100);
                };
                clearTimeout(minuteur);
                minuteur = setTimeout(descendre, 0);
                return;
            }
            let essais = 0;
            const chercher = () => {
                const cible = ongletDeElement(ancre);
                if (cible) {
                    setOnglet(cible);
                    requestAnimationFrame(() => document.getElementById(ancre)?.scrollIntoView({ block: "start" }));
                } else if (essais++ < 50) {
                    minuteur = setTimeout(chercher, 100);
                }
            };
            clearTimeout(minuteur);
            chercher();
        };
        suivre();
        window.addEventListener("hashchange", suivre);
        return () => {
            window.removeEventListener("hashchange", suivre);
            clearTimeout(minuteur);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [prefixe, cle]);

    return [onglet, ouvrirOnglet];
}
