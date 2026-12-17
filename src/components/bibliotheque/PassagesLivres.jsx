import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

import DynamicIcon from '@/components/ui/DynamicIcon';
import { categorieLivre } from '@/config/livres';
import { getContrastTextColor } from '@/utils/contrastColor';
import { couleurValide } from '@/utils/couleurFiche';
import { morceauxExtrait } from '@/utils/surlignage';
import { romain } from '@/utils/romain';

// ===== Passages trouvés dans le texte des livres =====
// Résultats de Shard-API services/recherche_livres.py, un bloc par livre : chaque passage mène à son chapitre
// (/bibliotheque/livre/:id?q=…#chapitre-:contenu), où les mots cherchés sont surlignés.

const COULEUR_DEFAUT = "#cd9f5a";

const lienPassage = (livreId, recherche, contenuId = null) =>
    `/bibliotheque/livre/${livreId}?q=${encodeURIComponent(recherche)}${contenuId ? `#chapitre-${contenuId}` : ''}`;

function Extrait({ extrait, surlignes }) {
    return (
        <span className="text-sm opacity-80 break-words">
            {morceauxExtrait(extrait, surlignes).map((morceau, index) => (morceau.surligne
                ? <mark key={index} className="bg-warning/50 text-inherit rounded-sm px-0.5">{morceau.texte}</mark>
                : <span key={index}>{morceau.texte}</span>))}
        </span>
    );
}

export default function PassagesLivres({ resultats = [], recherche = '', chargement = false }) {
    return (
        <section className="w-full flex flex-col gap-2" aria-label="Dans le texte des livres" data-testid="passages-livres">
            <h3 className="flex items-center gap-2 text-sm font-semibold opacity-80">
                <FontAwesomeIcon icon="fa-solid fa-magnifying-glass" />
                <span>Dans le texte des livres</span>
                {chargement ? <span className="loading loading-dots loading-xs" aria-label="Recherche en cours" /> : <span className="badge badge-ghost badge-sm">{resultats.length}</span>}
            </h3>
            <ul className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                {resultats.map(({ livre, passages, nombre_passages: nombre }) => {
                    const couleur = couleurValide(livre.cover_color) ?? COULEUR_DEFAUT;
                    return (
                        <li key={livre.id} className="flex flex-col gap-2 bg-base-200 rounded-3xl p-4">
                            <Link to={lienPassage(livre.id, recherche)} className="flex items-center gap-3 group">
                                <span className="flex items-center justify-center w-9 h-12 rounded-r-md rounded-l-sm shrink-0 shadow" style={{ backgroundColor: couleur, color: getContrastTextColor(couleur) }}>
                                    <DynamicIcon icon={livre.cover_icon || "fa-solid fa-book"} fallback="fa-solid fa-book" />
                                </span>
                                <span className="flex flex-col min-w-0">
                                    <span className="font-bold break-words group-hover:underline">{livre.title}</span>
                                    <span className="text-xs opacity-70">
                                        {[categorieLivre(livre.categorie).label, livre.author, livre.is_public === false ? 'privé' : null].filter(Boolean).join(' · ')}
                                    </span>
                                </span>
                            </Link>
                            <ol className="flex flex-col gap-1">
                                {passages.map((passage) => (
                                    <li key={passage.contenu_id}>
                                        <Link to={lienPassage(livre.id, recherche, passage.contenu_id)} className="flex flex-col gap-0.5 rounded-2xl px-3 py-2 hover:bg-base-300">
                                            <span className="text-xs font-semibold">
                                                Chapitre {romain(passage.numero)}{passage.chapitre ? ` · ${passage.chapitre}` : ''}
                                            </span>
                                            {passage.extrait ? <Extrait extrait={passage.extrait} surlignes={passage.surlignes} /> : null}
                                        </Link>
                                    </li>
                                ))}
                            </ol>
                            {nombre > passages.length ? (
                                <Link to={lienPassage(livre.id, recherche)} className="link link-hover text-sm px-3">
                                    et {nombre - passages.length} autre{nombre - passages.length > 1 ? 's' : ''} chapitre{nombre - passages.length > 1 ? 's' : ''}
                                </Link>
                            ) : null}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
