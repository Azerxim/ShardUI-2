import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

import DynamicIcon from '@/components/ui/DynamicIcon';
import { MarkdownContent } from '@/components/ui/MarkdownTextEditor';
import { getLivreById, getLivreContentById } from '@/services/api';
import { categorieLivre } from '@/config/livres';
import { dateRp } from '@/config/chroniques';
import { usePageTitle } from '@/utils/pageTitle';
import { romain } from '@/utils/romain';
import '@/pages/bibliotheque/LivreImpression.css';

// ===== Impression et export PDF d'un livre (/bibliotheque/livre/:id/impression) =====
// Le livre complet, mis en page comme un grimoire (LivreImpression.css) : couverture, table des chapitres, un chapitre
// par page. « Imprimer » ouvre la fenêtre d'impression du navigateur, qui propose aussi « Enregistrer en PDF ».
// Mêmes droits de lecture que la fiche du livre (l'API ne sert pas un livre illisible).
export default function LivreImpressionPage() {
    const { id } = useParams();
    const [livre, setLivre] = useState(undefined);
    const [chapitres, setChapitres] = useState([]);

    usePageTitle(livre?.title ? `${livre.title} (impression)` : null);

    useEffect(() => {
        let annule = false;
        Promise.all([getLivreById(id), getLivreContentById(id)])
            .then(([donnees, contenus]) => {
                if (annule) return;
                setLivre(donnees?.livre ?? null);
                setChapitres(Array.isArray(contenus?.contents) ? contenus.contents : []);
            })
            .catch(() => { if (!annule) setLivre(null); });
        return () => { annule = true; };
    }, [id]);

    if (livre === undefined) {
        return <main className="flex justify-center p-10"><span className="loading loading-spinner loading-lg"></span></main>;
    }
    if (livre === null) {
        return (
            <main className="container mx-auto p-6 flex flex-col items-center gap-3">
                <p>Ce livre n'existe pas ou ne vous est pas ouvert.</p>
                <a href="/bibliotheque" className="btn btn-ghost bg-base-200">Retour à la bibliothèque</a>
            </main>
        );
    }

    const parution = dateRp(livre.published_date ? String(livre.published_date).slice(0, 10) : null);

    return (
        <main className="grimoire-page container mx-auto p-4 max-w-4xl">
            <div className="grimoire-outils sticky top-0 z-10 flex flex-wrap items-center gap-2 bg-base-100/90 backdrop-blur rounded-2xl p-2 mb-4 shadow">
                <a href={`/bibliotheque/livre/${livre.id}`} className="btn btn-sm btn-ghost">
                    <FontAwesomeIcon icon="fa-solid fa-arrow-left" />
                    Retour au livre
                </a>
                <span className="text-sm opacity-70 hidden sm:inline flex-1 min-w-0">Format A5, un chapitre par page. Dans la fenêtre d'impression, choisissez « Enregistrer en PDF » pour un fichier.</span>
                <button type="button" className="btn btn-sm btn-primary ml-auto" onClick={() => window.print()}>
                    <FontAwesomeIcon icon="fa-solid fa-print" />
                    Imprimer ou enregistrer en PDF
                </button>
            </div>

            <article className="grimoire" data-testid="grimoire">
                <section className="grimoire-feuille grimoire-couverture">
                    <DynamicIcon icon={livre.cover_icon || 'fa-solid fa-book'} fallback="fa-solid fa-book" className="text-5xl" style={{ color: 'var(--rubrique)' }} />
                    <div className="grimoire-ornement" aria-hidden="true">❦ ❦ ❦</div>
                    <h1 className="grimoire-titre">{livre.title}</h1>
                    {livre.author ? <p className="text-lg italic">par {livre.author}</p> : null}
                    <div className="grimoire-ornement" aria-hidden="true">✦</div>
                    <p className="text-sm">
                        {categorieLivre(livre.categorie).label}
                        {parution ? <><br />{parution}</> : null}
                    </p>
                </section>

                {livre.description || chapitres.length > 1 ? (
                    <section className="grimoire-feuille grimoire-sommaire">
                        {livre.description ? (
                            <>
                                <h2 className="text-center text-xl mb-2">Avant-propos</h2>
                                <div className="grimoire-texte mb-6"><MarkdownContent text={livre.description} /></div>
                            </>
                        ) : null}
                        {chapitres.length > 1 ? (
                            <>
                                <h2 className="text-center text-xl mb-2">Table des chapitres</h2>
                                <ol>
                                    {chapitres.map((chapitre, index) => (
                                        <li key={chapitre.id}>
                                            <span className="grimoire-numero text-left">{romain(index + 1)}</span>
                                            <span>{chapitre.chapitre}</span>
                                        </li>
                                    ))}
                                </ol>
                            </>
                        ) : null}
                    </section>
                ) : null}

                {chapitres.length === 0 ? (
                    <section className="grimoire-feuille"><p className="text-center italic">Ce livre n'a encore aucun chapitre.</p></section>
                ) : chapitres.map((chapitre, index) => (
                    <section key={chapitre.id} className="grimoire-feuille grimoire-chapitre" data-testid="grimoire-chapitre">
                        <span className="grimoire-numero">Chapitre {romain(index + 1)}</span>
                        <h2>{chapitre.chapitre}</h2>
                        <div className="grimoire-ornement mb-4" aria-hidden="true">❧</div>
                        <div className="grimoire-texte"><MarkdownContent text={chapitre.content || ''} /></div>
                    </section>
                ))}
            </article>
        </main>
    );
}
