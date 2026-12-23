import { useCallback, useState, useEffect } from "react";
import { usePageTitle } from "@/utils/pageTitle";
import { useParams, useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { alerte } from "@/utils/alerte";

import Navbar from "@/components/layout/Navbar";
import Skeleton from "@/components/ui/Skeleton";
import TitleH1 from "@/components/ui/TitleH1";
import TitleH2 from "@/components/ui/TitleH2";
import EnTeteFiche from "@/components/ui/EnTeteFiche";
import Blason from "@/components/ui/Blason";
import Onglets, { PanneauOnglet } from "@/components/ui/Onglets";
import { useOngletsFiche } from "@/utils/useOngletsFiche";
import Stat from "@/components/ui/Stat";
import InfoLine from "@/components/ui/InfoLine";
import VilleReligions from "@/components/civilisations/VilleReligions";
import ResidentsSection from "@/components/civilisations/ResidentsSection";
import MapEmbed from "@/components/carte/MapEmbed";
import MarkdownTextEditor from "@/components/ui/MarkdownTextEditor";
import DynamicModal from '@/components/modals/DynamicModal';

import { checkMemberAuth } from "@/services/authorisation";
import { getSessionUser } from "@/services/session";
import { showModal } from '@/utils/showModal';
import { villeModal } from '@/config/modals/ville';
import { quartierModal } from '@/config/modals/quartier';
import { commerceModalVille } from '@/config/modals/commerce';
import { requireLogin } from '@/utils/requireLogin';
import { placerSiege } from '@/utils/siegeCommerce';
import {
    getCivilisationById,
    getCommerces,
    getDimensions,
    getQuartiersByVille,
    updateVilleChamps
} from "@/services/api"
import { alerteErreur } from "@/utils/alerteErreur";
import { openMapEditor } from "@/services/mapEditor";
import { metalSur } from "@/utils/couleurFiche";
import { useCouleurCivilisation } from "@/utils/useCouleurCivilisation";
import EtatVide from '@/components/ui/EtatVide';
import DestructiblesSection from '@/components/civilisations/DestructiblesSection';
import ZonesCommercialesSection from '@/components/civilisations/ZonesCommercialesSection';
import BatimentsSection from '@/components/scoreRp/BatimentsSection';
import InventaireSection from '@/components/scoreRp/InventaireSection';
import { useOuvrages } from '@/components/scoreRp/useOuvrages';
import PostesGouvernement from '@/components/elections/PostesGouvernement';
import PersonnalitesSection from '@/components/civilisations/PersonnalitesSection';
import HistoriqueSection from '@/components/ui/HistoriqueSection';
import { dateRp } from '@/config/chroniques';

// Dates de fondation RP (« 0002-09-01 ») : « 1er septembre de l'an 2 », lues telles quelles (années RP)
const formatDate = (date) => date ? dateRp(String(date).slice(0, 10)) : null;
const formatPopulation = (value) => Number(value) > 0 ? Number(value).toLocaleString('fr-FR') : "—";
const villeIcon = (ville) => `fa-solid fa-${ville?.is_capital ? 'archway' : 'city'}`;

// Onglets de la fiche, comme celle d'une civilisation : la présentation d'abord, puis les bâtiments (score,
// connexions), l'inventaire (montré aux membres seulement), les quartiers (et ce qu'une guerre peut y détruire), les commerces, la politique (gouvernement et
// religions), les personnages et l'historique. La colonne de droite (chiffres clés, carte, autres villes) reste
// visible sur tous les onglets.
const PREFIXE_ONGLETS = "ville";
const ONGLETS = [
    { id: "presentation", text: "Présentation", icon: "fa-solid fa-scroll" },
    { id: "batiments", text: "Bâtiments", icon: "fa-solid fa-chess-rook" },
    { id: "inventaire", text: "Inventaire", icon: "fa-solid fa-boxes-stacked" },
    { id: "quartiers", text: "Quartiers", icon: "fa-solid fa-map-location-dot" },
    { id: "commerces", text: "Commerces", icon: "fa-solid fa-shop" },
    { id: "politique", text: "Politique", icon: "fa-solid fa-landmark" },
    { id: "personnages", text: "Personnages", icon: "fa-solid fa-masks-theater" },
    { id: "historique", text: "Historique", icon: "fa-solid fa-clock-rotate-left" },
];

// Capitale d'abord, puis ordre alphabétique
const sortVilles = (list) => [...list].sort((a, b) => Number(Boolean(b.is_capital)) - Number(Boolean(a.is_capital)) || a.title.localeCompare(b.title));

// Module d'un quartier : informations à gauche, carte centrée sur le quartier à droite (dessous sur mobile).
// La carte n'est pas dans un lien : on navigue par le titre ou le bouton.
function QuartierCard({ quartier, ville, dimension }) {
    const founded = formatDate(quartier.founded_date);
    const x = quartier.x ?? ville?.x ?? 0;
    const z = quartier.z ?? ville?.z ?? 0;
    const href = `/quartier/${quartier.id}`;

    return (
        <div className="flex flex-col lg:flex-row gap-4 w-full ligne-fiche">
            <div className="flex flex-col gap-2 flex-1 min-w-0">
                <a href={href} className="flex flex-row flex-wrap items-center gap-2 font-bold text-lg link link-hover">
                    <FontAwesomeIcon icon="fa-solid fa-map-location-dot" className="opacity-80" />
                    <span className="break-words">{quartier.title}</span>
                    {quartier.is_public === false ? <span className="badge badge-sm badge-warning">Privé</span> : null}
                </a>

                <div className="flex flex-col gap-1 text-sm">
                    <span className="flex flex-row items-center gap-2">
                        <FontAwesomeIcon icon="fa-solid fa-location-dot" className="opacity-70 w-4" />
                        <span className="tabular-nums">{dimension ? `${dimension.title} · ` : ""}X {x} · Z {z}</span>
                    </span>
                    {founded ? (
                        <span className="flex flex-row items-center gap-2">
                            <FontAwesomeIcon icon="fa-solid fa-calendar" className="opacity-70 w-4" />
                            <span>Fondé le {founded}</span>
                        </span>
                    ) : null}
                </div>

                {quartier.description ? <p className="break-words line-clamp-3">{quartier.description}</p> : null}

                <a href={href} className="btn btn-sm btn-ghost bg-base-100 self-start mt-auto">
                    Voir le quartier
                    <FontAwesomeIcon icon="fa-solid fa-chevron-right" />
                </a>
            </div>

            {dimension ? (
                <div className="w-full h-48 sm:h-56 lg:w-[360px] shrink-0">
                    <MapEmbed
                        dimension={dimension}
                        width="100%"
                        height="100%"
                        embed="civilisations"
                        x={x}
                        z={z}
                        zoom={1}
                        title={`Carte de ${quartier.title}`}
                    />
                </div>
            ) : null}
        </div>
    );
}

function MagasinLink({ magasin, commerce }) {
    return (
        <a href={`/commerce/${commerce.id}`} className="flex flex-row items-center gap-3 w-full ligne-fiche">
            <span className="flex items-center justify-center w-10 h-10 rounded-full bg-base-200 shrink-0">
                <FontAwesomeIcon icon={magasin.is_siege ? "fa-solid fa-building" : "fa-solid fa-store"} />
            </span>
            <span className="flex flex-col flex-1 min-w-0">
                <span className="flex flex-row flex-wrap items-center gap-2 font-bold">
                    <span className="break-words">{magasin.title}</span>
                    {magasin.is_siege ? <span className="badge badge-sm badge-primary">Siège</span> : null}
                </span>
                <span className="text-sm opacity-70 truncate">{commerce.title}</span>
            </span>
            <FontAwesomeIcon icon="fa-solid fa-chevron-right" className="opacity-50" />
        </a>
    );
}

export default function VilleDetailPage() {
    const { civ_id, id } = useParams();
    const villeId = parseInt(id);
    const navigate = useNavigate();
    const user = getSessionUser();
    const [civilisation, setCivilisation] = useState(null);
    const [members, setMembers] = useState([]);
    const [villes, setVilles] = useState([]);
    const [ville, setVille] = useState(null);
    const [religions, setReligions] = useState([]);
    const [quartiers, setQuartiers] = useState([]);
    const [magasins, setMagasins] = useState([]);
    const [dimensions, setDimensions] = useState([]);
    const [loading, setLoading] = useState(true);
    // Rechargée après une modification des bâtiments : population (UC) et religions (UR) en découlent
    const [rechargement, setRechargement] = useState(0);
    // Couleur des frontières de la civilisation sur la carte : l'en-tête de la fiche prend la même
    const couleur = useCouleurCivilisation(civ_id, civilisation ? civilisation.color ?? null : undefined);

    const [onglet, ouvrirOnglet] = useOngletsFiche(ONGLETS, PREFIXE_ONGLETS, villeId);

    const recharger = useCallback(() => setRechargement((n) => n + 1), []);
    const ouvrages = useOuvrages(ville, recharger);
    // Item dont l'inventaire a demandé les bâtiments : les autres pâlissent
    const [misEnAvant, setMisEnAvant] = useState(null);
    const changerOnglet = (id) => {
        setMisEnAvant(null);
        ouvrirOnglet(id);
    };
    const ongletsVisibles = ONGLETS.filter(({ id }) => id !== "inventaire" || ouvrages.donnees?.details || onglet === "inventaire");

    // La ville et ses religions viennent de la fiche de sa civilisation
    usePageTitle(ville?.title);

    useEffect(() => {
        getCivilisationById(civ_id)
            .then((data) => {
                const found = (data.villes ?? []).find((item) => item.id === villeId) ?? null;
                setCivilisation(data.civilisation ?? null);
                setMembers(data.members ?? []);
                setVilles(data.villes ?? []);
                setVille(found);
                setReligions(found?.religions ?? []);
            })
            .catch((error) => {
                console.error('Error fetching ville:', error);
                setVille(null);
            })
            .finally(() => setLoading(false));
    }, [civ_id, villeId, rechargement]);

    // Données complémentaires : leur échec n'empêche pas l'affichage de la page
    useEffect(() => {
        getDimensions()
            .then((list) => setDimensions(Array.isArray(list) ? list : []))
            .catch((error) => console.error('Error fetching dimensions:', error));
        getQuartiersByVille(villeId)
            .then((list) => setQuartiers(Array.isArray(list) ? list : []))
            .catch((error) => console.error('Error fetching quartiers:', error));
        getCommerces()
            .then((list) => setMagasins((Array.isArray(list) ? list : []).flatMap(({ commerce, magasins: items }) => (items || [])
                .filter((magasin) => magasin.ville_id === villeId)
                .map((magasin) => ({ magasin, commerce })))))
            .catch((error) => console.error('Error fetching commerces:', error));
    }, [villeId]);

    const auth = checkMemberAuth(members);
    const isMember = Boolean(user && members.some((member) => member.user_id === user.id));
    const canSeePrivate = auth || isMember;
    const hidden = ville && ville.is_public === false && !canSeePrivate;
    const dimension = dimensions.find((item) => item.id === ville?.dimension_id);

    const updateVille = (data) => {
        // PUT /villes/update renvoie la ville elle-même (GET /villes/id l'enveloppe dans { ville })
        const updated = data?.ville ?? (data?.id ? data : null);
        if (!updated) return;
        setVille((prev) => ({ ...prev, ...updated }));
        setVilles((prev) => prev.map((item) => item.id === updated.id ? { ...item, ...updated } : item));
    };

    // Description (Markdown) modifiée sur place par les dirigeants ; promesse rejetée : l'éditeur reste ouvert avec le brouillon
    const enregistrerDescription = async (texte) => {
        try {
            updateVille(await updateVilleChamps(ville, { description: texte }));
        } catch (error) {
            alerteErreur("Description non enregistrée", error);
            throw error;
        }
    };

    const addQuartier = (data) => {
        const created = data?.quartier ?? (data?.id ? data : null);
        if (created) setQuartiers((prev) => [...prev, created]);
    };

    const openFrontieresEditor = () => {
        if (!dimension) {
            alerte({ icon: "error", title: "Carte indisponible", text: "La dimension de cette ville est inconnue." });
            return;
        }
        openMapEditor({ dimension, type: "ville", id: ville.id, x: ville.x, z: ville.z });
    };

    const FctModify = [
        { id: 1, title: "Frontières", icon: "fas fa-draw-polygon", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: auth, function: openFrontieresEditor },
        { id: 2, title: "Modifier", icon: "fas fa-pen", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: auth, function: () => showModal(villeModal, "edit") }
    ];

    const FctQuartiers = [
        { id: 1, title: "Ajouter", icon: "fas fa-plus", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: auth, tooltip: { text: "Ajouter un quartier", position: "left" }, function: () => showModal(quartierModal, "add") }
    ];

    const btnReturn = { text: 'Retour à la civilisation', icon: "fas fa-arrow-left", class: "btn-ghost bg-base-200 hover:bg-base-300", link: `/civilisation/${civ_id}` };

    const founded = formatDate(ville?.founded_date);
    const visibleQuartiers = quartiers.filter((quartier) => quartier.is_public !== false || canSeePrivate);
    // Créer un commerce est ouvert à tout joueur connecté, comme sur la page des commerces ; son siège est placé ici
    const FctCommerces = [
        { id: 1, title: "Créer un commerce", icon: "fas fa-plus", class: "bg-base-200 hover:bg-base-300 whitespace-nowrap", connected: false, function: () => requireLogin(() => showModal(commerceModalVille(ville), "add"), "créer un commerce") },
    ];
    const commerceCree = async ({ commerce }) => {
        const magasin = await placerSiege(commerce, ville);
        if (magasin) setMagasins((liste) => [...liste, { magasin, commerce }]);
    };

    const visibleMagasins = magasins
        .filter(({ magasin, commerce }) => magasin.is_public !== false && commerce.is_public !== false)
        .sort((a, b) => Number(Boolean(b.magasin.is_siege)) - Number(Boolean(a.magasin.is_siege)) || a.magasin.title.localeCompare(b.magasin.title));
    const autresVilles = sortVilles(villes.filter((item) => item.id !== villeId && (item.is_public !== false || canSeePrivate)));

    const BodyHTML = ville ? (
        <>
            <EnTeteFiche
                couleur={couleur}
                embleme={<Blason champ={metalSur(couleur)} meuble={couleur} icon={villeIcon(ville)} iconFallback="fa-solid fa-city" titre={`Armes de ${ville.title}`} />}
                surtitre={["Ville", ville.is_public === false ? "privée" : null].filter(Boolean).join(" · ")}
                titre={ville.title}
                infos={
                    <>
                        {ville.is_capital ? <span className="badge badge-primary">Capitale</span> : null}
                        <InfoLine icon="fa-solid fa-flag">
                            {civilisation ? <a href={`/civilisation/${civilisation.id}`} className="link link-hover">{civilisation.title}</a> : "Civilisation inconnue"}
                        </InfoLine>
                        <InfoLine icon="fa-solid fa-location-dot">
                            <span className="tabular-nums">{dimension ? `${dimension.title} · ` : ""}X {ville.x ?? 0} · Z {ville.z ?? 0}</span>
                        </InfoLine>
                        <InfoLine icon="fa-solid fa-calendar">
                            {founded ? `Fondée le ${founded}` : "Date de fondation inconnue"}
                        </InfoLine>
                    </>
                }
                fonctions={FctModify}
                ariane={[{ label: "Civilisations", href: "/civilisations" }, { label: civilisation?.title || "Civilisation", href: `/civilisation/${civ_id}` }, { label: ville.title }]}
            />

            {/* Corps en deux colonnes (charte « Chancellerie ») : les onglets à gauche, les chiffres clés, la carte et les
                autres villes à droite. Sur téléphone, la colonne de droite passe au-dessus des onglets. */}
            <div className="fiche grid grid-cols-1 lg:grid-cols-3 gap-x-10 w-full items-start">
                <div className="lg:col-span-2 flex flex-col gap-2 min-w-0 mt-4">
                    <Onglets onglets={ongletsVisibles} actif={onglet} onChange={changerOnglet} label={`Fiche de ${ville.title}`} prefixe={PREFIXE_ONGLETS} variante="lignes" />

                <PanneauOnglet prefixe={PREFIXE_ONGLETS} id="presentation" actif={onglet} className="flex flex-col gap-2">
                    {/* Comme sur la fiche d'une civilisation : l'introduction (celle de la carte, saisie dans la fenêtre
                        « Modifier »), puis la description en Markdown, modifiée sur place */}
                    <TitleH2 text="Introduction" icon="fas fa-pen-nib" />
                    <MarkdownTextEditor value={ville.introduction || 'Aucune introduction'} />

                    <TitleH2 text="Description" icon="fas fa-book" />
                    <MarkdownTextEditor
                        value={ville.description || ''}
                        onChange={enregistrerDescription}
                        authorisation={auth}
                        placeholder={auth ? "Écrire la description : histoire, quartiers, coutumes, monuments…" : "Aucune description"}
                        defaultMode="cote"
                    />
                </PanneauOnglet>

                <PanneauOnglet prefixe={PREFIXE_ONGLETS} id="batiments" actif={onglet} className="flex flex-col gap-2">
                    {/* Ancien nom de l'onglet : les liens vers #economie mènent toujours ici */}
                    <span id="economie" aria-hidden="true"></span>
                    <BatimentsSection ville={ville} ouvrages={ouvrages} misEnAvant={misEnAvant} onToutMontrer={() => setMisEnAvant(null)} />
                </PanneauOnglet>

                <PanneauOnglet prefixe={PREFIXE_ONGLETS} id="inventaire" actif={onglet} className="flex flex-col gap-2">
                    <InventaireSection ouvrages={ouvrages} onVoir={(item) => { setMisEnAvant(item); ouvrirOnglet("batiments"); }} />
                </PanneauOnglet>

                <PanneauOnglet prefixe={PREFIXE_ONGLETS} id="quartiers" actif={onglet} className="flex flex-col gap-2">
                    <TitleH2 text="Quartiers" icon="fas fa-map-location-dot" fonctions={FctQuartiers} aide="quartier" />
                    {visibleQuartiers.length === 0 ? (
                        <EtatVide
                            icon="fa-solid fa-map-location-dot"
                            texte="Cette ville n'a pas encore de quartier."
                            aide={auth ? "Découpez la ville en quartiers pour y loger personnages, religions et magasins." : "Seuls les dirigeants de la civilisation peuvent ajouter un quartier."}
                            action={auth ? { label: "Ajouter un quartier", icon: "fa-solid fa-plus", onClick: () => showModal(quartierModal, "add") } : null}
                        />
                    ) : (
                        <div className="flex flex-col w-full">
                            {visibleQuartiers.map((quartier) => <QuartierCard key={quartier.id} quartier={quartier} ville={ville} dimension={dimension} />)}
                        </div>
                    )}

                    <DestructiblesSection ville={ville} dimension={dimension} auth={auth} />
                </PanneauOnglet>

                <PanneauOnglet prefixe={PREFIXE_ONGLETS} id="commerces" actif={onglet} className="flex flex-col gap-2">
                    <TitleH2 text="Commerces" icon="fas fa-shop" aide="commerce" fonctions={FctCommerces} />
                    {visibleMagasins.length === 0 ? (
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full">
                            <i className="flex-1">Aucun commerce n'est encore implanté dans cette ville.</i>
                            <a href="/commerces" className="btn btn-sm btn-ghost bg-base-200 self-start sm:self-auto">
                                <FontAwesomeIcon icon="fa-solid fa-shop" />
                                Découvrir les commerces
                            </a>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 w-full">
                            {visibleMagasins.map(({ magasin, commerce }) => <MagasinLink key={magasin.id} magasin={magasin} commerce={commerce} />)}
                        </div>
                    )}

                    {getSessionUser() ? <DynamicModal config={commerceModalVille(ville)} mode="add" onSubmit={commerceCree} /> : null}

                    <ZonesCommercialesSection ville={ville} dimension={dimension} auth={auth} magasins={visibleMagasins} />
                </PanneauOnglet>

                <PanneauOnglet prefixe={PREFIXE_ONGLETS} id="politique" actif={onglet} className="flex flex-col gap-2">
                    {/* Dirigeants de la ville : le représentant vote en son nom aux élections des religions */}
                    <TitleH2 text="Gouvernement de la ville" icon="fas fa-landmark" />
                    <div className="w-full">
                        <PostesGouvernement entityType="ville" entityId={ville.id} civilisationId={ville.civilisation_id} auth={auth} />
                    </div>

                    {/* Calculées à partir des bâtiments religieux (UR) : rien à saisir à la main */}
                    <TitleH2 text="Religions" icon="fas fa-hands-praying" aide="religion" />
                    <VilleReligions religions={religions} ville={ville} />
                    <p className="text-sm opacity-70 w-full">
                        Part de chaque religion dans les unités religieuses (UR) des bâtiments de la ville.{" "}
                        <a href="#batiments" className="link">Déclarer une chapelle, un temple ou un monastère</a>
                    </p>
                </PanneauOnglet>

                <PanneauOnglet prefixe={PREFIXE_ONGLETS} id="personnages" actif={onglet} className="flex flex-col gap-2">
                    <PersonnalitesSection type="ville" id={ville.id} />

                    <ResidentsSection type="ville" id={ville.id} />
                </PanneauOnglet>

                <PanneauOnglet prefixe={PREFIXE_ONGLETS} id="historique" actif={onglet} className="flex flex-col gap-2">
                    <HistoriqueSection type="ville" id={ville.id} cle={ville} deplie />
                </PanneauOnglet>
                </div>
                <aside aria-label="En bref" className="flex flex-col gap-2 min-w-0 order-first lg:order-none lg:sticky lg:top-28">
                    <div className="flex flex-col gap-2 mt-4 lg:mt-7">
                        <div className="grid grid-cols-2 gap-2 bg-base-200 rounded-3xl p-2">
                            <a href="#batiments" className="rounded-2xl hover:ring-2 hover:ring-primary" title="Unités civiles (UC) des bâtiments de la ville">
                                <Stat icon="fa-solid fa-people-group" label="Habitants" value={formatPopulation(ville.population)} />
                            </a>
                            <a href="#politique" className="rounded-2xl hover:ring-2 hover:ring-primary" title="Religions de la ville">
                                <Stat icon="fa-solid fa-hands-praying" label={religions.length > 1 ? "Religions" : "Religion"} value={religions.length} />
                            </a>
                            <a href="#quartiers" className="rounded-2xl hover:ring-2 hover:ring-primary" title="Quartiers de la ville">
                                <Stat icon="fa-solid fa-map-location-dot" label={visibleQuartiers.length > 1 ? "Quartiers" : "Quartier"} value={visibleQuartiers.length} />
                            </a>
                            <a href="#commerces" className="rounded-2xl hover:ring-2 hover:ring-primary" title="Commerces de la ville">
                                <Stat icon="fa-solid fa-store" label={visibleMagasins.length > 1 ? "Magasins" : "Magasin"} value={visibleMagasins.length} />
                            </a>
                        </div>

                        {dimension ? (
                            <div className="w-full h-64 sm:h-72 rounded-3xl overflow-hidden">
                                <MapEmbed
                                    dimension={dimension}
                                    width="100%"
                                    height="100%"
                                    embed="civilisations"
                                    x={ville.x}
                                    z={ville.z}
                                    zoom={0}
                                    title={`Carte de ${ville.title}`}
                                />
                            </div>
                        ) : null}
                    </div>

                    {autresVilles.length > 0 ? (
                        <div className="flex flex-col gap-2 min-w-0">
                            <TitleH2 text="Autres villes de la civilisation" icon="fas fa-city" />
                            <div className="flex flex-row flex-wrap gap-2 w-full">
                                {autresVilles.map((item) => (
                                    <a key={item.id} href={`/civilisation/${civ_id}/ville/${item.id}`} className="flex flex-row items-center gap-2 bg-base-200 hover:bg-base-300 transition-colors rounded-full px-3 py-1.5">
                                        <FontAwesomeIcon icon={villeIcon(item)} className="opacity-70" />
                                        <span>{item.title}</span>
                                        {item.is_capital ? <span className="badge badge-sm badge-ghost">Capitale</span> : null}
                                    </a>
                                ))}
                            </div>
                        </div>
                    ) : null}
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
                    ) : !ville || hidden ? (
                        <>
                            <TitleH1 text="Ville introuvable" icon="fas fa-city" btn={btnReturn} />
                            <p>Cette ville n'existe pas ou n'est plus disponible.</p>
                        </>
                    ) : BodyHTML}

                    {ville && !hidden ? ouvrages.fenetres : null}

                    {auth && ville ? (
                        <>
                            <DynamicModal config={villeModal} mode="edit" onSubmit={updateVille} onDelete={() => navigate(`/civilisation/${civ_id}`)} />
                            <DynamicModal config={quartierModal} mode="add" onSubmit={addQuartier} />
                        </>
                    ) : null}
                </div>
            </main>
        </>
    );
}
