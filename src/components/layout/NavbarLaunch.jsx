import { oublierAppareil } from '@/services/push';
import React from 'react'
import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'

import '@/components/layout/Navbar.css';
import { syncSessionUser, clearSession } from '@/services/session';
import { AIDES, CARTE, LAUNCH, OUTILS } from '@/config/navbar';
import RechercheGlobale from '@/components/layout/RechercheGlobale';
import { BoutonNotifications, ContenuNotifications } from '@/components/layout/Notifications';
import useNotifications from '@/components/layout/useNotifications';
import { ouvrirRecherche } from '@/utils/recherche';
import ExternalLoginButtons from '@/components/users/ExternalLoginButtons';

// Sections du site (config/navbar.js) : menu latéral groupé, et liens visibles de la barre sur grand écran (xl)
// Listes déroulantes de la barre : sur un écran trop bas, elles défilent au lieu de sortir de l'écran.
// 7rem : barre fixe (top-3 + hauteur) et marge mt-6 ; flex-nowrap, sinon .menu de DaisyUI repasserait en colonnes.
const DEROULANT_DEFILANT = 'max-h-[calc(100dvh-7rem)] overflow-y-auto overscroll-contain flex-nowrap';
const menuItemClass = (actif) => `justify-start flex-row gap-2 pr-5 pl-4 rounded-box rounded-3xl ${actif ? 'bg-secondary text-secondary-content' : ''}`;
const barItemClass = (actif) => `btn btn-ghost btn-sm rounded-3xl gap-2 ${actif ? 'bg-secondary text-secondary-content' : ''}`;

const MenuLien = ({ lien, active }) => (
    <li>
        <a href={lien.href} className={menuItemClass(active === lien.id)}>
            <FontAwesomeIcon icon={lien.icon} />
            <span>{lien.text}</span>
        </a>
    </li>
);

const LienAdmin = ({ href, id, icon, text, active, moderateurs = false }) => (
    <li>
        <a href={href} className={menuItemClass(active === id)}>
            <FontAwesomeIcon icon={icon} />
            <span>{text}</span>
            <span className="tooltip" data-tip={moderateurs ? 'Admins et modérateurs RP' : 'Admin uniquement'} data-place="top">
                <FontAwesomeIcon icon="fa-solid fa-key" className={moderateurs ? 'text-warning' : 'text-error'} />
            </span>
        </a>
    </li>
);

// Thèmes DaisyUI proposés ; d'autres ont été essayés (winter, lemonade, night, dim, synthwave, aqua, coffee)
const THEMES = [
    { id: 'light', icon: 'fa-solid fa-sun', text: 'Clair' },
    { id: 'dark', icon: 'fa-solid fa-moon', text: 'Sombre' },
];

// ===== Panneaux latéraux =====
// Menu, compte, thème et notifications (à gauche), joueurs connectés (à droite) : masqués par défaut, ils glissent depuis le bord
// de leur bouton de la barre. Se ferment par la croix, un clic sur le voile, ou Échap. Rendus dans body, comme la
// modale de recherche.
// apres : contenu placé juste sous la liste (des boutons, que le style .menu de la liste dérangerait), facultatif
function PanneauLateral({ id, label, ouvert, fermer, entete, cote = 'gauche', apres = null, children }) {
    const fermerRef = useRef(null);

    useEffect(() => {
        if (!ouvert) return;
        fermerRef.current?.focus();
        // La page ne défile pas derrière le panneau ouvert
        const debordement = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const surTouche = (e) => { if (e.key === 'Escape') fermer(); };
        window.addEventListener('keydown', surTouche);
        return () => {
            document.body.style.overflow = debordement;
            window.removeEventListener('keydown', surTouche);
        };
    }, [ouvert, fermer]);

    return createPortal(
        <div className={`fixed inset-0 z-1000 ${ouvert ? '' : 'pointer-events-none'}`}>
            <div
                aria-hidden="true"
                onClick={fermer}
                className={`absolute inset-0 bg-black/40 transition-opacity duration-200 ${ouvert ? 'opacity-100' : 'opacity-0'}`}
            ></div>
            <aside
                id={id}
                aria-label={label}
                inert={!ouvert}
                className={`absolute top-3 bottom-3 w-72 max-w-[calc(100vw-1.5rem)] flex flex-col rounded-3xl bg-base-200 shadow-xl transition-transform duration-200 ease-out ${cote === 'droite' ? 'right-3' : 'left-3'} ${ouvert ? 'translate-x-0' : cote === 'droite' ? 'translate-x-[calc(100%+1rem)]' : '-translate-x-[calc(100%+1rem)]'}`}
            >
                <div className="flex items-center justify-between gap-2 p-2 pl-4">
                    {entete}
                    <button ref={fermerRef} type="button" onClick={fermer} aria-label="Fermer" className="btn btn-ghost btn-circle">
                        <FontAwesomeIcon icon="fa-solid fa-xmark" />
                    </button>
                </div>
                {/* Avec un contenu à la suite, la liste ne s'étire pas : il vient juste sous elle */}
                <ul className={`menu w-full ${apres ? 'flex-initial' : 'flex-1'} min-h-0 flex-nowrap overflow-y-auto overscroll-contain p-2 pt-0 gap-1`}>
                    {children}
                </ul>
                {apres}
            </aside>
        </div>,
        document.body
    );
}

const TitrePanneau = ({ icon, text }) => (
    <span className="flex items-center gap-2 text-lg font-semibold whitespace-nowrap">
        <FontAwesomeIcon icon={icon} />
        {text}
    </span>
);

const EnteteMenu = (
    <a href="/" className="flex items-center gap-2">
        <img src="/images/logo/tetrago.svg" alt="" width={32} height={32} />
        <span className="font-display text-xl">Tetrago</span>
    </a>
);

function ContenuMenu({ active, User, fermer, nonLues, ouvrirNotifications }) {
    const rechercher = () => {
        fermer();
        ouvrirRecherche();
    };

    return (
        <>
            <MenuLien lien={{ id: 'home', href: '/', icon: 'fa-solid fa-house', text: 'Accueil' }} active={active} />
            {/* Sous 1024 px (lg), la loupe de la barre laisse sa place : la recherche s'ouvre d'ici */}
            <li className="lg:hidden">
                <button type="button" onClick={rechercher} className={menuItemClass(false)}>
                    <FontAwesomeIcon icon="fa-solid fa-magnifying-glass" />
                    <span>Rechercher</span>
                </button>
            </li>
            {/* De même pour la cloche des notifications */}
            {User && (
                <li className="lg:hidden">
                    <button type="button" onClick={() => { fermer(); ouvrirNotifications(); }} className={menuItemClass(false)}>
                        <FontAwesomeIcon icon="fa-solid fa-bell" />
                        <span>Notifications</span>
                        {nonLues > 0 && <span className="badge badge-error badge-sm" aria-label={`${nonLues} non lue${nonLues > 1 ? 's' : ''}`}>{nonLues > 99 ? '99+' : nonLues}</span>}
                    </button>
                </li>
            )}
            <li className="menu-title pt-3 pb-1">Découvrir</li>
            {LAUNCH.map((lien) => <MenuLien key={lien.id} lien={lien} active={active} />)}
            <MenuLien lien={AIDES} active={active} />
            <MenuLien lien={OUTILS} active={active} />
            <MenuLien lien={{ ...CARTE, text: 'Cartographie' }} active={active} />
            <MenuLien lien={{ id: 'calendrier', href: '/calendrier', icon: 'fa-solid fa-calendar-days', text: 'Calendrier' }} active={active} />
            <MenuLien lien={{ id: 'chroniques', href: '/chroniques', icon: 'fa-solid fa-timeline', text: 'Chroniques' }} active={active} />
            <MenuLien lien={{ id: 'roadmap', href: '/roadmap', icon: 'fa-solid fa-route', text: 'Feuille de route' }} active={active} />

        </>
    );
}

function ContenuCompte({ active, User }) {
    if (!User) {
        return (
            <>
                <MenuLien lien={{ id: 'login', href: '/login', icon: 'right-to-bracket', text: 'Connexion' }} active={active} />
                <MenuLien lien={{ id: 'register', href: '/register', icon: 'user-plus', text: 'Inscription' }} active={active} />
            </>
        );
    }

    const deconnecter = async () => {
        // Avant d'effacer la session : cet appareil ne reçoit plus les notifications du joueur
        await oublierAppareil();
        clearSession();
        window.location.reload();
    };

    return (
        <>
            <li className="px-4 pb-3">
                <div className="flex flex-col items-start gap-1 p-0 cursor-default pointer-events-none">
                    <i className="opacity-70">Connecté en tant que</i>
                    <b className="text-primary">{User.full_name || User.username}</b>
                </div>
            </li>
            <MenuLien lien={{ id: 'profil', href: '/profil', icon: 'fa-solid fa-user', text: 'Profil' }} active={active} />
            <li>
                <button type="button" onClick={deconnecter} className={`${menuItemClass(false)} hover:bg-error hover:text-error-content`}>
                    <FontAwesomeIcon icon="right-from-bracket" />
                    <span>Déconnexion</span>
                </button>
            </li>
            {/* Administration : réservée aux administrateurs (clé rouge) et, pour certains liens, aux modérateurs RP (clé jaune) */}
            {(User.is_admin || User.is_moderateur) && <li className="menu-title pt-3 pb-1">Administration</li>}
            {User.is_admin && (
                <>
                    <LienAdmin href="/users" id="users" icon="fa-solid fa-users" text="Utilisateurs" active={active} />
                    <LienAdmin href="https://api.tetrago.fr" id="api" icon="fa-solid fa-server" text="API" active={active} />
                    <LienAdmin href="/admin/dimensions" id="admin-dimensions" icon="fa-solid fa-earth-europe" text="Dimensions" active={active} />
                    <LienAdmin href="/admin/monde" id="admin-monde" icon="fa-solid fa-chart-simple" text="Statistiques du monde" active={active} />
                    <LienAdmin href="/admin/score-rp" id="admin-score-rp" icon="fa-solid fa-building" text="Bâtiments des Ouvrages Tempérance" active={active} />
                </>
            )}
            {(User.is_admin || User.is_moderateur) && (
                <>
                    <LienAdmin href="/moderation" id="moderation" icon="fa-solid fa-gavel" text="Tableau de bord RP" active={active} moderateurs />
                    <LienAdmin href="/admin/personnages" id="admin-personnages" icon="fa-solid fa-dna" text="Espèces et classes" active={active} moderateurs />
                </>
            )}
        </>
    );
}

function ContenuTheme({ theme, choisir }) {
    return THEMES.map((option) => (
        <li key={option.id}>
            <button type="button" aria-pressed={theme === option.id} onClick={() => choisir(option.id)} className={menuItemClass(theme === option.id)}>
                <FontAwesomeIcon icon={option.icon} />
                <span>{option.text}</span>
            </button>
        </li>
    ));
}

export default function NavbarLaunch({ active = '' }) {
    useEffect(() => {
        // Réaligne le profil stocké sur celui de l'API, et efface la session si le jeton n'est plus valide
        syncSessionUser();
    }, []);

    // Theme
    const [theme, setTheme] = useState(() => {
        const saved = localStorage.getItem('theme');
        if (saved) {
            return saved;
        }
        // Use system preference
        const prefersDark = window.matchMedia(
            "(prefers-color-scheme: dark)"
        ).matches;
        return prefersDark ? "dark" : "light";
    });

    useEffect(() => {
        // Apply the theme to the DOM whenever it changes
        const html = document.documentElement;
        html.setAttribute('data-theme', theme);
        localStorage.setItem('theme', theme);
        // console.log("Current theme:", theme);
    }, [theme]);

    const updateTheme = (newTheme) => {
        setTheme(newTheme);
    }

    // User Data
    const User = JSON.parse(localStorage.getItem('user'));

    // Notifications du joueur connecté (cloche), relevées en arrière-plan
    const notifications = useNotifications(Boolean(User && localStorage.getItem('token')));
    const { rafraichir: rafraichirNotifications } = notifications;

    // Panneaux latéraux ('menu', 'compte', 'theme', 'notifications', 'joueurs' ou null) : à la fermeture, le focus revient au bouton qui l'a ouvert
    const [panneau, setPanneau] = useState(null);
    const boutonsRef = useRef({});
    const fermerPanneau = useCallback(() => {
        boutonsRef.current[panneau]?.focus();
        setPanneau(null);
    }, [panneau]);
    const ouvrirNotifications = () => {
        setPanneau('notifications');
        rafraichirNotifications();
    };
    const choisirTheme = (nouveau) => {
        updateTheme(nouveau);
        fermerPanneau();
    };

    const boutonPanneau = (cle, { tip, label, icon, text, textClass = 'hidden lg:inline' }) => (
        <div className="tooltip tooltip-right" data-tip={tip}>
            <button
                ref={(element) => { boutonsRef.current[cle] = element; }}
                type="button"
                aria-label={label}
                aria-expanded={panneau === cle}
                aria-controls={`panneau-${cle}`}
                onClick={() => setPanneau(cle)}
                className="btn bg-base-200 rounded-3xl btn-ghost"
            >
                <FontAwesomeIcon icon={icon} />
                <span className={textClass}>{text}</span>
            </button>
        </div>
    );

    // Render
    return (
        <>
            <PanneauLateral id="panneau-menu" label="Menu principal" ouvert={panneau === 'menu'} fermer={fermerPanneau} entete={EnteteMenu}>
                <ContenuMenu active={active} User={User} fermer={fermerPanneau} nonLues={notifications.nonLues} ouvrirNotifications={ouvrirNotifications} />
            </PanneauLateral>
            <PanneauLateral
                id="panneau-compte"
                label="Compte"
                ouvert={panneau === 'compte'}
                fermer={fermerPanneau}
                entete={<TitrePanneau icon={User ? 'fa-solid fa-user-check' : 'fa-solid fa-user-plus'} text={User ? 'Compte' : 'Connexion'} />}
                // Connexion par compte externe lié, sauf sur la page de connexion qui a déjà ces boutons
                apres={!User && active !== 'login' ? <ExternalLoginButtons compact /> : null}
            >
                <ContenuCompte active={active} User={User} />
            </PanneauLateral>
            <PanneauLateral id="panneau-theme" label="Thème" ouvert={panneau === 'theme'} fermer={fermerPanneau} entete={<TitrePanneau icon="fa-solid fa-palette" text="Thème" />}>
                <ContenuTheme theme={theme} choisir={choisirTheme} />
            </PanneauLateral>
            {User && (
                <PanneauLateral id="panneau-notifications" label="Notifications" ouvert={panneau === 'notifications'} fermer={fermerPanneau} entete={<TitrePanneau icon="fa-solid fa-bell" text="Notifications" />}>
                    <ContenuNotifications {...notifications} />
                </PanneauLateral>
            )}
            <div className="navbar fixed flex flex-row justify-between items-center gap-2 px-2 py-3 z-999 top-3 left-3 right-3 w-auto rounded-3xl bg-base-200 shadow-lg">
                <div className="navbar-start gap-2">
                    {boutonPanneau('menu', { tip: 'Menu', label: 'Menu', icon: 'fa-solid fa-bars-staggered', text: 'Menu', textClass: 'hidden lg:inline xl:hidden' })}
                    {boutonPanneau('compte', { tip: 'Profil', label: User ? 'Mon compte' : 'Connexion ou inscription', icon: User ? 'fa-solid fa-user-check' : 'fa-solid fa-user-plus', text: User ? 'Compte' : 'Connexion' })}
                    {boutonPanneau('theme', { tip: 'Thème', label: 'Thème', icon: 'fa-solid fa-palette', text: 'Thème' })}
                    {User && (
                        <BoutonNotifications
                            nonLues={notifications.nonLues}
                            ouvert={panneau === 'notifications'}
                            ouvrir={ouvrirNotifications}
                            boutonRef={(element) => { boutonsRef.current.notifications = element; }}
                            infobulle="right"
                        />
                    )}
                </div>
                <div className="navbar-center hidden sm:flex items-center gap-1">
                    <a href='/' className="btn btn-ghost text-xl rounded-3xl">
                        <img
                            src="/images/logo/tetrago.svg"
                            alt="logo"
                            width={36}
                            height={36}
                        />
                        <span className="hidden sm:flex font-display text-2xl">Tetrago</span>
                    </a>
                    {/* Sections principales visibles sur grand écran ; le menu latéral les garde toutes */}
                    <nav aria-label="Sections" className="hidden xl:flex items-center gap-1">
                        {LAUNCH.map((lien) => (
                            <a key={lien.id} href={lien.href} className={barItemClass(active === lien.id)}>
                                <FontAwesomeIcon icon={lien.icon} />
                                {lien.text}
                            </a>
                        ))}
                        <a href={CARTE.href} className={barItemClass(false)}>
                            <FontAwesomeIcon icon={CARTE.icon} />
                            {CARTE.text}
                        </a>
                    </nav>
                </div>
                <div className="navbar-end gap-2">
                </div>
            </div>

        </>
    )
}