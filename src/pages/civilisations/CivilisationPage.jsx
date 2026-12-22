import { useState, useEffect, useCallback } from "react";
import { usePageTitle } from "@/utils/pageTitle";
import { useParams, useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { alerte } from "@/utils/alerte";

import Navbar from "@/components/layout/Navbar";
import Skeleton from "@/components/ui/Skeleton";
import TitleH1 from "@/components/ui/TitleH1";
import EnTeteFiche from "@/components/ui/EnTeteFiche";
import Blason from "@/components/ui/Blason";
import Onglets, { PanneauOnglet } from "@/components/ui/Onglets";
import PostesGouvernement from "@/components/elections/PostesGouvernement";
import ElectionsSection from "@/components/elections/ElectionsSection";
import TitleH2 from "@/components/ui/TitleH2";
import Stat from "@/components/ui/Stat";
import InfoLine from "@/components/ui/InfoLine";
import JoinHint from "@/components/membres/JoinHint";
import DemandesAdhesion from "@/components/membres/DemandesAdhesion";
import ConflictsSection from "@/components/conflits/ConflictsSection";
import MercenairesSection from "@/components/conflits/MercenairesSection";
import ResidentsSection from "@/components/civilisations/ResidentsSection";
import MemberButton from "@/components/membres/MemberButton";
import TransferFounderModal from '@/components/membres/TransferFounderModal';
import DynamicModal from '@/components/modals/DynamicModal';
import EtagereLivres from "@/components/bibliotheque/EtagereLivres";
import LivresLiesSection from "@/components/bibliotheque/LivresLiesSection";
import HistoriqueSection from "@/components/ui/HistoriqueSection";
import ScoreCivilisationSection from "@/components/scoreRp/ScoreCivilisationSection";
import CommerceSection from "@/components/scoreRp/CommerceSection";
import MonumentsSection from "@/components/scoreRp/MonumentsSection";
import MarkdownTextEditor from "@/components/ui/MarkdownTextEditor";
import DescriptionLongue from "@/components/ui/DescriptionLongue";
import Ville from "@/components/civilisations/Ville";

import { checkMemberAuth } from "@/services/authorisation";
import { showModal, showModalID } from '@/utils/showModal';
import { plural } from "@/utils/plural";
import { civilisationModal } from '@/config/modals/civilisation';
import { gouvernementModal } from '@/config/modals/gouvernement';
import { civilisationMemberModal } from '@/config/modals/civilisation-member';
import { livreModal } from '@/config/modals/livre';
import { villeModal } from '@/config/modals/ville';
import {
    getCivilisationById,
    getCivilisationDirigees,
    getDimensions,
    getLivresBycivilisationId,
    deleteMemberCivilisation,
    getScoreCivilisation,
    apiRequest,
} from "@/services/api"
import { openMapEditor } from "@/services/mapEditor";
import { getSessionUser } from "@/services/session";
import { isModerateur } from "@/utils/conflits";
import { alerteErreur } from "@/utils/alerteErreur";
import { metalSur } from "@/utils/couleurFiche";
import { useCouleurCivilisation, civilisationIcon, DEFAULT_CIVILISATION_ICON } from "@/utils/useCouleurCivilisation";
import EtatVide from '@/components/ui/EtatVide';

const ROLE_ORDER = { Fondateur: 0, Admin: 1 };
const TRANSFER_MODAL_ID = "civilisation-transfer-founder-modal";

// Onglets de la fiche : la présentation d'abord (introduction et description), le reste rangé par thème. La colonne de
// droite (chiffres clés, gouvernement, diplomatie) reste visible sur tous les onglets. L'adresse suit l'onglet
// (#economie…) ; un lien vers une section intérieure (#score-rp, #commerce, #elections…) ouvre son onglet.
const PREFIXE_ONGLETS = "civilisation";
const ONGLETS = [
    { id: "presentation", text: "Présentation", icon: "fa-solid fa-scroll" },
    { id: "villes", text: "Villes", icon: "fa-solid fa-city" },
    { id: "economie", text: "Économie", icon: "fa-solid fa-coins" },
    { id: "politique", text: "Politique", icon: "fa-solid fa-landmark" },
    { id: "personnages", text: "Personnages", icon: "fa-solid fa-masks-theater" },
    { id: "bibliotheque", text: "Bibliothèque", icon: "fa-solid fa-book" },
    { id: "historique", text: "Historique", icon: "fa-solid fa-clock-rotate-left" },
];
const ancreActuelle = () => decodeURIComponent(window.location.hash.slice(1));
// Onglet qui contient l'élément d'id `ancre` (les panneaux fermés restent montés)
const ongletDeElement = (ancre) => {
    const panneau = ancre ? document.getElementById(ancre)?.closest('[role="tabpanel"]') : null;
    const id = panneau?.id?.slice(PREFIXE_ONGLETS.length + 1);
    return ONGLETS.some((onglet) => onglet.id === id) ? id : null;
};

const formatDate = (date) => date ? new Date(date).toLocaleDateString('fr-FR', { year: 'numeric', month: 'long', day: 'numeric' }) : null;

// Capitale d'abord, puis ordre alphabétique
const sortVilles = (villes) => [...villes].sort((a, b) => Number(Boolean(b.is_capital)) - Number(Boolean(a.is_capital)) || a.title.localeCompare(b.title));

function VillesList({ villes, civilisationId, dimensions, auth = false }) {
    return (
        <div className="flex flex-col w-full">
            {sortVilles(villes).map((ville) => (
                <a key={ville.id} href={`/civilisation/${civilisationId}/ville/${ville.id}`}>
                    <Ville info={ville} dimensions={dimensions} auth={auth} />
                </a>
            ))}
        </div>
    );
}

export default function CivilisationPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const user = localStorage.getItem("user") ? JSON.parse(localStorage.getItem("user")) : null;
    const [civilisation, setCivilisation] = useState(null);
    const [members, setMembers] = useState([]);
    const [gouvernement, setGouvernement] = useState(null);
    const [villes, setVilles] = useState([]);
    const [livres, setLivres] = useState([]);
    const [dimensions, setDimensions] = useState(null);
    const [dirigeante, setDirigeante] = useState(null);
    const [dirigees, setDirigees] = useState([]);
    const [loading, setLoading] = useState(true);
    const [auth, setAuth] = useState(false);
    // Score RP de la civilisation : habitants (UC) et armée (UM retenues), villes privées comprises
    const [score, setScore] = useState(null);
    // Couleur de la civilisation (sinon de ses frontières sur la carte) : celle de l'en-tête de la fiche
    const couleur = useCouleurCivilisation(id, civilisation ? civilisation.color ?? null : undefined);
    const [onglet, setOnglet] = useState(() => (ONGLETS.some((o) => o.id === ancreActuelle()) ? ancreActuelle() : "presentation"));

    // replaceState : l'adresse suit l'onglet sans faire défiler la page ni allonger l'historique
    const ouvrirOnglet = useCallback((ongletId) => {
        setOnglet(ongletId);
        window.history.replaceState(null, "", `#${ongletId}`);
    }, []);

    // Ancre d'une section intérieure : ouvre son onglet puis y descend. Les sections se chargent chacune de leur côté :
    // on attend qu'elle existe (5 s au plus).
    useEffect(() => {
        let minuteur = null;
        const suivre = () => {
            const ancre = ancreActuelle();
            if (!ancre) return;
            if (ONGLETS.some((o) => o.id === ancre)) {
                setOnglet(ancre);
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
    }, [id]);

    usePageTitle(civilisation?.title);

    useEffect(() => {
        getScoreCivilisation(id).then(setScore).catch(() => setScore(null));
    }, [id]);

    useEffect(() => {
        getCivilisationById(id)
            .then((data) => {
                setCivilisation(data.civilisation ?? null);
                setMembers(data.members ?? []);
                setGouvernement(data.gouvernement ?? null);
                setVilles(data.villes ?? []);
                checkMemberAuth(data.members ?? [], setAuth);
            })
            .catch((error) => {
                console.error('Error fetching civilisation:', error);
                setCivilisation(null);
            })
            .finally(() => setLoading(false));
    }, [id]);

    // Données complémentaires : leur échec n'empêche pas l'affichage de la page
    useEffect(() => {
        getDimensions()
            .then(setDimensions)
            .catch((error) => console.error('Error fetching dimensions:', error));
        getLivresBycivilisationId(id)
            .then(setLivres)
            .catch((error) => console.error('Error fetching livres:', error));
    }, [id]);

    // Civilisation dirigeante (titre et lien)
    const dirigeanteId = civilisation && civilisation.is_civilisation_dirigeante === false && civilisation.dirigeante_civilisation_id !== parseInt(id)
        ? civilisation.dirigeante_civilisation_id
        : null;

    useEffect(() => {
        if (!dirigeanteId) return;
        let cancelled = false;

        getCivilisationById(dirigeanteId)
            .then((data) => {
                if (!cancelled) setDirigeante(data.civilisation ?? null);
            })
            .catch((error) => console.error('Error fetching civilisation dirigeante:', error));

        return () => {
            cancelled = true;
        };
    }, [dirigeanteId]);

    // Civilisations dirigées : l'endpoint ne renvoie que les civilisations,
    // leurs villes sont chargées via la fiche de chaque civilisation
    useEffect(() => {
        let cancelled = false;

        getCivilisationDirigees(id)
            .then((list) => Promise.all(
                (Array.isArray(list) ? list : [])
                    .filter((dirigee) => dirigee.id !== parseInt(id))
                    .map((dirigee) => getCivilisationById(dirigee.id)
                        .then((infos) => ({ civilisation: dirigee, villes: infos.villes || [] }))
                        .catch((error) => {
                            console.error(`Error fetching villes of civilisation ${dirigee.id}:`, error);
                            return { civilisation: dirigee, villes: [] };
                        }))
            ))
            .then((groupes) => {
                if (!cancelled) setDirigees(groupes.sort((a, b) => a.civilisation.title.localeCompare(b.civilisation.title)));
            })
            .catch((error) => console.error('Error fetching civilisations dirigées:', error));

        return () => {
            cancelled = true;
        };
    }, [id]);

    const updateCivilisation = (data) => {
        if (data.civilisation) setCivilisation(data.civilisation);
    };

    const updateGouvernement = (data) => {
        setGouvernement(data.gouvernement ?? null);
    };

    const updateMembers = (newMembers) => {
        setMembers(newMembers);
        checkMemberAuth(newMembers, setAuth);
    };

    const addMember = (data) => {
        if (data.member) updateMembers([...members, data.member]);
    };

    const handleMemberModify = (data) => {
        const updatedMember = data.member;
        if (!updatedMember) return;
        updateMembers(members.map((member) => member.user_id === updatedMember.user_id ? updatedMember : member));
    };

    const handleMemberDelete = async (member) => {
        const result = await alerte({
            icon: "warning",
            title: "Êtes-vous sûr ?",
            text: "Ce membre sera retiré de la civilisation.",
            showCancelButton: true,
            confirmButtonText: "Supprimer",
            cancelButtonText: "Annuler",
        });
        if (!result.isConfirmed) return;

        try {
            await deleteMemberCivilisation(id, member.user_id);
            updateMembers(members.filter((m) => m.user_id !== member.user_id));
            alerte({ icon: "success", title: "Succès", text: "Membre retiré de la civilisation avec succès." });
        } catch (error) {
            console.error("Erreur lors de la suppression du membre:", error);
            alerteErreur("Retrait du membre impossible", error);
        }
    };

    const openMarqueursEditor = () => {
        // Carte centrée sur la capitale (ou la première ville) de la civilisation
        const ville = villes.find((v) => v.is_capital) || villes[0];
        const dimension = dimensions?.find((dim) => dim.id === ville?.dimension_id) || dimensions?.[0];
        if (!dimension) {
            alerte({ icon: "info", title: "Carte indisponible", text: "Aucune dimension n'est encore configurée : la carte ne peut pas s'ouvrir. Prévenez un administrateur." });
            return;
        }
        openMapEditor({ dimension, type: "civilisation", id: civilisation.id, x: ville?.x, z: ville?.z });
    };

    // Modérateurs RP et administrateurs : une civilisation inactive (et ses villes, ses quartiers) n'est plus publique
    const moderateur = isModerateur(getSessionUser());
    const changerInactivite = async () => {
        const inactive = !civilisation.is_inactive;
        const confirmation = await alerte({
            icon: inactive ? "warning" : "question",
            title: inactive ? `Rendre ${civilisation.title} inactive ?` : `Réactiver ${civilisation.title} ?`,
            text: inactive
                ? "Elle, ses villes et ses quartiers deviendront privés : ils disparaîtront des listes, de la recherche et de la carte. Ses membres la verront toujours et seront prévenus. Leur visibilité sera rétablie à la réactivation."
                : "Elle, ses villes et ses quartiers retrouveront la visibilité qu'ils avaient avant l'inactivité. Ses dirigeants seront prévenus.",
            showCancelButton: true,
            confirmButtonText: inactive ? "Rendre inactive" : "Réactiver",
            cancelButtonText: "Annuler",
        });
        if (!confirmation.isConfirmed) return;
        try {
            const result = await apiRequest("PUT", `/civilisations/${civilisation.id}/inactivite`, { inactive });
            // Villes et quartiers ont changé de visibilité : la fiche est relue en entier
            const data = await getCivilisationById(civilisation.id);
            setCivilisation(data.civilisation ?? result.civilisation);
            setVilles(data.villes ?? []);
            alerte({ icon: "success", title: inactive ? "Civilisation inactive" : "Civilisation réactivée", text: result.text });
        } catch (error) {
            alerteErreur(error);
        }
    };

    const FctModify = [
        { id: 1, title: "Marqueurs", icon: "fas fa-map-location-dot", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: auth, function: openMarqueursEditor },
        { id: 2, title: "Modifier", icon: "fas fa-pen", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: auth, function: () => showModal(civilisationModal, "edit") },
        civilisation?.is_inactive
            ? { id: 3, title: "Réactiver", icon: "fas fa-sun", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: moderateur, function: changerInactivite, tooltip: { text: "Modération : rendre sa visibilité à la civilisation", position: "bottom" } }
            : { id: 3, title: "Rendre inactive", icon: "fas fa-moon", class: "bg-base-200 hover:bg-base-300 text-warning", connected: true, authorisation: moderateur, function: changerInactivite, tooltip: { text: "Modération : retirer la civilisation de tout l'espace public", position: "bottom" } },
    ];

    const FctGouvernement = [
        { id: 1, title: "Modifier", icon: "fas fa-pen", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: auth, function: () => showModal(gouvernementModal, "edit") }
    ];

    const FctMembers = [
        { id: 1, title: "Ajouter", icon: "fas fa-plus", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: auth, function: () => showModal(civilisationMemberModal, "add") }
    ];

    const FctVilles = [
        { id: 1, title: "Nouveau", icon: "fas fa-plus", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: auth, function: () => showModal(villeModal, "add") }
    ];

    const FctLivres = [
        { id: 1, title: "Nouveau", icon: "fas fa-plus", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: auth, function: () => showModal(livreModal, "add") }
    ];

    const btnReturn = { text: 'Retour aux civilisations', icon: "fas fa-arrow-left", class: "btn-ghost bg-base-200 hover:bg-base-300", link: '/civilisations' };

    const dateFounded = formatDate(civilisation?.date_founded);
    const capitale = villes.find((ville) => ville.is_capital);
    const population = Math.floor(score?.total?.UC ?? villes.reduce((total, ville) => total + (Number(ville.population) || 0), 0));
    const armee = Math.floor(score?.total?.UM ?? 0);
    const sortedMembers = [...members].sort((a, b) => (ROLE_ORDER[a.role] ?? 2) - (ROLE_ORDER[b.role] ?? 2));

    const BodyHTML = civilisation ? (
        <>
            <EnTeteFiche
                couleur={couleur}
                embleme={<Blason champ={metalSur(couleur)} meuble={couleur} icon={civilisationIcon(civilisation)} iconFallback={DEFAULT_CIVILISATION_ICON} titre={`Blason de ${civilisation.title}`} />}
                surtitre={[civilisation.is_inactive ? "Civilisation inactive" : civilisation.is_public ? "Civilisation publique" : "Civilisation privée", dateFounded ? `fondée le ${dateFounded}` : null].filter(Boolean).join(" · ")}
                titre={civilisation.title}
                devise={gouvernement?.devise}
                infos={
                    <>
                        {capitale ? (
                            <InfoLine icon="fa-solid fa-archway">
                                Capitale : <a href={`/civilisation/${civilisation.id}/ville/${capitale.id}`} className="link link-hover">{capitale.title}</a>
                            </InfoLine>
                        ) : null}
                        {dirigeanteId && dirigeante ? (
                            <InfoLine icon="fa-solid fa-crown">
                                Dirigée par <a href={`/civilisation/${dirigeante.id}`} className="link link-hover">{dirigeante.title}</a>
                            </InfoLine>
                        ) : null}
                    </>
                }
                fonctions={FctModify}
                ariane={[{ label: "Civilisations", href: "/civilisations" }, { label: civilisation.title }]}
            />
            {civilisation.is_inactive ? (
                <div role="status" className="alert alert-warning rounded-3xl w-full">
                    <FontAwesomeIcon icon="fa-solid fa-moon" />
                    <span>
                        Civilisation inactive depuis le {formatDate(civilisation.inactive_at)} : ni elle, ni ses villes, ni ses quartiers
                        ne sont visibles du public. Seule la <a href="/aides#moderateurs" className="link font-semibold">modération RP</a> peut
                        la réactiver ; ils retrouveront alors leur visibilité.
                    </span>
                </div>
            ) : null}

            {/* Corps en deux colonnes : les onglets à gauche ; à droite, visibles sur tous les onglets, comment rejoindre la
                civilisation et ses chiffres clés, puis son gouvernement et sa diplomatie. Sur téléphone : chiffres clés, onglets,
                puis gouvernement et diplomatie. La seconde ligne de la grille prend la place restante : pas de trou entre
                les deux blocs de droite. */}
            <div className="fiche grid grid-cols-1 lg:grid-cols-3 lg:grid-rows-[auto_1fr] gap-x-10 w-full items-start">
                <div className="lg:col-span-2 lg:row-span-2 flex flex-col gap-2 min-w-0 mt-4">
                    <Onglets onglets={ONGLETS} actif={onglet} onChange={ouvrirOnglet} label={`Fiche de ${civilisation.title}`} prefixe={PREFIXE_ONGLETS} variante="bordure" />

                <PanneauOnglet prefixe={PREFIXE_ONGLETS} id="presentation" actif={onglet} className="flex flex-col gap-2">
                    <TitleH2 text="Introduction" icon="fas fa-pen-nib" />
                    <MarkdownTextEditor value={civilisation.description || 'Aucune description'} />

                    <TitleH2 text="Description" icon="fas fa-book" />
                    <DescriptionLongue type="civilisation" id={civilisation.id} auth={auth} />
                </PanneauOnglet>

                <PanneauOnglet prefixe={PREFIXE_ONGLETS} id="villes" actif={onglet} className="flex flex-col gap-2">
                <TitleH2 text="Villes" icon="fas fa-city" fonctions={FctVilles} aide="ville" />
                {villes.length === 0 ? (
                    <EtatVide
                        icon="fa-solid fa-city"
                        texte="Cette civilisation n'a encore aucune ville."
                        aide={auth ? "Fondez sa première ville pour la placer sur la carte." : "Seuls le fondateur et les administrateurs de la civilisation peuvent fonder une ville."}
                        action={auth ? { label: "Fonder une ville", icon: "fa-solid fa-plus", onClick: () => showModal(villeModal, "add") } : null}
                    />
                ) : (
                    <VillesList villes={villes} civilisationId={civilisation.id} dimensions={dimensions} auth={auth} />
                )}

                {dirigees.length > 0 ? (
                    <>
                        <TitleH2 text="Civilisations dirigées" icon="fas fa-flag-checkered" />
                        <div className="flex flex-col gap-4 w-full">
                            {dirigees.map(({ civilisation: dirigee, villes: villesDirigee }) => (
                                <div key={dirigee.id} className="flex flex-col gap-2 w-full">
                                    <a href={`/civilisation/${dirigee.id}`} className="flex flex-row flex-wrap items-center gap-2 px-2 font-bold hover:underline">
                                        <FontAwesomeIcon icon="fa-solid fa-flag" />
                                        <span>{dirigee.title}</span>
                                        <span className="font-normal text-sm opacity-70">· {plural(villesDirigee.length, "ville")}</span>
                                    </a>
                                    {villesDirigee.length === 0 ? (
                                        <i className="px-2 text-sm opacity-70">Aucune ville.</i>
                                    ) : (
                                        <VillesList villes={villesDirigee} civilisationId={dirigee.id} dimensions={dimensions} />
                                    )}
                                </div>
                            ))}
                        </div>
                    </>
                ) : null}
                </PanneauOnglet>

                <PanneauOnglet prefixe={PREFIXE_ONGLETS} id="economie" actif={onglet} className="flex flex-col gap-2">
                    <ScoreCivilisationSection civilisationId={civilisation.id} />
                    <CommerceSection civilisationId={civilisation.id} />
                    <MonumentsSection civilisationId={civilisation.id} />
                </PanneauOnglet>

                <PanneauOnglet prefixe={PREFIXE_ONGLETS} id="politique" actif={onglet} className="flex flex-col gap-2">
                    <ElectionsSection entityType="civilisation" entityId={civilisation.id} peutOrganiser={auth} villes={villes} derniersClos={2} />

                <TitleH2 text="Membres" icon="fas fa-users" fonctions={FctMembers} />
                <div className="flex flex-col w-full">
                    {sortedMembers.length > 0 ? (
                        sortedMembers.map((member) => (
                            <MemberButton
                                key={member.user_id}
                                member={member}
                                // Fondateur : transfert par lui-même ou un administrateur du site ; autres membres : Fondateur / Admin
                                auth={member.role === "Fondateur" ? (member.user_id === user?.id || Boolean(user?.is_admin)) : auth}
                                onDelete={handleMemberDelete}
                                onModifyMember={handleMemberModify}
                                onTransfer={() => showModalID(TRANSFER_MODAL_ID)}
                            />
                        ))
                    ) : (
                        <i>Aucun membre pour cette civilisation.</i>
                    )}
                </div>
                {auth ? (
                    // Accepter une demande ajoute un Membre : la liste des membres est relue
                    <DemandesAdhesion
                        civilisationId={civilisation.id}
                        onAccepte={() => getCivilisationById(id).then((data) => updateMembers(data.members ?? [])).catch(() => { })}
                    />
                ) : null}
                </PanneauOnglet>

                <PanneauOnglet prefixe={PREFIXE_ONGLETS} id="personnages" actif={onglet} className="flex flex-col gap-2">
                    {/* Seuls ses membres (et les administrateurs) installent un personnage dans la civilisation */}
                    <ResidentsSection type="civilisation" id={civilisation.id} creation={Boolean(user?.is_admin || members.some((member) => member.user_id === user?.id))} />

                    <MercenairesSection civilisationId={civilisation.id} />
                </PanneauOnglet>

                <PanneauOnglet prefixe={PREFIXE_ONGLETS} id="bibliotheque" actif={onglet} className="flex flex-col gap-2">
                <TitleH2 text="Livres" icon="fas fa-book" fonctions={FctLivres} aide="livre" />
                {livres.length === 0 ? (
                    <EtatVide
                        icon="fa-solid fa-book"
                        texte="Aucun livre n'a encore été écrit pour cette civilisation."
                        aide={auth ? "Racontez son histoire, ses lois ou ses légendes en chapitres." : null}
                        action={auth ? { label: "Écrire un livre", icon: "fa-solid fa-plus", onClick: () => showModal(livreModal, "add") } : null}
                    />
                ) : <EtagereLivres books={livres} text='livre(s)' />}

                    <LivresLiesSection type="civilisation" id={civilisation.id} support="journal" />
                </PanneauOnglet>

                <PanneauOnglet prefixe={PREFIXE_ONGLETS} id="historique" actif={onglet} className="flex flex-col gap-2">
                    <HistoriqueSection type="civilisation" id={civilisation.id} cle={civilisation} />
                </PanneauOnglet>
                </div>

                <aside className="flex flex-col gap-2 min-w-0 order-first lg:order-none lg:col-start-3 lg:row-start-1" aria-label="En bref">
                    {/* Comment la rejoindre : visible sur tous les onglets */}
                    <JoinHint members={members} entity="cette civilisation" civilisationId={civilisation.id} />
                    <div className="grid grid-cols-2 gap-2 bg-base-200 rounded-3xl p-2 mt-4">
                        <Stat icon="fa-solid fa-users" label={members.length > 1 ? "Membres" : "Membre"} value={members.length} />
                        <Stat icon="fa-solid fa-city" label={villes.length > 1 ? "Villes" : "Ville"} value={villes.length} />
                        <a href="#score-rp" className="rounded-2xl hover:ring-2 hover:ring-primary" title="Unités civiles (UC) des bâtiments de ses villes">
                            <Stat icon="fa-solid fa-people-group" label="Habitants" value={population.toLocaleString('fr-FR')} />
                        </a>
                        {/* Codex : l'armée est faite des unités militaires (UM) des bâtiments, au plus 75 % des UC. Infobulle sur
                            grand écran seulement : sur téléphone, la bulle débordait de l'écran */}
                        <a href="/codex#guerres-1" className="rounded-2xl hover:ring-2 hover:ring-primary lg:tooltip" data-tip="Une unité militaire (UM) de ses bâtiments = un soldat, au plus 75 % des UC des villes reliées">
                            <Stat icon="fa-solid fa-chess-knight" label="Armée autorisée" value={`${armee.toLocaleString('fr-FR')} soldat${armee > 1 ? 's' : ''}`} />
                        </a>
                        <Stat icon="fa-solid fa-book" label={livres.length > 1 ? "Livres" : "Livre"} value={livres.length} />
                    </div>
                </aside>

                <aside className="flex flex-col gap-2 min-w-0 lg:col-start-3 lg:row-start-2" aria-label="Gouvernement et diplomatie">

                    <TitleH2 text={gouvernement?.title || "Gouvernement"} icon="fas fa-landmark" fonctions={gouvernement ? FctGouvernement : []} />
                    {gouvernement ? (
                        <div className="flex flex-col gap-2 px-1">
                            <InfoLine icon="fa-solid fa-scale-balanced">Régime : {gouvernement.type || "—"}</InfoLine>
                            {gouvernement.devise ? <InfoLine icon="fa-solid fa-quote-left">Devise : « {gouvernement.devise} »</InfoLine> : null}
                            {gouvernement.hymne ? <InfoLine icon="fa-solid fa-music">Hymne : {gouvernement.hymne}</InfoLine> : null}
                            {gouvernement.description ? <p className="text-sm opacity-80 break-words">{gouvernement.description}</p> : null}
                            <PostesGouvernement entityType="civilisation" entityId={civilisation.id} civilisationId={civilisation.id} auth={auth} compact />
                        </div>
                    ) : (
                        <i className="px-1">Cette civilisation n'a pas de gouvernement.</i>
                    )}

                    <ConflictsSection entityType="civilisation" entityId={civilisation.id} />
                </aside>
            </div>
        </>
    ) : null;

    return (
        <>
            <Navbar active="civilisations" />
            <main className="container mx-auto p-4">
                <div className="flex flex-col items-center justify-center gap-2">
                    {loading ? (
                        <Skeleton />
                    ) : !civilisation ? (
                        <>
                            <TitleH1 text="Civilisation introuvable" icon="fas fa-flag" btn={btnReturn} />
                            <p>Cette civilisation n'existe pas ou n'est plus disponible.</p>
                        </>
                    ) : BodyHTML}

                    <DynamicModal config={civilisationModal} mode="edit" onSubmit={updateCivilisation} onDelete={() => navigate('/civilisations')} />
                    <DynamicModal config={civilisationMemberModal} mode="add" onSubmit={addMember} />
                    <TransferFounderModal id={TRANSFER_MODAL_ID} entity="civilisation" entityId={id} members={members} onTransfer={updateMembers} />
                    {/* Identifiant du gouvernement (pas celui de la civilisation de l'adresse : les deux peuvent différer) */}
                    {gouvernement ? <DynamicModal config={gouvernementModal} mode="edit" local={{ id: gouvernement.id }} onSubmit={updateGouvernement} onDelete={() => setGouvernement(null)} /> : null}

                    <DynamicModal config={livreModal} mode="add" onSubmit={(livre) => setLivres((prev) => [...prev, livre])} />
                    <DynamicModal config={villeModal} mode="add" onSubmit={(ville) => setVilles((prev) => [...prev, ville])} />
                </div>
            </main>
        </>
    );
}
