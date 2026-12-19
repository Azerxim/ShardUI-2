import { useEffect, useMemo, useRef, useState } from 'react';
import { usePageTitle } from "@/utils/pageTitle";
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { alerte } from '@/utils/alerte';

import Navbar from '@/components/layout/Navbar';
import Skeleton from '@/components/ui/Skeleton';
import TitleH1 from '@/components/ui/TitleH1';
import EnTeteFiche from '@/components/ui/EnTeteFiche';
import SommaireFiche from '@/components/ui/SommaireFiche';
import TitleH2 from '@/components/ui/TitleH2';
import Stat from '@/components/ui/Stat';
import InfoLine from '@/components/ui/InfoLine';
import LivreChapitre from '@/components/bibliotheque/LivreChapitre';
import MarkdownTextEditor from '@/components/ui/MarkdownTextEditor';
import DynamicIcon from '@/components/ui/DynamicIcon';
import DynamicModal from '@/components/modals/DynamicModal';

import { checkMemberAuth } from "@/services/authorisation";
import { getSessionUser } from '@/services/session';
import { showModal, showModalID } from '@/utils/showModal';
import { getContrastTextColor } from '@/utils/contrastColor';
import { couleurValide } from '@/utils/couleurFiche';
import { livreModal } from '@/config/modals/livre';
import { categorieLivre } from '@/config/livres';
import LivreLiensSection from '@/components/bibliotheque/LivreLiensSection';
import CoauteursSection from '@/components/bibliotheque/CoauteursSection';
import { livreContentModal } from '@/config/modals/livre-content';
import {
    getLivreById,
    getLivreContentById,
    getCivilisationById,
    reordonnerChapitres,
} from "@/services/api"
import { lireMarquePage, poserMarquePage, retirerMarquePage } from '@/utils/marquePages';
import { effacerSurlignage, surligner } from '@/utils/surlignage';
import { romain } from '@/utils/romain';
import EtatVide from '@/components/ui/EtatVide';
import { dateRp } from '@/config/chroniques';
import { MODES_LECTURE, choisirModeLecture, modeLecture, visibiliteEcrit } from '@/config/ecrits';
import { isModerateur } from '@/utils/conflits';
import { CitationModal } from '@/components/chroniques/Citations';
import LivreEnJeu, { LIVRE_EN_JEU_ID } from '@/components/bibliotheque/LivreEnJeu';
import { selectionDans, useCitations } from '@/utils/citations';

const DEFAULT_COVER_COLOR = "#cd9f5a";
const WORDS_PER_MINUTE = 230;

const countWords = (text) => (text || "").split(/\s+/).filter(Boolean).length;

// Couverture dessinée aux couleurs du livre
function BookCover({ livre }) {
    const color = livre.cover_color || DEFAULT_COVER_COLOR;
    return (
        <div
            className="flex flex-col justify-between w-28 h-40 sm:w-32 sm:h-44 shrink-0 rounded-r-lg rounded-l-sm shadow-lg p-3 overflow-hidden"
            style={{
                backgroundColor: color,
                color: getContrastTextColor(color),
                backgroundImage: "linear-gradient(to right, rgba(0,0,0,0.35) 0%, rgba(255,255,255,0.15) 6%, rgba(255,255,255,0) 14%)",
            }}
        >
            <DynamicIcon icon={livre.cover_icon || "fa-solid fa-book"} fallback="fa-solid fa-book" className="text-xl self-end opacity-90" />
            <span className="font-serif font-bold text-sm leading-tight line-clamp-4 break-words">{livre.title}</span>
            <span className="text-xs opacity-80 truncate">{livre.author}</span>
        </div>
    );
}

const allerAuChapitre = (chapitreId, behavior = 'smooth') => {
    document.getElementById(`chapitre-${chapitreId}`)?.scrollIntoView({ behavior, block: 'start' });
};

// Table des chapitres (charte « Chancellerie ») : une ligne par chapitre, qui mène à son texte dans la lecture ;
// marquePage : id du chapitre marqué (icône)
// lienChapitre(index) : adresse de la page du chapitre (lecture chapitre par chapitre), sinon son ancre dans la lecture
function TableChapitres({ chapitres, marquePage = null, lienChapitre = null }) {
    return (
        <ol className="flex flex-col w-full">
            {chapitres.map((chapitre, index) => {
                const mots = countWords(chapitre.content);
                const ancre = `chapitre-${chapitre.id ?? index}`;
                return (
                    <li key={chapitre.id ?? index}>
                        <a
                            href={lienChapitre ? lienChapitre(index) : `#${ancre}`}
                            className="grid grid-cols-[3rem_minmax(0,1fr)_auto] sm:grid-cols-[3rem_minmax(0,1fr)_7rem_5rem] items-center gap-x-4 ligne-fiche"
                            onClick={(e) => {
                                e.preventDefault();
                                if (lienChapitre) lienChapitre(index, true);
                                else allerAuChapitre(chapitre.id ?? index);
                            }}
                        >
                            <span className="font-display text-xl opacity-70 text-center">{romain(index + 1)}</span>
                            <span className="font-bold break-words">
                                {chapitre.chapitre}
                                {marquePage === chapitre.id ? <FontAwesomeIcon icon="fa-solid fa-bookmark" className="ml-2 text-secondary" title="Marque-page : dernier chapitre lu" /> : null}
                            </span>
                            <span className="hidden sm:inline text-sm opacity-70 tabular-nums">{mots.toLocaleString('fr-FR')} mot{mots > 1 ? 's' : ''}</span>
                            <span className="text-sm opacity-70 tabular-nums text-right sm:text-left">{Math.max(1, Math.round(mots / WORDS_PER_MINUTE))} min</span>
                        </a>
                    </li>
                );
            })}
        </ol>
    );
}

// Réordonner les chapitres : glisser-déposer (souris) ou flèches (clavier, téléphone) ; rien n'est enregistré avant
// « Enregistrer l'ordre »
function OrdreChapitres({ chapitres, onChange }) {
    const [glisse, setGlisse] = useState(null);

    const deplacer = (de, vers) => {
        if (vers < 0 || vers >= chapitres.length || de === vers) return;
        const liste = [...chapitres];
        const [chapitre] = liste.splice(de, 1);
        liste.splice(vers, 0, chapitre);
        onChange(liste);
    };

    return (
        <ol className="flex flex-col gap-1 w-full" aria-label="Ordre des chapitres">
            {chapitres.map((chapitre, index) => (
                <li
                    key={chapitre.id}
                    draggable
                    onDragStart={(e) => { setGlisse(index); e.dataTransfer.effectAllowed = 'move'; }}
                    onDragOver={(e) => {
                        e.preventDefault();
                        if (glisse !== null && glisse !== index) { deplacer(glisse, index); setGlisse(index); }
                    }}
                    onDragEnd={() => setGlisse(null)}
                    className={`grid grid-cols-[2rem_3rem_minmax(0,1fr)_auto] items-center gap-x-3 bg-base-200 rounded-2xl px-3 py-2 cursor-grab ${glisse === index ? 'opacity-50 ring-2 ring-secondary' : ''}`}
                    data-testid="ordre-chapitre"
                >
                    <FontAwesomeIcon icon="fa-solid fa-grip-vertical" className="opacity-50" aria-hidden="true" />
                    <span className="font-display text-xl opacity-70 text-center">{romain(index + 1)}</span>
                    <span className="font-bold break-words">{chapitre.chapitre}</span>
                    <span className="flex gap-1">
                        <button type="button" className="btn btn-xs btn-ghost btn-circle" aria-label={`Monter « ${chapitre.chapitre} »`} disabled={index === 0} onClick={() => deplacer(index, index - 1)}>
                            <FontAwesomeIcon icon="fa-solid fa-arrow-up" />
                        </button>
                        <button type="button" className="btn btn-xs btn-ghost btn-circle" aria-label={`Descendre « ${chapitre.chapitre} »`} disabled={index === chapitres.length - 1} onClick={() => deplacer(index, index + 1)}>
                            <FontAwesomeIcon icon="fa-solid fa-arrow-down" />
                        </button>
                    </span>
                </li>
            ))}
        </ol>
    );
}

// Lecture chapitre par chapitre : précédent, choix du chapitre, suivant (les flèches du clavier font de même)
function NavigationChapitres({ chapitres, index, ouvrir, bas = false }) {
    const precedent = index > 0 ? chapitres[index - 1] : null;
    const suivant = index < chapitres.length - 1 ? chapitres[index + 1] : null;
    return (
        <nav aria-label={bas ? 'Chapitres (bas de page)' : 'Chapitres'} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 w-full">
            <span>
                {precedent ? (
                    <button type="button" className="btn btn-sm btn-ghost bg-base-200 max-w-full" onClick={() => ouvrir(index - 1)} title={precedent.chapitre}>
                        <FontAwesomeIcon icon="fa-solid fa-arrow-left" />
                        <span className="truncate">Précédent{bas ? ` · ${precedent.chapitre}` : ''}</span>
                    </button>
                ) : null}
            </span>
            {bas ? <span className="text-sm opacity-70 tabular-nums">{index + 1} / {chapitres.length}</span> : (
                <select
                    className="select select-sm select-bordered max-w-[14rem] sm:max-w-xs"
                    aria-label="Aller au chapitre"
                    value={index}
                    onChange={(e) => ouvrir(Number(e.target.value))}
                >
                    {chapitres.map((chapitre, i) => <option key={chapitre.id} value={i}>{romain(i + 1)} · {chapitre.chapitre}</option>)}
                </select>
            )}
            <span className="justify-self-end">
                {suivant ? (
                    <button type="button" className="btn btn-sm btn-primary max-w-full" onClick={() => ouvrir(index + 1)} title={suivant.chapitre}>
                        <span className="truncate">Suivant{bas ? ` · ${suivant.chapitre}` : ''}</span>
                        <FontAwesomeIcon icon="fa-solid fa-arrow-right" />
                    </button>
                ) : bas ? <span className="text-sm opacity-70">Fin du livre</span> : null}
            </span>
        </nav>
    );
}

export default function LivreDetailPage() {
    const { id, numero } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const [livre, setLivre] = useState(null);
    const [chapitres, setChapitres] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadingChapitres, setLoadingChapitres] = useState(true);
    // Droits : auteur ou administrateur (tout), dirigeant d'une civilisation liée (tout), co-auteur (tout sauf supprimer
    // le livre et choisir les co-auteurs) ; mêmes règles que l'API (crud._check_livre_rights, services/coauteurs.py)
    const [droitsLiens, setDroitsLiens] = useState(false);
    const [droitsCoauteur, setDroitsCoauteur] = useState(false);
    const user = getSessionUser();
    const estAuteur = Boolean(livre && user && (user.is_admin || (livre.user_id != null && livre.user_id === user.id)));
    const auth = estAuteur || droitsLiens || droitsCoauteur;
    // Réordonner : brouillon de l'ordre tant qu'il n'est pas enregistré (null hors de ce mode)
    const [ordre, setOrdre] = useState(null);
    const [enregistrement, setEnregistrement] = useState(false);
    // Marque-page de ce navigateur (utils/marquePages.js) : celui trouvé à l'ouverture, proposé pour reprendre
    // (relu quand on change de livre ou qu'on retire le marque-page)
    const [versionMarque, setVersionMarque] = useState(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const marquePage = useMemo(() => lireMarquePage(id), [id, versionMarque]);
    const lectureRef = useRef(null);
    const positionnement = useRef(null);
    // Arrivée depuis la recherche de la bibliothèque : ?q=mots#chapitre-12
    const recherche = new URLSearchParams(location.search).get('q') || '';
    const [occurrences, setOccurrences] = useState(null);
    // Lecture : tout le livre à la suite, ou chapitre par chapitre (/chapitre/:numero). Par défaut celle du livre
    // (paramètres du livre), sinon le choix du lecteur dans ce navigateur (config/ecrits.js)
    const [versionMode, setVersionMode] = useState(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const mode = useMemo(() => modeLecture(livre), [livre, versionMode]);
    // Citations des chroniques (modérateurs RP : citer un chapitre)
    const moderateur = isModerateur(user);
    const { parCle: citationsParChapitre, recharger: rechargerCitations } = useCitations('livre', livre ? id : null);
    const [citation, setCitation] = useState(null);

    usePageTitle(livre?.title);

    useEffect(() => {
        getLivreById(id)
            .then((data) => {
                const found = data.livre ?? null;
                setLivre(found);
            })
            .catch((error) => {
                console.error('Error fetching livre:', error);
                setLivre(null);
            })
            .finally(() => setLoading(false));

        getLivreContentById(id)
            .then((data) => setChapitres(data.contents ?? []))
            .catch((error) => console.error('Error fetching chapitres:', error))
            .finally(() => setLoadingChapitres(false));
    }, [id]);

    // Même règle que l'API (crud._check_livre_rights) : le Fondateur ou un Admin d'une civilisation liée peut aussi modifier
    const droitsParLiens = (liens) => {
        const civilisations = liens.filter((lien) => lien.entite.type === 'civilisation');
        Promise.all(civilisations.map((lien) => getCivilisationById(lien.entite.id).catch(() => null)))
            .then((fiches) => {
                if (fiches.some((fiche) => fiche && checkMemberAuth(fiche.members ?? []))) setDroitsLiens(true);
            });
    };

    const droitsParCoauteurs = (coauteurs) => {
        setDroitsCoauteur(Boolean(user && coauteurs.some((coauteur) => coauteur.user_id === user.id)));
    };

    // Modale du livre : seuls l'auteur, un administrateur et les dirigeants d'une civilisation liée le suppriment
    const modaleLivre = useMemo(() => ({ ...livreModal, is_activate: { ...livreModal.is_activate, delete: estAuteur || droitsLiens } }), [estAuteur, droitsLiens]);

    const livreCharge = Boolean(livre);

    // Page d'un chapitre : son numéro dans l'ordre du livre (1 = premier)
    const numeroChapitre = numero !== undefined ? Number(numero) : null;
    const indexOuvert = numeroChapitre && Number.isInteger(numeroChapitre) && numeroChapitre >= 1 && numeroChapitre <= chapitres.length ? numeroChapitre - 1 : null;
    const parChapitre = numero !== undefined;
    const adresseChapitre = (index) => `/bibliotheque/livre/${id}/chapitre/${index + 1}${recherche ? `?q=${encodeURIComponent(recherche)}` : ''}`;
    const ouvrirChapitre = (index) => navigate(adresseChapitre(index));
    const lienChapitre = mode === 'chapitres' ? (index, aller = false) => (aller ? ouvrirChapitre(index) : adresseChapitre(index)) : null;

    // Lecture chapitre par chapitre : une ancre de chapitre (#chapitre-12, depuis la recherche ou une citation) mène
    // à la page de ce chapitre
    useEffect(() => {
        if (parChapitre || mode !== 'chapitres' || loadingChapitres) return;
        const ancre = /^#chapitre-(\d+)$/.exec(location.hash);
        const index = ancre ? chapitres.findIndex((chapitre) => String(chapitre.id) === ancre[1]) : -1;
        if (index >= 0) navigate(`/bibliotheque/livre/${id}/chapitre/${index + 1}${location.search}`, { replace: true });
    }, [parChapitre, mode, loadingChapitres, chapitres, location.hash, location.search, id, navigate]);

    // Page d'un chapitre : marque-page posé à l'ouverture (on l'a choisi), haut de page
    const chapitreOuvert = indexOuvert !== null ? chapitres[indexOuvert] : null;
    useEffect(() => {
        if (!chapitreOuvert) return;
        poserMarquePage(id, chapitreOuvert);
        if (!location.hash) lectureRef.current?.scrollIntoView({ block: 'start' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id, chapitreOuvert?.id]);

    // Page d'un chapitre : flèches gauche et droite du clavier pour le précédent et le suivant (hors saisie)
    useEffect(() => {
        if (indexOuvert === null) return undefined;
        const touche = (e) => {
            if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('input, textarea, select, [contenteditable="true"], dialog')) return;
            if (e.key === 'ArrowLeft' && indexOuvert > 0) ouvrirChapitre(indexOuvert - 1);
            if (e.key === 'ArrowRight' && indexOuvert < chapitres.length - 1) ouvrirChapitre(indexOuvert + 1);
        };
        window.addEventListener('keydown', touche);
        return () => window.removeEventListener('keydown', touche);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [indexOuvert, chapitres.length]);

    const changerMode = (nouveau) => {
        choisirModeLecture(livre, nouveau);
        setVersionMode((n) => n + 1);
        if (nouveau === 'continu' && parChapitre) navigate(`/bibliotheque/livre/${id}${chapitreOuvert ? `#chapitre-${chapitreOuvert.id}` : ''}`);
    };

    const citer = (chapitre, section) => setCitation((prev) => ({
        support: 'livre', ecrit: livre, contenu_id: chapitre.id,
        titre: `chapitre ${romain(chapitres.findIndex((c) => c.id === chapitre.id) + 1)}${chapitre.chapitre ? ` · ${chapitre.chapitre}` : ''}`,
        extrait: selectionDans(section), n: (prev?.n ?? 0) + 1,
    }));

    // Arrivée sur un chapitre (#chapitre-12, depuis la recherche ou une adresse partagée) et surlignage des mots cherchés
    useEffect(() => {
        if (!livreCharge || loadingChapitres || !chapitres.length) return undefined;
        // Le texte des chapitres seulement (pas le bandeau qui rappelle la recherche)
        const resultat = surligner([...(lectureRef.current?.querySelectorAll('section[id^="chapitre-"]') ?? [])], recherche);
        setOccurrences(recherche ? resultat.nombre : null);
        const ancre = /^#chapitre-(\d+)$/.exec(location.hash);
        // Une seule fois par adresse : modifier un chapitre ensuite ne ramène pas la page en arrière
        const adresse = `${location.search}${location.hash}`;
        if (ancre && positionnement.current !== adresse) {
            positionnement.current = adresse;
            // Le premier mot trouvé dans le chapitre visé, sinon le début du chapitre
            const section = document.getElementById(`chapitre-${ancre[1]}`);
            const cible = resultat.premiere && section?.contains(resultat.premiere.startContainer) ? resultat.premiere : null;
            requestAnimationFrame(() => {
                if (cible) cible.startContainer.parentElement?.scrollIntoView({ block: 'center' });
                else allerAuChapitre(ancre[1], 'auto');
            });
        }
        return effacerSurlignage;
    }, [livreCharge, loadingChapitres, chapitres, recherche, location.hash, location.search]);

    // Marque-page posé sur le chapitre qu'on lit : celui qui passe dans le haut de l'écran. Seulement après une action
    // du lecteur (molette, toucher, clavier, clic) : la position que le navigateur restaure au rechargement, pendant
    // que la page se construit, n'est pas une lecture et écraserait le marque-page.
    useEffect(() => {
        if (!livreCharge || loadingChapitres || ordre || parChapitre || !chapitres.length || typeof IntersectionObserver === 'undefined') return undefined;
        const parId = new Map(chapitres.map((chapitre) => [`chapitre-${chapitre.id}`, chapitre]));
        let lecteurActif = false;
        const evenements = ['wheel', 'touchmove', 'keydown', 'pointerdown'];
        const activer = () => { lecteurActif = true; };
        evenements.forEach((nom) => window.addEventListener(nom, activer, { passive: true }));
        // Le chapitre lu est celui qui coupe la ligne de lecture, à 20 % de la hauteur de l'écran ; l'observateur ne sert
        // qu'à prévenir quand un chapitre entre dans la bande autour de cette ligne
        const chapitreLu = () => {
            const ligne = window.innerHeight * 0.2;
            return chapitres.find((chapitre) => {
                const rect = document.getElementById(`chapitre-${chapitre.id}`)?.getBoundingClientRect();
                return rect && rect.top <= ligne && rect.bottom > ligne;
            });
        };
        const observateur = new IntersectionObserver(() => {
            if (!lecteurActif) return;
            const chapitre = chapitreLu();
            if (chapitre) poserMarquePage(id, chapitre);
        }, { rootMargin: '-15% 0px -75% 0px' });
        parId.forEach((_chapitre, ancre) => {
            const section = document.getElementById(ancre);
            if (section) observateur.observe(section);
        });
        // En bas de la page, le dernier chapitre n'atteint jamais le haut de l'écran : c'est le dernier visible qui compte
        const finDePage = () => {
            if (!lecteurActif || window.innerHeight + window.scrollY < document.documentElement.scrollHeight - 4) return;
            const visibles = chapitres.filter((chapitre) => {
                const haut = document.getElementById(`chapitre-${chapitre.id}`)?.getBoundingClientRect().top;
                return haut !== undefined && haut < window.innerHeight;
            });
            if (visibles.length) poserMarquePage(id, visibles[visibles.length - 1]);
        };
        window.addEventListener('scroll', finDePage, { passive: true });
        return () => {
            observateur.disconnect();
            window.removeEventListener('scroll', finDePage);
            evenements.forEach((nom) => window.removeEventListener(nom, activer));
        };
    }, [id, livreCharge, chapitres, loadingChapitres, ordre, parChapitre]);

    const enregistrerOrdre = async () => {
        setEnregistrement(true);
        try {
            const data = await reordonnerChapitres(livre.id, ordre.map((chapitre) => chapitre.id));
            setChapitres(Array.isArray(data?.contents) ? data.contents : ordre);
            setOrdre(null);
            alerte({ icon: 'success', title: 'Ordre enregistré', text: data?.text ?? "L'ordre des chapitres est enregistré", timer: 2000, showConfirmButton: false });
        } catch (error) {
            alerte({ icon: 'error', title: 'Enregistrement impossible', text: error.message });
        } finally {
            setEnregistrement(false);
        }
    };

    const updateLivre = (data) => {
        if (data.livre) setLivre(data.livre);
    };

    const addChapitre = (data) => {
        if (data?.content) setChapitres((prev) => [...prev, data.content]);
    };

    const updateChapitre = (data) => {
        const chapitre = data?.content;
        if (chapitre) setChapitres((prev) => prev.map((item) => item.id === chapitre.id ? chapitre : item));
    };

    const deleteChapitre = (chapitre) => {
        setChapitres((prev) => prev.filter((item) => item.id !== chapitre.id));
    };

    const couleurCouverture = couleurValide(livre?.cover_color) ?? DEFAULT_COVER_COLOR;
    const btnReturn = { text: 'Retour à la bibliothèque', icon: "fas fa-arrow-left", class: "btn-ghost bg-base-200 hover:bg-base-300", link: '/bibliotheque' };

    // Livre en jeu (commande Minecraft, import d'un livre écrit en jeu) et impression ou PDF : pour tous les lecteurs
    const FctModify = [
        { id: 0, title: 'Modifier', icon: "fas fa-pen", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: auth, function: () => showModal(modaleLivre, "edit") },
        { id: 1, title: 'En jeu', icon: "fas fa-cube", class: "bg-base-200 hover:bg-base-300", connected: false, authorisation: true, tooltip: { text: "Donner ce livre dans Minecraft", position: "bottom" }, function: () => showModalID(LIVRE_EN_JEU_ID) },
        { id: 2, title: 'Imprimer', icon: "fas fa-print", class: "bg-base-200 hover:bg-base-300", connected: false, authorisation: true, tooltip: { text: "Imprimer le livre ou l'enregistrer en PDF", position: "bottom" }, function: () => navigate(`/bibliotheque/livre/${id}/impression`) },
    ];

    const FctChapitres = ordre ? [] : [
        ...(chapitres.length > 1 ? [{ id: 2, title: "Réordonner", icon: "fas fa-arrow-down-short-wide", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: auth, tooltip: { text: "Changer l'ordre des chapitres", position: "bottom" }, function: () => setOrdre([...chapitres]) }] : []),
        { id: 1, title: "Ajouter", icon: "fas fa-plus", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: auth, tooltip: { text: "Ajouter un nouveau chapitre", position: "bottom" }, function: () => showModal(livreContentModal, "add") }
    ];

    // Marque-page encore valable (son chapitre existe toujours) et son numéro dans l'ordre actuel
    const indexMarque = marquePage ? chapitres.findIndex((chapitre) => chapitre.id === marquePage.chapitreId) : -1;
    const chapitreMarque = indexMarque >= 0 ? chapitres[indexMarque] : null;

    const words = chapitres.reduce((total, chapitre) => total + countWords(chapitre.content), 0);
    const readingMinutes = words > 0 ? Math.max(1, Math.round(words / WORDS_PER_MINUTE)) : 0;
    const published = dateRp(livre?.published_date);
    const acces = livre?.acces ?? {};
    const visibilite = visibiliteEcrit(livre);

    const BodyHTML = livre ? (
        <>
            {/* En-tête dans la couleur de la couverture ; la couverture, cernée d'encre, s'en détache */}
            <EnTeteFiche
                couleur={couleurCouverture}
                embleme={<span className="block rounded-r-lg rounded-l-sm ring-[3px] ring-[#17131f] self-start sm:self-auto"><BookCover livre={livre} /></span>}
                surtitre={[categorieLivre(livre.categorie).label, livre.author ? `par ${livre.author}` : null, livre.language].filter(Boolean).join(" · ")}
                titre={livre.title}
                fonctions={FctModify}
                ariane={[{ label: "Bibliothèque", href: "/bibliotheque" }, { label: livre.title }]}
            />
            <SommaireFiche />

            {acces.a_paraitre ? (
                <div role="status" className="alert alert-warning w-full" data-testid="livre-a-paraitre">
                    <FontAwesomeIcon icon="fa-solid fa-hourglass-half" />
                    <span>
                        <strong>Paraîtra le {published}.</strong> D'ici là, seuls ceux qui gèrent le livre le voient : il rejoindra
                        la bibliothèque et les chroniques à cette date du monde.
                    </span>
                </div>
            ) : null}
            {visibilite !== 'public' ? (
                <div role="status" className="alert w-full" data-testid="livre-visibilite">
                    <FontAwesomeIcon icon={visibilite === 'reserve' ? 'fa-solid fa-key' : 'fa-solid fa-lock'} />
                    <span>
                        {visibilite === 'reserve' ? (
                            acces.reserve_a?.length ? (
                                <>Réservé aux membres de : {acces.reserve_a.map((entite, i) => (
                                    <span key={`${entite.type}-${entite.id}`}>{i ? ', ' : ''}<a className="link font-semibold" href={`/${entite.type}/${entite.id}`}>{entite.title}</a></span>
                                ))}.</>
                            ) : "Réservé : liez le livre à une civilisation ou à une religion pour que ses membres le lisent."
                        ) : "Privé : seuls ceux qui gèrent le livre le lisent."}
                    </span>
                </div>
            ) : null}

            {/* Corps en deux colonnes, comme la maquette : présentation et table des chapitres à gauche ; chiffres clés et
                « À propos » à droite (au-dessus sur téléphone). La lecture suit, sur toute la largeur. */}
            <div className="fiche grid grid-cols-1 lg:grid-cols-3 gap-x-10 w-full items-start">
                <div className="lg:col-span-2 flex flex-col gap-2 min-w-0">
                    <TitleH2 text="Description" icon="fas fa-pen-nib" />
                    <MarkdownTextEditor value={livre.description || 'Aucune description'} />

                    <TitleH2 text="Chapitres" icon="fas fa-book-open" fonctions={FctChapitres} />
                    {loadingChapitres ? (
                        <div className="flex justify-center items-center py-12 w-full">
                            <div className="loading loading-spinner loading-lg"></div>
                        </div>
                    ) : chapitres.length === 0 ? (
                        <EtatVide
                            icon="fa-solid fa-feather-pointed"
                            texte="Ce livre n'a encore aucun chapitre."
                            aide={auth ? "Écrivez le premier chapitre pour ouvrir le livre à ses lecteurs." : null}
                            action={auth ? { label: "Écrire le premier chapitre", icon: "fa-solid fa-plus", onClick: () => showModal(livreContentModal, "add") } : null}
                        />
                    ) : ordre ? (
                        <>
                            <p className="text-sm opacity-70 px-1">Faites glisser les chapitres, ou utilisez les flèches, puis enregistrez.</p>
                            <OrdreChapitres chapitres={ordre} onChange={setOrdre} />
                            <div className="flex flex-wrap gap-2 justify-end w-full">
                                <button type="button" className="btn btn-ghost bg-base-200" onClick={() => setOrdre(null)} disabled={enregistrement}>Annuler</button>
                                <button type="button" className="btn btn-primary" onClick={enregistrerOrdre} disabled={enregistrement}>
                                    <FontAwesomeIcon icon="fa-solid fa-check" />
                                    Enregistrer l'ordre
                                </button>
                            </div>
                        </>
                    ) : (
                        <>
                            {chapitreMarque ? (
                                <div className="flex flex-wrap items-center gap-2 w-full bg-base-200 rounded-3xl px-4 py-2" data-testid="marque-page">
                                    <FontAwesomeIcon icon="fa-solid fa-bookmark" className="text-secondary" />
                                    <button type="button" className="link link-hover font-semibold text-left" onClick={() => (mode === 'chapitres' ? ouvrirChapitre(indexMarque) : allerAuChapitre(chapitreMarque.id))}>
                                        Reprendre au chapitre {romain(indexMarque + 1)}{chapitreMarque.chapitre ? ` · ${chapitreMarque.chapitre}` : ''}
                                    </button>
                                    <button
                                        type="button"
                                        className="btn btn-xs btn-ghost btn-circle ml-auto"
                                        aria-label="Retirer le marque-page"
                                        title="Retirer le marque-page"
                                        onClick={() => { retirerMarquePage(id); setVersionMarque((n) => n + 1); }}
                                    >
                                        <FontAwesomeIcon icon="fa-solid fa-xmark" />
                                    </button>
                                </div>
                            ) : null}
                            {mode === 'chapitres' && !chapitreMarque && !parChapitre ? (
                                <button type="button" className="btn btn-primary self-start" onClick={() => ouvrirChapitre(0)}>
                                    <FontAwesomeIcon icon="fa-solid fa-book-open-reader" />
                                    Commencer la lecture
                                </button>
                            ) : null}
                            <TableChapitres chapitres={chapitres} marquePage={chapitreMarque?.id ?? null} lienChapitre={lienChapitre} />
                        </>
                    )}
                </div>

                <aside className="flex flex-col gap-2 min-w-0 order-first lg:order-none">
                    <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2 bg-base-200 rounded-3xl p-2 mt-4 lg:mt-7">
                        <Stat icon="fa-solid fa-bookmark" label={chapitres.length > 1 ? "Chapitres" : "Chapitre"} value={loadingChapitres ? "…" : chapitres.length} />
                        <Stat icon="fa-solid fa-font" label={words > 1 ? "Mots" : "Mot"} value={loadingChapitres ? "…" : words.toLocaleString('fr-FR')} />
                        <Stat icon="fa-solid fa-hourglass-half" label="Temps de lecture" value={loadingChapitres ? "…" : readingMinutes > 0 ? `~${readingMinutes} min` : "—"} />
                    </div>

                    <TitleH2 text="À propos du livre" icon="fas fa-circle-info" />
                    <div className="flex flex-col gap-2 px-1">
                        <InfoLine icon="fa-solid fa-feather">
                            {livre.author ? <>Écrit par <strong>{livre.author}</strong></> : "Auteur inconnu"}
                        </InfoLine>
                        <InfoLine icon={categorieLivre(livre.categorie).icon}>Catégorie : <strong>{categorieLivre(livre.categorie).label}</strong></InfoLine>
                        <InfoLine icon="fa-solid fa-calendar">{published ? `${acces.a_paraitre ? 'Paraîtra' : 'Paru'} le ${published}` : "Date de parution inconnue"}</InfoLine>
                        <InfoLine icon={MODES_LECTURE[livre.mode_lecture]?.icon ?? MODES_LECTURE.continu.icon}>Lecture proposée : <strong>{(MODES_LECTURE[livre.mode_lecture] ?? MODES_LECTURE.continu).label.toLowerCase()}</strong></InfoLine>
                        {livre.language ? <InfoLine icon="fa-solid fa-language">{livre.language}</InfoLine> : null}
                        <CoauteursSection ecrit={livre} support="livre" gestion={estAuteur} onCoauteurs={droitsParCoauteurs} />
                        <LivreLiensSection ecrit={livre} auth={auth} onLiens={droitsParLiens} />
                    </div>
                </aside>
            </div>

            {/* Lecture : le texte des chapitres, sur toute la largeur */}
            {!loadingChapitres && chapitres.length > 0 && (mode === 'continu' || parChapitre) ? (
                <div className="fiche flex flex-col gap-4 w-full scroll-mt-24" ref={lectureRef}>
                    <TitleH2 text="Lecture" icon="fas fa-book-open-reader" />
                    <div role="group" aria-label="Mode de lecture" className="join self-start">
                        {Object.entries(MODES_LECTURE).map(([cle, config]) => (
                            <button
                                key={cle}
                                type="button"
                                aria-pressed={mode === cle}
                                title={config.aide}
                                className={`btn btn-sm join-item gap-2 ${mode === cle ? 'btn-secondary' : 'btn-ghost bg-base-200'}`}
                                onClick={() => (cle === 'chapitres' && !parChapitre ? (changerMode(cle), ouvrirChapitre(chapitreMarque ? indexMarque : 0)) : changerMode(cle))}
                            >
                                <FontAwesomeIcon icon={config.icon} />
                                {config.label}
                            </button>
                        ))}
                    </div>
                    {recherche ? (
                        <div className="flex flex-wrap items-center gap-2 w-full bg-base-200 rounded-3xl px-4 py-2 text-sm" data-testid="recherche-livre">
                            <FontAwesomeIcon icon="fa-solid fa-magnifying-glass" className="opacity-70" />
                            <span>
                                Recherche : <strong>« {recherche} »</strong>
                                {occurrences !== null ? ` · ${occurrences} occurrence${occurrences > 1 ? 's' : ''} surlignée${occurrences > 1 ? 's' : ''}` : ''}
                            </span>
                            <button type="button" className="btn btn-xs btn-ghost ml-auto" onClick={() => navigate(location.pathname, { replace: true })}>
                                <FontAwesomeIcon icon="fa-solid fa-xmark" />
                                Effacer
                            </button>
                        </div>
                    ) : null}
                    {parChapitre ? (
                        chapitreOuvert ? (
                            <>
                                <NavigationChapitres chapitres={chapitres} index={indexOuvert} ouvrir={ouvrirChapitre} />
                                <LivreChapitre
                                    key={chapitreOuvert.id}
                                    index={indexOuvert}
                                    content={chapitreOuvert}
                                    authorisation={auth}
                                    citations={citationsParChapitre.get(String(chapitreOuvert.id)) ?? []}
                                    onCiter={moderateur ? citer : null}
                                    updateLivreContent={updateChapitre}
                                    deleteLivreContent={(chapitre) => { deleteChapitre(chapitre); navigate(`/bibliotheque/livre/${id}`); }}
                                />
                                <NavigationChapitres chapitres={chapitres} index={indexOuvert} ouvrir={ouvrirChapitre} bas />
                            </>
                        ) : (
                            <EtatVide
                                icon="fa-solid fa-bookmark"
                                texte={`Ce livre n'a pas de chapitre ${numero}.`}
                                action={{ label: 'Lire le premier chapitre', icon: 'fa-solid fa-book-open', onClick: () => ouvrirChapitre(0) }}
                            />
                        )
                    ) : chapitres.map((chapitre, index) => (
                        <LivreChapitre
                            key={chapitre.id ?? index}
                            index={index}
                            content={chapitre}
                            authorisation={auth}
                            citations={citationsParChapitre.get(String(chapitre.id)) ?? []}
                            onCiter={moderateur ? citer : null}
                            updateLivreContent={updateChapitre}
                            deleteLivreContent={deleteChapitre}
                        />
                    ))}
                </div>
            ) : null}
        </>
    ) : null;

    return (
        <>
            <Navbar active="bibliotheque" />
            <main className="container mx-auto p-4">
                <div className="flex flex-col items-center justify-center gap-2">
                    {loading ? (
                        <Skeleton />
                    ) : !livre ? (
                        <>
                            <TitleH1 text="Livre introuvable" icon="fas fa-book" btn={btnReturn} />
                            <p>Ce livre n'existe pas ou n'est plus disponible.</p>
                        </>
                    ) : BodyHTML}

                    <DynamicModal config={modaleLivre} mode="edit" onSubmit={updateLivre} onDelete={() => navigate('/bibliotheque')} />
                    <DynamicModal config={livreContentModal} mode="add" onSubmit={addChapitre} />
                    {moderateur ? <CitationModal cible={citation} onCite={rechargerCitations} /> : null}
                    {livre ? <LivreEnJeu livre={livre} chapitres={chapitres} gestion={auth} onChapitre={addChapitre} /> : null}
                </div>
            </main>
        </>
    );
}
