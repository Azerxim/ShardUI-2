import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';

import { oublierCatalogueScore } from '@/services/api';
import { aller, brancherNavigation, clePage, estAutrePage } from '@/services/navigation';

// Change de page sans recharger le site (services/navigation.js), en gardant ce que faisait le navigateur : haut de page
// ou ancre à l'arrivée, position retrouvée en revenant en arrière, clic du milieu et Ctrl + clic dans un nouvel onglet.
// L'ancienne page reste affichée le temps de recevoir la nouvelle ; si cela dure, un filet animé le signale.
const PATIENCE_MS = 5000;
const FILET_MS = 200;
const GESTES = ['wheel', 'touchstart', 'pointerdown', 'keydown'];

// Rappelle `essai` jusqu'à ce qu'il réussisse : les pages se remplissent au fil des réponses de l'API. Abandonne au
// premier geste du lecteur, ou après PATIENCE_MS. Renvoie de quoi l'arrêter.
function insister(essai, fin = () => { }) {
    const limite = Date.now() + PATIENCE_MS;
    let image = null;
    const arreter = () => {
        cancelAnimationFrame(image);
        GESTES.forEach((nom) => window.removeEventListener(nom, arreter));
        fin();
    };
    const tenter = () => {
        if (essai() || Date.now() > limite) arreter();
        else image = requestAnimationFrame(tenter);
    };
    GESTES.forEach((nom) => window.addEventListener(nom, arreter, { passive: true }));
    image = requestAnimationFrame(tenter);
    return arreter;
}

const descendreA = (ancre) => {
    const cible = document.getElementById(ancre);
    if (!cible?.getClientRects().length) return false;
    cible.scrollIntoView();
    return true;
};

const revenirA = (y) => {
    if (document.documentElement.scrollHeight - window.innerHeight < y) return false;
    window.scrollTo({ top: y, behavior: 'instant' });
    return true;
};

export default function NavigationInterne({ contenuRef }) {
    const naviguer = useNavigate();
    const type = useNavigationType();
    const page = clePage(useLocation().pathname);
    const [attente, setAttente] = useState(false);
    // Position de défilement de chaque page quittée ; suspendu pendant un changement de page, où le navigateur la modifie
    const positions = useRef(new Map());
    const suivi = useRef({ page, suspendu: false, filet: null });

    useEffect(() => {
        const partir = () => {
            suivi.current.suspendu = true;
            clearTimeout(suivi.current.filet);
            suivi.current.filet = setTimeout(() => setAttente(true), FILET_MS);
        };
        brancherNavigation((adresse) => { partir(); naviguer(adresse); });

        const surClic = (event) => {
            if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            const lien = event.target.closest?.('a[href]');
            if (!(lien instanceof HTMLAnchorElement) || lien.hasAttribute('download') || (lien.target && lien.target !== '_self')) return;
            if (!estAutrePage(new URL(lien.href))) return;
            event.preventDefault();
            aller(lien.href);
        };
        const surDefilement = () => {
            if (!suivi.current.suspendu) positions.current.set(suivi.current.page, window.scrollY);
        };
        // Précédent, suivant : avant que le routeur ne change la page
        const surHistorique = () => {
            if (clePage(window.location.pathname) !== suivi.current.page) partir();
        };
        document.addEventListener('click', surClic);
        window.addEventListener('scroll', surDefilement, { passive: true });
        window.addEventListener('popstate', surHistorique, { capture: true });
        return () => {
            brancherNavigation(null);
            document.removeEventListener('click', surClic);
            window.removeEventListener('scroll', surDefilement);
            window.removeEventListener('popstate', surHistorique, { capture: true });
        };
    }, [naviguer]);

    // Nouvelle page affichée (la première est au navigateur)
    useLayoutEffect(() => {
        const etat = suivi.current;
        if (etat.page === page) return undefined;
        etat.page = page;
        etat.suspendu = true;
        clearTimeout(etat.filet);
        setAttente(false);
        oublierCatalogueScore();
        const reprendre = () => { etat.suspendu = false; };

        const retour = type === 'POP' ? positions.current.get(page) : undefined;
        if (retour) return insister(() => revenirA(retour), reprendre);

        window.scrollTo({ top: 0, behavior: 'instant' });
        // Le clavier et les lecteurs d'écran repartent du contenu, sauf si la page a déjà choisi un champ
        if (!document.activeElement || document.activeElement === document.body) contenuRef.current?.focus({ preventScroll: true });
        const ancre = decodeURIComponent(window.location.hash.slice(1));
        if (ancre) return insister(() => descendreA(ancre), reprendre);
        const image = requestAnimationFrame(reprendre);
        return () => { cancelAnimationFrame(image); reprendre(); };
    }, [page, type, contenuRef]);

    return attente ? <div aria-hidden="true" className="filet-navigation" /> : null;
}
