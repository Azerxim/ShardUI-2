import { useEffect, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { alerte } from '@/utils/alerte';

import FormModal from '@/components/modals/FormModal';
import { citerDansLesChroniques, getChroniques } from '@/services/api';
import { lienCitation, lienFait } from '@/utils/citations';
import { dateRp } from '@/config/chroniques';
import { romain } from '@/utils/romain';
import { showModalID } from '@/utils/showModal';

// ===== Écrits reliés aux chroniques =====
// Shard-API services/citations_chroniques.py : un fait marquant cite le passage d'un livre (chapitre) ou un message de
// journal. Les modérateurs RP citent depuis le chapitre ou le message (dans un fait existant, ou un nouveau fait) ;
// le chapitre ou le message cité montre les faits qui le citent, et le fait montre ses citations.

// Sous un chapitre ou un message : « Cité dans les chroniques : Fait (date RP) »
export function MentionsChroniques({ citations = [] }) {
    if (!citations.length) return null;
    return (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs opacity-80" data-testid="mentions-chroniques">
            <FontAwesomeIcon icon="fa-solid fa-timeline" />
            <span>Cité dans les chroniques :</span>
            {citations.map((citation) => (
                <a key={citation.id} href={lienFait(citation.fait)} className="link link-hover font-semibold">
                    {citation.fait.title}{citation.fait.date_rp ? ` (${dateRp(citation.fait.date_rp)})` : ''}
                </a>
            ))}
        </p>
    );
}

// Dans un fait des chroniques : chaque passage cité, avec sa source
export function CitationsFait({ citations = [], onRetirer = null }) {
    if (!citations.length) return null;
    return (
        <div className="flex flex-col gap-2 mt-1" data-testid="citations-fait">
            {citations.map((citation) => (
                <figure key={citation.id} className="border-l-4 border-base-300 pl-3 flex flex-col gap-0.5">
                    {citation.extrait ? <blockquote className="text-sm italic break-words whitespace-pre-line">« {citation.extrait} »</blockquote> : null}
                    <figcaption className="text-xs opacity-80 flex flex-wrap items-center gap-x-2">
                        <FontAwesomeIcon icon={citation.support === 'journal' ? 'fa-solid fa-newspaper' : 'fa-solid fa-book'} />
                        <a href={lienCitation(citation)} className="link link-hover font-semibold">
                            {citation.ecrit.title}
                            {citation.chapitre ? `, chapitre ${romain(citation.chapitre.numero)}${citation.chapitre.titre ? ` · ${citation.chapitre.titre}` : ''}` : ''}
                            {citation.support === 'journal' ? ', un message' : ''}
                        </a>
                        {onRetirer ? (
                            <button type="button" className="btn btn-xs btn-ghost text-error" onClick={() => onRetirer(citation)}>
                                <FontAwesomeIcon icon="fa-solid fa-xmark" />
                                Retirer la citation
                            </button>
                        ) : null}
                    </figcaption>
                </figure>
            ))}
        </div>
    );
}

// Bouton des modérateurs RP, sous un chapitre ou un message
export function BoutonCiter({ onClick, monde = false }) {
    // mousedown sans effet : le texte sélectionné reste sélectionné (il devient le passage cité)
    return (
        <button type="button" className="btn btn-xs btn-ghost bg-base-200 gap-1" onMouseDown={(e) => e.preventDefault()} onClick={onClick}>
            <FontAwesomeIcon icon="fa-solid fa-timeline" />
            {monde ? 'Inscrire comme fait marquant' : 'Citer dans les chroniques'}
        </button>
    );
}

const MODAL_ID = 'citation-chroniques-modal';

// Modale de citation, une par page. cible : { support, ecrit, contenu_id? | message_id?, extrait, titre, nouveau?, n }
// (n change à chaque ouverture). nouveau : l'onglet « Nouveau fait » est ouvert d'abord (journal « Monde »).
export function CitationModal({ cible, onCite = () => { } }) {
    const [faits, setFaits] = useState(null);

    useEffect(() => {
        if (!cible) return;
        getChroniques()
            .then((entrees) => setFaits((Array.isArray(entrees) ? entrees : []).filter((entree) => entree.fait_id)))
            .catch(() => setFaits([]));
    }, [cible]);

    useEffect(() => { if (cible && faits) showModalID(MODAL_ID); }, [cible, faits]);

    if (!cible || !faits) return null;

    const envoyer = async (values) => {
        const corps = {
            support: cible.support, ecrit_id: cible.ecrit.id,
            contenu_id: cible.contenu_id ?? null, message_id: cible.message_id ?? null,
            extrait: values.extrait || null,
        };
        if (values.fait === 'nouveau') corps.fait = { title: values.title, date_rp: values.date_rp, description: values.description || null };
        else corps.fait_id = Number(values.fait_id);
        const data = await citerDansLesChroniques(corps);
        alerte({ icon: 'success', title: 'Cité dans les chroniques', text: data?.text ?? "C'est fait." });
        onCite(data?.citation);
    };

    const optionsFaits = faits.map((fait) => ({ value: fait.fait_id, label: `${fait.title}${fait.date_rp ? ` (${dateRp(fait.date_rp)})` : ''}` }));

    return (
        <FormModal
            key={`${MODAL_ID}-${cible.n}`}
            id={MODAL_ID}
            title={cible.support === 'journal' ? 'Citer ce message dans les chroniques' : 'Citer ce passage dans les chroniques'}
            intro={`Le fait marquant citera « ${cible.ecrit.title} »${cible.titre ? `, ${cible.titre}` : ''}. Les lecteurs qui ne peuvent pas lire l'écrit ne verront pas la citation.`}
            fields={[
                {
                    name: 'fait', label: 'Fait marquant', type: 'onglets',
                    options: [
                        {
                            value: 'existant', label: 'Un fait existant',
                            fields: [{ name: 'fait_id', label: 'Fait', type: 'select', required: true, options: optionsFaits, empty: "Aucun fait marquant n'est encore inscrit : créez-en un." }],
                        },
                        {
                            value: 'nouveau', label: 'Un nouveau fait',
                            fields: [
                                { name: 'title', label: 'Titre du fait', type: 'text', required: true, placeholder: 'Ex. La chute du Gué' },
                                { name: 'date_rp', label: 'Date dans le RP', type: 'date', required: true },
                                { name: 'description', label: 'Description', type: 'textarea', placeholder: "Ce qui s'est passé, en quelques lignes." },
                            ],
                        },
                    ],
                },
                { name: 'extrait', label: 'Passage cité', type: 'textarea', placeholder: 'Recopiez le passage à citer (ou sélectionnez-le dans le texte avant d\'ouvrir ce formulaire).' },
            ]}
            initialValues={{ fait: cible.nouveau || optionsFaits.length === 0 ? 'nouveau' : 'existant', fait_id: '', title: cible.titreFait ?? '', date_rp: '', description: '', extrait: cible.extrait ?? '' }}
            submitLabel="Citer"
            submitIcon="fas fa-timeline"
            onSubmit={envoyer}
        />
    );
}
