import { useState, useEffect } from "react";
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
import PersonnalitesSection from "@/components/civilisations/PersonnalitesSection";
import HistoriqueSection from "@/components/ui/HistoriqueSection";
import MapEmbed from "@/components/carte/MapEmbed";
import MarkdownTextEditor from "@/components/ui/MarkdownTextEditor";
import DynamicModal from '@/components/modals/DynamicModal';
import VilleReligionAddModal from '@/components/civilisations/VilleReligionAddModal';

import { checkMemberAuth } from "@/services/authorisation";
import { getSessionUser } from "@/services/session";
import { showModal, showModalID } from '@/utils/showModal';
import { quartierModal } from '@/config/modals/quartier';
import {
    getCivilisationById,
    getDimensions,
    getQuartierById,
    getQuartiersByVille
} from "@/services/api"
import { openMapEditor } from "@/services/mapEditor";
import { dateRp } from "@/config/chroniques";
import { metalSur } from "@/utils/couleurFiche";
import { useCouleurCivilisation } from "@/utils/useCouleurCivilisation";

const RELIGION_ADD_MODAL_ID = "quartier-religion-add-modal";

// Onglets de la fiche, comme celles de la ville et de la civilisation ; la colonne de droite (chiffres clés, carte,
// autres quartiers) reste visible sur tous les onglets
const PREFIXE_ONGLETS = "quartier";
const ONGLETS = [
    { id: "presentation", text: "Présentation", icon: "fa-solid fa-scroll" },
    { id: "religions", text: "Religions", icon: "fa-solid fa-hands-praying" },
    { id: "personnages", text: "Personnages", icon: "fa-solid fa-masks-theater" },
    { id: "historique", text: "Historique", icon: "fa-solid fa-clock-rotate-left" },
];

// Date de fondation RP (« 0042-03-15 ») : « 15 mars de l'an 42 », comme sur la fiche de la ville
const formatDate = (date) => date ? dateRp(String(date).slice(0, 10)) : null;

export default function QuartierDetailPage() {
    const { id } = useParams();
    const quartierId = parseInt(id);
    const navigate = useNavigate();
    const user = getSessionUser();
    const [quartier, setQuartier] = useState(null);
    const [ville, setVille] = useState(null);
    const [civilisation, setCivilisation] = useState(null);
    const [members, setMembers] = useState([]);
    const [religions, setReligions] = useState([]);
    const [voisins, setVoisins] = useState([]);
    const [dimensions, setDimensions] = useState([]);
    const [loading, setLoading] = useState(true);
    // Couleur de la civilisation, comme l'en-tête de la fiche de sa ville
    const couleur = useCouleurCivilisation(ville?.civilisation_id ?? null, civilisation ? civilisation.color ?? null : undefined);

    const [onglet, ouvrirOnglet] = useOngletsFiche(ONGLETS, PREFIXE_ONGLETS, quartierId);

    // Quartier, ville et religions ; puis la civilisation (droits) et les autres quartiers de la ville
    usePageTitle(quartier?.title);

    useEffect(() => {
        let cancelled = false;

        getQuartierById(quartierId)
            .then(async (data) => {
                if (cancelled) return;
                setQuartier(data.quartier ?? null);
                setVille(data.ville ?? null);
                setReligions(data.religions ?? []);

                const [civ, list] = await Promise.all([
                    data.ville?.civilisation_id ? getCivilisationById(data.ville.civilisation_id).catch(() => null) : null,
                    data.quartier?.ville_id ? getQuartiersByVille(data.quartier.ville_id).catch(() => []) : [],
                ]);
                if (cancelled) return;
                setCivilisation(civ?.civilisation ?? null);
                setMembers(civ?.members ?? []);
                setVoisins(Array.isArray(list) ? list : []);
            })
            .catch((error) => {
                console.error('Error fetching quartier:', error);
                if (!cancelled) setQuartier(null);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [quartierId]);

    useEffect(() => {
        getDimensions()
            .then((list) => setDimensions(Array.isArray(list) ? list : []))
            .catch((error) => console.error('Error fetching dimensions:', error));
    }, []);

    // Mêmes droits que sur la ville : Fondateur / Admin de la civilisation, ou administrateur du site
    const auth = checkMemberAuth(members);
    const isMember = Boolean(user && members.some((member) => member.user_id === user.id));
    const canSeePrivate = auth || isMember;
    const hidden = quartier && (quartier.is_public === false || ville?.is_public === false) && !canSeePrivate;
    const dimension = dimensions.find((item) => item.id === ville?.dimension_id);

    const villeUrl = ville ? `/civilisation/${ville.civilisation_id}/ville/${ville.id}` : "/civilisations";

    const updateQuartier = (data) => {
        const updated = data?.quartier ?? (data?.id ? data : null);
        if (!updated) return;
        setQuartier((prev) => ({ ...prev, ...updated }));
        setVoisins((prev) => prev.map((item) => item.id === updated.id ? { ...item, ...updated } : item));
    };

    const addReligion = (data) => {
        if (data?.religion) setReligions((prev) => [...prev, data.religion]);
    };

    const updateReligion = (data) => {
        if (data?.religion) setReligions((prev) => prev.map((religion) => religion.id === data.religion.id ? data.religion : religion));
    };

    const deleteReligion = (religion) => {
        setReligions((prev) => prev.filter((item) => item.id !== religion.id));
    };

    const openFrontieresEditor = () => {
        if (!dimension) {
            alerte({ icon: "error", title: "Carte indisponible", text: "La dimension de la ville de ce quartier est inconnue." });
            return;
        }
        openMapEditor({ dimension, type: "quartier", id: quartier.id, x: quartier.x ?? ville.x, z: quartier.z ?? ville.z });
    };

    const FctModify = [
        { id: 1, title: "Frontières", icon: "fas fa-draw-polygon", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: auth, function: openFrontieresEditor },
        { id: 2, title: "Modifier", icon: "fas fa-pen", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: auth, function: () => showModal(quartierModal, "edit") }
    ];

    const FctReligions = [
        { id: 1, title: "Ajouter", icon: "fas fa-plus", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: auth, function: () => showModalID(RELIGION_ADD_MODAL_ID) }
    ];

    const btnReturn = { text: 'Retour à la ville', icon: "fas fa-arrow-left", class: "btn-ghost bg-base-200 hover:bg-base-300", link: villeUrl };

    const founded = formatDate(quartier?.founded_date);
    const autresQuartiers = voisins
        .filter((item) => item.id !== quartierId && (item.is_public !== false || canSeePrivate))
        .sort((a, b) => a.title.localeCompare(b.title));

    const BodyHTML = quartier ? (
        <>
            <EnTeteFiche
                couleur={couleur}
                embleme={<Blason champ={metalSur(couleur)} meuble={couleur} icon="fa-solid fa-map-location-dot" iconFallback="fa-solid fa-map-location-dot" titre={`Armes de ${quartier.title}`} />}
                surtitre={["Quartier", quartier.is_public === false ? "privé" : null].filter(Boolean).join(" · ")}
                titre={quartier.title}
                infos={
                    <>
                        <InfoLine icon={`fa-solid fa-${ville?.is_capital ? 'archway' : 'city'}`}>
                            {ville ? <a href={villeUrl} className="link link-hover">{ville.title}</a> : "Ville inconnue"}
                        </InfoLine>
                        <InfoLine icon="fa-solid fa-flag">
                            {civilisation ? <a href={`/civilisation/${civilisation.id}`} className="link link-hover">{civilisation.title}</a> : "Civilisation inconnue"}
                        </InfoLine>
                        <InfoLine icon="fa-solid fa-location-dot">
                            <span className="tabular-nums">{dimension ? `${dimension.title} · ` : ""}X {quartier.x ?? 0} · Z {quartier.z ?? 0}</span>
                        </InfoLine>
                        <InfoLine icon="fa-solid fa-calendar">
                            {founded ? `Fondé le ${founded}` : "Date de fondation inconnue"}
                        </InfoLine>
                    </>
                }
                fonctions={FctModify}
                ariane={[{ label: "Civilisations", href: "/civilisations" }, civilisation && { label: civilisation.title, href: `/civilisation/${civilisation.id}` }, ville && { label: ville.title, href: villeUrl }, { label: quartier.title }].filter(Boolean)}
            />

            {/* Corps en deux colonnes, comme la fiche d'une ville : les onglets à gauche, les chiffres clés, la carte et les
                autres quartiers à droite. Sur téléphone, la colonne de droite passe au-dessus des onglets. */}
            <div className="fiche grid grid-cols-1 lg:grid-cols-3 gap-x-10 w-full items-start">
                <div className="lg:col-span-2 flex flex-col gap-2 min-w-0 mt-4">
                    <Onglets onglets={ONGLETS} actif={onglet} onChange={ouvrirOnglet} label={`Fiche de ${quartier.title}`} prefixe={PREFIXE_ONGLETS} variante="lignes" />

                <PanneauOnglet prefixe={PREFIXE_ONGLETS} id="presentation" actif={onglet} className="flex flex-col gap-2">
                    <TitleH2 text="Description" icon="fas fa-pen-nib" />
                    <MarkdownTextEditor value={quartier.description || 'Aucune description'} />
                </PanneauOnglet>

                <PanneauOnglet prefixe={PREFIXE_ONGLETS} id="religions" actif={onglet} className="flex flex-col gap-2">
                    <TitleH2 text="Religions" icon="fas fa-hands-praying" fonctions={FctReligions} aide="religion" />
                    <VilleReligions
                        religions={religions}
                        ville={quartier}
                        scope="quartier"
                        auth={auth}
                        onModify={updateReligion}
                        onDelete={deleteReligion}
                    />
                </PanneauOnglet>

                <PanneauOnglet prefixe={PREFIXE_ONGLETS} id="personnages" actif={onglet} className="flex flex-col gap-2">
                    <PersonnalitesSection type="quartier" id={quartier.id} />

                    <ResidentsSection type="quartier" id={quartier.id} />
                </PanneauOnglet>

                <PanneauOnglet prefixe={PREFIXE_ONGLETS} id="historique" actif={onglet} className="flex flex-col gap-2">
                    <HistoriqueSection type="quartier" id={quartier.id} cle={quartier} deplie />
                </PanneauOnglet>
                </div>
                <aside aria-label="En bref" className="flex flex-col gap-2 min-w-0 order-first lg:order-none lg:sticky lg:top-28">
                    <div className="flex flex-col gap-2 mt-4 lg:mt-7">
                        <div className="grid grid-cols-2 gap-2 bg-base-200 rounded-3xl p-2">
                            <a href="#religions" className="rounded-2xl hover:ring-2 hover:ring-primary" title="Religions du quartier">
                                <Stat icon="fa-solid fa-hands-praying" label={religions.length > 1 ? "Religions" : "Religion"} value={religions.length} />
                            </a>
                            <Stat icon="fa-solid fa-map-location-dot" label={autresQuartiers.length > 1 ? "Autres quartiers" : "Autre quartier"} value={autresQuartiers.length} />
                        </div>

                        {dimension ? (
                            <div className="w-full h-64 sm:h-72 rounded-3xl overflow-hidden">
                                <MapEmbed
                                    dimension={dimension}
                                    width="100%"
                                    height="100%"
                                    embed="civilisations"
                                    x={quartier.x ?? ville?.x}
                                    z={quartier.z ?? ville?.z}
                                    zoom={1}
                                    title={`Carte de ${quartier.title}`}
                                />
                            </div>
                        ) : null}
                    </div>

                    {autresQuartiers.length > 0 ? (
                        <>
                            <TitleH2 text="Autres quartiers de la ville" icon="fas fa-map-location-dot" />
                            <div className="flex flex-row flex-wrap gap-2 w-full">
                                {autresQuartiers.map((item) => (
                                    <a key={item.id} href={`/quartier/${item.id}`} className="flex flex-row items-center gap-2 bg-base-200 hover:bg-base-300 transition-colors rounded-full px-3 py-1.5">
                                        <FontAwesomeIcon icon="fa-solid fa-map-location-dot" className="opacity-70" />
                                        <span>{item.title}</span>
                                    </a>
                                ))}
                            </div>
                        </>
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
                    ) : !quartier || hidden ? (
                        <>
                            <TitleH1 text="Quartier introuvable" icon="fas fa-map-location-dot" btn={btnReturn} />
                            <p>Ce quartier n'existe pas ou n'est plus disponible.</p>
                        </>
                    ) : BodyHTML}

                    {auth && quartier ? (
                        <>
                            <DynamicModal config={quartierModal} mode="edit" onSubmit={updateQuartier} onDelete={() => navigate(villeUrl)} />
                            <VilleReligionAddModal id={RELIGION_ADD_MODAL_ID} ville_id={quartierId} scope="quartier" ville_religion_list={religions} onSubmit={addReligion} />
                        </>
                    ) : null}
                </div>
            </main>
        </>
    );
}
