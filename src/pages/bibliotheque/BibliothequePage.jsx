import { useState, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

import Navbar from "@/components/layout/Navbar";
import TitleH2 from '@/components/ui/TitleH2';
import TitleH1 from '@/components/ui/TitleH1';
import EtagereLivres from '@/components/bibliotheque/EtagereLivres';
import EtagereJournaux from '@/components/bibliotheque/EtagereJournaux';
import SalonsServeur from '@/components/bibliotheque/SalonsServeur';
import DynamicModal from '@/components/modals/DynamicModal';
import GrimoireHero from '@/components/layout/GrimoireHero';
import DynamicNavbar from "@/components/layout/DynamicNavbar";

import JournalList from '@/components/bibliotheque/JournalList';
import PassagesLivres from '@/components/bibliotheque/PassagesLivres';
import BarreFiltres from '@/components/ui/BarreFiltres';

import { showModal } from '@/utils/showModal';
import { requireLogin } from '@/utils/requireLogin';
import { getSessionUser } from '@/services/session';
import { correspond, normalize, parDate, parTitre, useFiltresMemorises } from '@/utils/filtres';
import { journalModal } from '@/config/modals/journal';
import { CATEGORIES_JOURNAUX, CATEGORIE_JOURNAL_DEFAUT } from '@/config/journaux';
import { CATEGORIES_LIVRES, CATEGORIE_LIVRE_DEFAUT } from '@/config/livres';
import { visibiliteEcrit } from '@/config/ecrits';
import { livreModal } from '@/config/modals/livre';
import {
    getJournaux,
    getLivres,
    getTousLesLiens,
    getTousLesCoauteurs,
    getSalons,
    rechercherDansLesLivres
} from "@/services/api"
import EtatVide from '@/components/ui/EtatVide';

// ===== Filtres de la bibliothèque (BarreFiltres) =====
const FILTRES_DEFAUT = { recherche: '', afficher: 'tous', tri: 'publication-desc', mesEcrits: false, visibilite: 'tous', categorie: 'toutes', categorieLivre: 'toutes' };

const AFFICHER = { tous: 'Journaux, livres et salons', journaux: 'Journaux seulement', livres: 'Livres seulement', salons: 'Salons du serveur seulement' };
const VISIBILITES = { tous: 'Toutes les visibilités', publics: 'Publics seulement', reserves: 'Réservés seulement', prives: 'Privés seulement' };
const VISIBILITE_FILTRE = { publics: 'public', reserves: 'reserve', prives: 'prive' };
// Catégories des journaux (config/journaux.js), « Monde » en tête ; un journal sans catégorie est « Divers »
const CATEGORIES = { toutes: 'Toutes les catégories de journal', ...Object.fromEntries(Object.entries(CATEGORIES_JOURNAUX).map(([cle, { label }]) => [cle, label])) };
// Catégories des livres (config/livres.js), « Textes officiels » en tête ; un livre sans catégorie est « Divers »
const CATEGORIES_LIVRE = { toutes: 'Toutes les catégories de livre', ...Object.fromEntries(Object.entries(CATEGORIES_LIVRES).map(([cle, { label }]) => [cle, label])) };

// Par support : clé du filtre, catégorie par défaut et catégorie réservée aux administrateurs, toujours en tête
const CATEGORIE_SUPPORT = {
  journal: { filtre: 'categorie', defaut: CATEGORIE_JOURNAL_DEFAUT, enTete: 'monde' },
  livre: { filtre: 'categorieLivre', defaut: CATEGORIE_LIVRE_DEFAUT, enTete: 'officiel' },
};

const TRIS = {
  'publication-desc': { label: 'Publication RP : récents', compare: parDate((e) => e.published_date, -1) },
  'publication-asc': { label: 'Publication RP : anciens', compare: parDate((e) => e.published_date, 1) },
  'ajout-desc': { label: 'Ajoutés récemment', compare: parDate((e) => e.created_at, -1) },
  'titre-asc': { label: 'Titre : A → Z', compare: parTitre((e) => e.title, 1) },
  'titre-desc': { label: 'Titre : Z → A', compare: parTitre((e) => e.title, -1) },
};
const TRI_LIBELLES = Object.fromEntries(Object.entries(TRIS).map(([value, { label }]) => [value, label]));

// Noms des civilisations, commerces, religions, alliances, guerres et personnages liés à chaque écrit, pour la recherche :
// Map "livre-12" / "journal-3" -> texte. Une entité privée n'est cherchable que par un administrateur.
const indexerLiens = (liens, user) => {
  const index = new Map();
  for (const { support, ecrit_id: ecritId, entite } of Array.isArray(liens) ? liens : []) {
    if (!entite?.title || (entite.is_public === false && !user?.is_admin)) continue;
    const cle = `${support}-${ecritId}`;
    index.set(cle, `${index.get(cle) || ''} ${entite.title}`);
  }
  return index;
};

// L'API ne sert que les écrits que l'utilisateur peut lire (privés, réservés, livres à paraître : Shard-API
// services/acces_ecrits.py) ; le filtre local reste pour la liste gardée dans le navigateur. Puis recherche (titre,
// auteur, description, noms de ce qui y est lié et, pour les livres, texte des chapitres : parTexte), « mes écrits »
// (dont ceux dont on est co-auteur : coecrits, clés "livre-12"), visibilité et tri
const filtrerEcrits = (ecrits, support, filtres, user, liens, { coecrits = new Set(), parTexte = new Set() } = {}) => {
  const categorie = CATEGORIE_SUPPORT[support];
  const query = normalize(filtres.recherche.trim());
  const mien = (ecrit) => ecrit.user_id === user?.id || coecrits.has(`${support}-${ecrit.id}`);
  return (ecrits || [])
    .filter((ecrit) => ecrit.is_public !== false || user?.is_admin || mien(ecrit))
    .filter((ecrit) => !filtres.mesEcrits || mien(ecrit))
    .filter((ecrit) => filtres.visibilite === 'tous' || visibiliteEcrit(ecrit) === VISIBILITE_FILTRE[filtres.visibilite])
    .filter((ecrit) => filtres[categorie.filtre] === 'toutes' || (ecrit.categorie || categorie.defaut) === filtres[categorie.filtre])
    .filter((ecrit) => parTexte.has(ecrit.id) || correspond(query, [ecrit.title, ecrit.author, ecrit.description, liens.get(`${support}-${ecrit.id}`)]))
    .sort(TRIS[filtres.tri].compare)
    // Journaux « Monde » et livres « Textes officiels » toujours en tête, quel que soit le tri (dans l'ordre de ce tri)
    .sort((a, b) => Number(b.categorie === categorie.enTete) - Number(a.categorie === categorie.enTete));
};

// Livres rangés par catégorie, une étagère par catégorie non vide, dans l'ordre de config/livres.js
const etageresParCategorie = (livres) => Object.entries(CATEGORIES_LIVRES)
  .map(([cle, infos]) => ({ cle, ...infos, livres: livres.filter((livre) => (livre.categorie || CATEGORIE_LIVRE_DEFAUT) === cle) }))
  .filter((etagere) => etagere.livres.length > 0);

export default function BibliothequePage() {
    const [journaux, setJournaux] = useState([]);
    const [livres, setLivres] = useState([]);
    const [loadingJournaux, setLoadingJournaux] = useState(true);
    const [loadingLivres, setLoadingLivres] = useState(true);
    const [storageJournaux, setStorageJournaux] = useState(JSON.parse(localStorage.getItem('journaux')) || []);
    const [storageLivres, setStorageLivres] = useState(JSON.parse(localStorage.getItem('livres')) || []);
    const [filtres, changerFiltres] = useFiltresMemorises('bibliotheque-filtres', FILTRES_DEFAUT, { afficher: AFFICHER, tri: TRIS, visibilite: VISIBILITES, categorie: CATEGORIES, categorieLivre: CATEGORIES_LIVRE });
    const user = getSessionUser();

    // Liens du menu (/bibliotheque#journaux, #livres, config/navbar.js) : n'affichent que ce support. L'ancre est ensuite
    // retirée de l'adresse, pour que le filtre « Afficher » reste libre ; un nouveau clic la remet.
    useEffect(() => {
        const suivreAncre = () => {
            const ancre = window.location.hash.slice(1);
            if (!['journaux', 'livres', 'salons'].includes(ancre)) return;
            if (filtres.afficher !== ancre) changerFiltres({ ...filtres, afficher: ancre });
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
        };
        suivreAncre();
        window.addEventListener('hashchange', suivreAncre);
        return () => window.removeEventListener('hashchange', suivreAncre);
    }, [filtres, changerFiltres]);
    // Index de recherche des liens (vide tant qu'il n'est pas chargé : la recherche porte alors sur les écrits seuls)
    const [liens, setLiens] = useState(() => new Map());

    useEffect(() => {
        let annule = false;
        getTousLesLiens()
            .then((data) => { if (!annule) setLiens(indexerLiens(data, getSessionUser())); })
            .catch((error) => console.error('Error fetching liens:', error));
        return () => { annule = true; };
    }, []);

    // Écrits dont l'utilisateur est co-auteur ("livre-12", "journal-3") : « Mes écrits » et écrits privés
    const [coecrits, setCoecrits] = useState(() => new Set());
    useEffect(() => {
        const moi = getSessionUser();
        if (!moi) return undefined;
        let annule = false;
        getTousLesCoauteurs()
            .then((data) => {
                if (annule) return;
                setCoecrits(new Set((Array.isArray(data) ? data : []).filter((c) => c.user_id === moi.id).map((c) => `${c.support}-${c.ecrit_id}`)));
            })
            .catch((error) => console.error('Error fetching coauteurs:', error));
        return () => { annule = true; };
    }, []);

    // Recherche dans le texte des livres (Shard-API services/recherche_livres.py), dès 3 lettres, après une courte pause
    const rechercheTexte = filtres.recherche.trim();
    const chercherTexte = normalize(rechercheTexte).replace(/\s/g, '').length >= 3 && ['tous', 'livres'].includes(filtres.afficher);
    const [texte, setTexte] = useState({ q: '', livres: [], total: 0, chargement: false });
    useEffect(() => {
        if (!chercherTexte) return undefined;
        const controleur = new AbortController();
        const minuteur = setTimeout(() => {
            setTexte((precedent) => ({ ...precedent, chargement: true }));
            rechercherDansLesLivres(rechercheTexte, { signal: controleur.signal })
                .then((data) => setTexte({ q: rechercheTexte, livres: Array.isArray(data?.livres) ? data.livres : [], total: data?.total ?? 0, chargement: false }))
                .catch((error) => {
                    if (error.name === 'AbortError') return;
                    console.error('Error searching livres:', error);
                    setTexte({ q: rechercheTexte, livres: [], total: 0, chargement: false });
                });
        }, 350);
        return () => { clearTimeout(minuteur); controleur.abort(); };
    }, [rechercheTexte, chercherTexte]);
    // Résultats de la recherche en cours seulement (une réponse plus ancienne n'est pas montrée)
    const passages = chercherTexte && texte.q === rechercheTexte ? texte.livres : [];

    // Salons du serveur (taverne, rumeurs, diplomatie) : ceux qui ne sont pas encore reliés, pour les administrateurs seulement
    const [salons, setSalons] = useState([]);
    useEffect(() => {
        let annule = false;
        getSalons()
            .then((data) => { if (!annule) setSalons(Array.isArray(data) ? data : []); })
            .catch((error) => console.error('Error fetching salons:', error));
        return () => { annule = true; };
    }, []);

    const effacerFiltres = { label: "Effacer les filtres", icon: "fa-solid fa-xmark", onClick: () => changerFiltres(FILTRES_DEFAUT) };

    useEffect(() => {
        const MIN_LOADING_TIME = 1000;
        const startTime = Date.now();
        getJournaux()
            .then((data) => {
                // console.log('Journaux fetched:', data);
                // Ajouter les liens pour redirection vers la page de détail
                const journauxWithLinks = data.map(journal => ({
                    ...journal,
                    // link: `/bibliotheque/journal/${journal.id}`
                }));
                setJournaux([...journauxWithLinks]);
                setStorageJournaux([...journauxWithLinks]);
                localStorage.setItem('journaux', JSON.stringify([...journauxWithLinks]));
                const elapsedTime = Date.now() - startTime;
                const remainingTime = MIN_LOADING_TIME - elapsedTime;
                if (remainingTime > 0) {
                    setTimeout(() => setLoadingJournaux(false), remainingTime);
                } else {
                    setLoadingJournaux(false);
                }
                // setJournaux(journaux_exemple); // Temporary: use example journals until API is ready
            })
            .catch((error) => {
                console.error('Error fetching journaux:', error);
                setJournaux([]);
                setStorageJournaux([]);
                localStorage.removeItem('journaux');
                const elapsedTime = Date.now() - startTime;
                const remainingTime = MIN_LOADING_TIME - elapsedTime;
                if (remainingTime > 0) {
                    setTimeout(() => setLoadingJournaux(false), remainingTime);
                } else {
                    setLoadingJournaux(false);
                }
            });
    }, []);

    const updateJournal = (journal) => {
        setJournaux((prevJournaux) => [...prevJournaux, journal]);
        setStorageJournaux((prevStorageJournaux) => [...prevStorageJournaux, journal]);
        localStorage.setItem('journaux', JSON.stringify([...storageJournaux, journal]));
    };

    useEffect(() => {
        const MIN_LOADING_TIME = 1000;
        const startTime = Date.now();

        getLivres()
            .then((data) => {
                // console.log('Livres fetched:', data);
                setLivres([...data]);
                setStorageLivres([...data]);
                localStorage.setItem('livres', JSON.stringify([...data]));
                const elapsedTime = Date.now() - startTime;
                const remainingTime = MIN_LOADING_TIME - elapsedTime;
                if (remainingTime > 0) {
                    setTimeout(() => setLoadingLivres(false), remainingTime);
                } else {
                    setLoadingLivres(false);
                }
                // setLivres(livres_exemple); // Temporary: use example books until API is ready
            })
            .catch((error) => {
                console.error('Error fetching livres:', error);
                setLivres([]);
                setStorageLivres([]);
                localStorage.removeItem('livres');
                const elapsedTime = Date.now() - startTime;
                const remainingTime = MIN_LOADING_TIME - elapsedTime;
                if (remainingTime > 0) {
                    setTimeout(() => setLoadingLivres(false), remainingTime);
                } else {
                    setLoadingLivres(false);
                }
            });
    }, []);

    const updateLivre = (livre) => {
        setLivres((prevLivres) => [...prevLivres, livre]);
        setStorageLivres((prevStorageLivres) => [...prevStorageLivres, livre]);
        localStorage.setItem('livres', JSON.stringify([...storageLivres, livre]));
    };

    // Pendant le chargement : la dernière liste gardée dans le navigateur
    const sourceJournaux = loadingJournaux ? storageJournaux : journaux;
    const sourceLivres = loadingLivres ? storageLivres : livres;
    const journauxFiltres = filtrerEcrits(sourceJournaux, 'journal', filtres, user, liens, { coecrits });
    const livresFiltres = filtrerEcrits(sourceLivres, 'livre', filtres, user, liens, { coecrits, parTexte: new Set(passages.map((resultat) => resultat.livre.id)) });
    // Passages des livres affichés par les autres filtres (catégorie, « mes écrits », visibilité)
    const idsLivresFiltres = new Set(livresFiltres.map((livre) => livre.id));
    const passagesFiltres = passages.filter((resultat) => idsLivresFiltres.has(resultat.livre.id));
    // Les salons ne sont pas des écrits : ni auteur, ni visibilité, ni catégorie ; seule la recherche les filtre
    const salonsFiltres = salons
        .filter((salon) => salon.disponible || user?.is_admin)
        .filter((salon) => correspond(normalize(filtres.recherche.trim()), [salon.label, salon.description]));
    const afficherSalons = (filtres.afficher === 'tous' || filtres.afficher === 'salons') && !filtres.mesEcrits && filtres.visibilite !== 'prives';

    const journaux_fonctions = [
        // { id: 1, title: "Nouveau", icon: "fas fa-plus", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: true, function: () => showModal(journalModal, "add") }
    ];

    const livres_fonctions = [
        // { id: 1, title: "Nouveau", icon: "fas fa-plus", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: true, function: () => showModal(livreModal, "add") }
    ];

    return (
        <>
            <Navbar active="bibliotheque" />
            <div className="container mx-auto p-4">
                <div className="flex flex-col items-center justify-center flex-col gap-2">

                    <GrimoireHero
                        icon="fa-solid fa-book"
                        title="La Bibliothèque de Tetrago"
                        description="Chaque journal est un souvenir, chaque livre un monde : ici s'accumulent les récits que la communauté refuse de laisser s'effacer. Venez les lire, ou déposez-y les vôtres."
                        topRight={
                            <div className="flex flex-col gap-2">
                                <button onClick={() => requireLogin(() => showModal(journalModal, "add"), "publier un journal")} className={`flex flex-nowrap justify-end gap-2 items-center h-full bg-base-200 hover:bg-base-300 text-base-content rounded-3xl tooltip tooltip-left`} data-tip="Nouveau Journal" style={{ padding: '0.75rem 0.75rem 0.75rem 1.25rem', cursor: 'pointer' }}>
                                    <span className="flex">Journal</span>
                                    <FontAwesomeIcon icon="fas fa-plus" />
                                </button>
                                <button onClick={() => requireLogin(() => showModal(livreModal, "add"), "écrire un livre")} className={`flex flex-nowrap justify-end gap-2 items-center h-full bg-base-200 hover:bg-base-300 text-base-content rounded-3xl tooltip tooltip-left`} data-tip="Nouveau Livre" style={{ padding: '0.75rem 0.75rem 0.75rem 1.25rem', cursor: 'pointer' }}>
                                    <span className="flex">Livre</span>
                                    <FontAwesomeIcon icon="fas fa-plus" />
                                </button>
                            </div>
                        }
                    />
                    {/* <DynamicNavbar active_id="bibliotheque" /> */}

                    <BarreFiltres
                        filtres={filtres}
                        defauts={FILTRES_DEFAUT}
                        onChange={changerFiltres}
                        recherche={{ placeholder: "Titre, auteur, lieu, personnage, texte des livres…", label: "Rechercher dans la bibliothèque" }}
                        selects={[
                            { name: 'afficher', label: 'Afficher', options: AFFICHER },
                            // Journaux et livres affichés ensemble : un filtre de catégorie pour chacun
                            ...(['tous', 'journaux'].includes(filtres.afficher) ? [{ name: 'categorie', label: filtres.afficher === 'tous' ? 'Catégorie des journaux' : 'Catégorie', options: CATEGORIES, className: 'sm:w-52' }] : []),
                            ...(['tous', 'livres'].includes(filtres.afficher) ? [{ name: 'categorieLivre', label: filtres.afficher === 'tous' ? 'Catégorie des livres' : 'Catégorie', options: CATEGORIES_LIVRE, className: 'sm:w-52' }] : []),
                            // Tri, visibilité et « Mes écrits » ne concernent que les écrits, pas les salons du serveur
                            ...(filtres.afficher !== 'salons' ? [{ name: 'tri', label: 'Trier', options: TRI_LIBELLES, className: 'sm:w-56' }] : []),
                            ...(user && filtres.afficher !== 'salons' ? [{ name: 'visibilite', label: 'Visibilité', options: VISIBILITES, className: 'sm:w-48' }] : []),
                        ]}
                        toggles={user && filtres.afficher !== 'salons' ? [{ name: 'mesEcrits', label: 'Mes écrits' }] : []}
                    />

                    

                    {afficherSalons ? (
                        <>
                            <TitleH2 text="Salons du serveur" />
                            <p className="w-full px-1 text-sm opacity-70">Les échanges de la taverne, des rumeurs et de la diplomatie sur le serveur Discord, à lire ici. Pour y prendre part, rendez-vous sur Discord.</p>
                            {salonsFiltres.length === 0 ? (
                                filtres.recherche.trim()
                                    ? <EtatVide icon="fa-solid fa-magnifying-glass" texte="Aucun salon ne correspond à votre recherche." action={effacerFiltres} />
                                    : <EtatVide icon="fa-brands fa-discord" texte="Aucun salon du serveur n'est encore relié au site." />
                            ) : <SalonsServeur salons={salonsFiltres} admin={Boolean(user?.is_admin)} />}
                        </>
                    ) : null}

                    {['tous', 'journaux'].includes(filtres.afficher) ? (
                        <>
                            <TitleH2 text="Journaux" fonctions={journaux_fonctions} aide="journal" />
                            {loadingJournaux && storageJournaux.length === 0 ? (
                                <div style={{ width: '100%' }}>
                                    <i>Chargement des journaux...</i>
                                </div>
                            ) : sourceJournaux.length === 0 ? (
                                <EtatVide
                                    icon="fa-solid fa-newspaper"
                                    texte="Aucun journal n'a encore été publié."
                                    aide="Un journal relie un salon Discord au site : ses messages deviennent le récit de vos personnages."
                                    action={{ label: "Publier un journal", icon: "fa-solid fa-plus", onClick: () => requireLogin(() => showModal(journalModal, "add"), "publier un journal") }}
                                />
                            ) : journauxFiltres.length === 0 ? (
                                <EtatVide icon="fa-solid fa-magnifying-glass" texte="Aucun journal ne correspond à vos filtres." action={effacerFiltres} />
                            ) : <JournalList journaux={journauxFiltres} />}
                        </>
                    ) : null}

                    <DynamicModal config={journalModal} mode="add" onSubmit={(journal) => { updateJournal(journal) }} />

                    {['tous', 'livres'].includes(filtres.afficher) ? (
                        <>
                            <TitleH2 text="Livres" fonctions={livres_fonctions} aide="livre" />
                            {loadingLivres && storageLivres.length === 0 ? (
                                <div style={{ width: '100%' }}>
                                    <i>Chargement des livres...</i>
                                </div>
                            ) : sourceLivres.length === 0 ? (
                                <EtatVide
                                    icon="fa-solid fa-book"
                                    texte="Aucun livre n'a encore été écrit."
                                    aide="Un livre raconte en chapitres l'histoire, les légendes ou les lois de votre monde."
                                    action={{ label: "Écrire un livre", icon: "fa-solid fa-plus", onClick: () => requireLogin(() => showModal(livreModal, "add"), "écrire un livre") }}
                                />
                            ) : livresFiltres.length === 0 ? (
                                <EtatVide icon="fa-solid fa-magnifying-glass" texte="Aucun livre ne correspond à vos filtres." action={effacerFiltres} />
                            ) : filtres.categorieLivre !== 'toutes' ? (
                                <EtagereLivres books={livresFiltres} text='livre(s)' height={12} width={4} orientation='vertical' />
                            ) : (
                                // Toutes les catégories : une étagère par catégorie, « Textes officiels » en tête
                                <div className="w-full flex flex-col gap-4">
                                    {etageresParCategorie(livresFiltres).map((etagere) => (
                                        <section key={etagere.cle} className="w-full" aria-label={etagere.label}>
                                            <h3 className="flex items-center gap-2 text-sm font-semibold opacity-80">
                                                <FontAwesomeIcon icon={etagere.icon} />
                                                <span>{etagere.label}</span>
                                                <span className="badge badge-ghost badge-sm">{etagere.livres.length}</span>
                                            </h3>
                                            <EtagereLivres books={etagere.livres} text='livre(s)' height={12} width={4} orientation='vertical' />
                                        </section>
                                    ))}
                                </div>
                            )}
                            {chercherTexte && (passagesFiltres.length > 0 || (texte.chargement && passages.length === 0)) ? (
                                <PassagesLivres resultats={passagesFiltres} recherche={rechercheTexte} chargement={texte.chargement} />
                            ) : null}
                        </>
                    ) : null}

                    <DynamicModal config={livreModal} mode="add" onSubmit={(livre) => { updateLivre(livre) }} />

                </div>
            </div>
        </>
    );
}