import { useCallback, useEffect, useState } from 'react';

import { getCitations } from '@/services/api';

// ===== Écrits reliés aux chroniques (Shard-API services/citations_chroniques.py) =====
// Composants : components/chroniques/Citations.jsx

// Adresse du passage cité : chapitre du livre (page du chapitre si le livre se lit chapitre par chapitre), ou message
export function lienCitation(citation) {
    if (citation.support === 'journal') return `/bibliotheque/journal/${citation.ecrit.id}${citation.message_id ? `#message-${citation.message_id}` : ''}`;
    if (!citation.chapitre) return `/bibliotheque/livre/${citation.ecrit.id}`;
    return citation.ecrit.mode_lecture === 'chapitres'
        ? `/bibliotheque/livre/${citation.ecrit.id}/chapitre/${citation.chapitre.numero}`
        : `/bibliotheque/livre/${citation.ecrit.id}#chapitre-${citation.chapitre.id}`;
}

export const lienFait = (fait) => `/chroniques#chronique-fait-${fait.id}`;

// Citations d'un écrit, rangées par chapitre (contenu_id) ou par message (message_id) : Map clé → [citations]
export function useCitations(support, ecritId) {
    const [citations, setCitations] = useState([]);
    const [version, setVersion] = useState(0);
    useEffect(() => {
        if (!ecritId) return undefined;
        let annule = false;
        getCitations(support, ecritId)
            .then((liste) => { if (!annule) setCitations(Array.isArray(liste) ? liste : []); })
            .catch(() => { if (!annule) setCitations([]); });
        return () => { annule = true; };
    }, [support, ecritId, version]);
    const parCle = new Map();
    for (const citation of citations) {
        const cle = String(support === 'journal' ? citation.message_id : citation.chapitre?.id ?? '');
        if (!parCle.has(cle)) parCle.set(cle, []);
        parCle.get(cle).push(citation);
    }
    const recharger = useCallback(() => setVersion((n) => n + 1), []);
    return { citations, parCle, recharger };
}

// Texte sélectionné par le lecteur dans un élément (proposé comme passage cité)
export function selectionDans(element) {
    const selection = typeof window !== 'undefined' ? window.getSelection() : null;
    if (!element || !selection || selection.isCollapsed || !selection.rangeCount) return '';
    const plage = selection.getRangeAt(0);
    return element.contains(plage.commonAncestorContainer) ? selection.toString().trim() : '';
}
