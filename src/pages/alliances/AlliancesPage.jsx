import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { alerte } from "@/utils/alerte";

import Navbar from "@/components/layout/Navbar";
import DynamicNavbar from "@/components/layout/DynamicNavbar";
import GrimoireHero from "@/components/layout/GrimoireHero";
import SkeletonCivilisation from "@/components/civilisations/SkeletonCivilisation";
import ListCard from "@/components/ui/ListCard";
import FormModal from "@/components/modals/FormModal";

import { showModalID } from "@/utils/showModal";
import { requireLogin } from "@/utils/requireLogin";
import { plural } from "@/utils/plural";
import { ALLIANCE_TYPES, allianceBody, allianceFormFields, managedEntities, toOptions } from "@/utils/conflits";
import { getSessionUser } from "@/services/session";
import { apiRequest, getAlliances, getCivilisations } from "@/services/api";
import EtatVide from '@/components/ui/EtatVide';
import BarreFiltres from "@/components/ui/BarreFiltres";
import { correspond, normalize, parDate, parNombre, parTitre, useFiltresMemorises } from "@/utils/filtres";

const CREATE_MODAL_ID = "alliance-create-modal";
const CREATE_INITIAL = { type: "Militaire", color: "#b3263a", icon: "fa-solid fa-shield-halved", is_public: "true" };

// ===== Filtres (BarreFiltres) =====
const FILTRES_DEFAUT = { recherche: "", type: "tous", civilisation: "toutes", tri: "titre-asc", visibilite: "toutes", mesAlliances: false };

const TYPES = { tous: "Tous les types", ...Object.fromEntries(Object.entries(ALLIANCE_TYPES).map(([value, { label }]) => [value, label])) };
const VISIBILITES = { toutes: "Publiques et privées", publiques: "Publiques seulement", privees: "Privées seulement" };

const TRIS = {
    "titre-asc": { label: "Nom : A → Z", compare: parTitre((item) => item.alliance.title, 1) },
    "titre-desc": { label: "Nom : Z → A", compare: parTitre((item) => item.alliance.title, -1) },
    "membres-desc": { label: "Plus de civilisations", compare: parNombre((item) => item.membres.length, -1) },
    "fondation-asc": { label: "Fondation RP : anciennes", compare: parDate((item) => item.alliance.date_founded, 1) },
    "fondation-desc": { label: "Fondation RP : récentes", compare: parDate((item) => item.alliance.date_founded, -1) },
};
const TRI_LIBELLES = Object.fromEntries(Object.entries(TRIS).map(([value, { label }]) => [value, label]));

// Civilisations membres encore existantes (une civilisation supprimée garde une trace « deleted »)
const civilisationsMembres = (membres) => membres.map((membre) => membre.civilisation).filter((civilisation) => civilisation && !civilisation.deleted);

// Sur des alliances déjà visibles : recherche (nom, description, civilisations membres), type, civilisation membre,
// visibilité choisie, « mes alliances » (une de mes civilisations en est membre) et tri
const filtrerAlliances = (visibles, filtres, civilisationFiltre, mesCivilisations) => {
    const query = normalize(filtres.recherche.trim());
    return visibles
        .filter(({ alliance, membres }) => correspond(query, [alliance.title, alliance.description, ...civilisationsMembres(membres).map((civilisation) => civilisation.title)]))
        .filter(({ alliance }) => filtres.type === "tous" || alliance.type === filtres.type)
        .filter(({ membres }) => civilisationFiltre === "toutes" || civilisationsMembres(membres).some((civilisation) => String(civilisation.id) === civilisationFiltre))
        .filter(({ alliance }) => filtres.visibilite === "toutes" || (filtres.visibilite === "privees") === (alliance.is_public === false))
        .filter(({ membres }) => !filtres.mesAlliances || civilisationsMembres(membres).some((civilisation) => mesCivilisations.has(civilisation.id)))
        .sort(TRIS[filtres.tri].compare);
};

export default function AlliancesPage() {
    const navigate = useNavigate();
    const user = getSessionUser();
    const [alliances, setAlliances] = useState([]);
    const [civilisations, setCivilisations] = useState([]);
    // Tant que les civilisations ne sont pas lues, on ne sait pas encore lesquelles l'utilisateur dirige
    const [civilisationsLues, setCivilisationsLues] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [filtres, changerFiltres] = useFiltresMemorises("alliances-filtres", FILTRES_DEFAUT, { type: TYPES, tri: TRIS, visibilite: VISIBILITES });

    useEffect(() => {
        getAlliances()
            .then((data) => setAlliances(Array.isArray(data) ? data : []))
            .catch((err) => {
                console.error("Error fetching alliances:", err);
                setError(true);
            })
            .finally(() => setLoading(false));
        getCivilisations()
            .then((data) => setCivilisations(Array.isArray(data) ? data : []))
            .finally(() => setCivilisationsLues(true))
            .catch((err) => console.error("Error fetching civilisations:", err));
    }, []);

    const managed = managedEntities(civilisations, "civilisation");
    const managedIds = new Set(managed.map((civilisation) => civilisation.id));

    // Une alliance privée n'est visible que par les dirigeants de ses civilisations membres et les administrateurs
    const visibles = alliances
        .filter(({ alliance, membres }) => alliance.is_public !== false || user?.is_admin || membres.some((membre) => managedIds.has(membre.civilisation.id)));

    // « Mes alliances » : celles où figure une civilisation dont je suis membre (quel que soit mon rôle)
    const mesCivilisations = new Set(civilisations
        .filter(({ members }) => (members || []).some((member) => member.user_id === user?.id))
        .map(({ civilisation }) => civilisation.id));

    // Filtre « civilisation » : celles qui sont membres d'une alliance visible. Une valeur gardée qui n'y figure plus est ignorée.
    const civilisationsDesAlliances = new Map(visibles.flatMap(({ membres }) => civilisationsMembres(membres)).map((civilisation) => [civilisation.id, civilisation]));
    const optionsCivilisations = [
        ["toutes", "Toutes les civilisations"],
        ...[...civilisationsDesAlliances.values()].sort((a, b) => (a.title || "").localeCompare(b.title || "")).map((civilisation) => [String(civilisation.id), civilisation.title]),
    ];
    const civilisationFiltre = optionsCivilisations.some(([value]) => value === filtres.civilisation) ? filtres.civilisation : "toutes";
    const affichees = filtrerAlliances(visibles, filtres, civilisationFiltre, mesCivilisations);

    const openCreate = () => requireLogin(() => {
        if (managed.length === 0) {
            alerte({
                icon: "info",
                title: "Une civilisation est nécessaire",
                text: "Une alliance se fonde au nom d'une civilisation : il faut en être fondateur ou admin. Rejoignez ou fondez d'abord une civilisation.",
            });
            return;
        }
        showModalID(CREATE_MODAL_ID);
    }, "fonder une alliance");

    const createAlliance = async (values) => {
        const data = await apiRequest("POST", "/alliances/create", allianceBody(values));
        await alerte({ icon: "success", title: "Alliance fondée", text: `${data.alliance.title} est née. Invitez maintenant d'autres civilisations.` });
        navigate(`/alliance/${data.alliance.id}`);
    };

    return (
        <>
            <Navbar active="alliances" />
            <main className="container mx-auto p-4">
                <div className="flex flex-col items-center justify-center gap-2">
                    <GrimoireHero
                        icon="fa-solid fa-handshake"
                        title="Les Alliances de Tetrago"
                        description="Pactes de sang ou traités d'ambassadeurs : les civilisations s'unissent pour se défendre et peser sur le destin du monde. Rejoignez une alliance, ou scellez la vôtre."
                        topRight={
                            <button onClick={openCreate} disabled={!civilisationsLues} className="flex flex-nowrap justify-end gap-2 items-center h-full bg-base-200 hover:bg-base-300 text-base-content rounded-3xl tooltip tooltip-left" data-tip="Nouvelle alliance" style={{ padding: '0.75rem 0.75rem 0.75rem 1.25rem', cursor: 'pointer' }}>
                                <span className="flex">Alliance</span>
                                <FontAwesomeIcon icon="fas fa-plus" />
                            </button>
                        }
                    />
                    {/* <DynamicNavbar active_id="alliances" /> */}

                    <BarreFiltres
                        filtres={{ ...filtres, civilisation: civilisationFiltre }}
                        defauts={FILTRES_DEFAUT}
                        onChange={changerFiltres}
                        recherche={{ placeholder: "Nom, civilisation membre…", label: "Rechercher une alliance" }}
                        selects={[
                            { name: "type", label: "Type", options: TYPES },
                            { name: "civilisation", label: "Civilisation membre", options: optionsCivilisations, className: "sm:w-56" },
                            { name: "tri", label: "Trier", options: TRI_LIBELLES, className: "sm:w-56" },
                            ...(user ? [{ name: "visibilite", label: "Visibilité", options: VISIBILITES, className: "sm:w-52" }] : []),
                        ]}
                        toggles={user ? [{ name: "mesAlliances", label: "Mes alliances" }] : []}
                    />

                    {loading ? (
                        <div className="flex flex-col gap-4 w-full">
                            <SkeletonCivilisation />
                            <SkeletonCivilisation />
                        </div>
                    ) : error ? (
                        <div className="alert alert-error w-full">
                            <span>Impossible de récupérer la liste des alliances.</span>
                        </div>
                    ) : visibles.length === 0 ? (
                        <EtatVide
                            icon="fa-solid fa-handshake"
                            texte="Aucune alliance n'a encore été scellée."
                            aide="Une alliance unit plusieurs civilisations : ses membres peuvent s'appeler à l'aide en cas de guerre."
                            action={{ label: "Sceller une alliance", icon: "fa-solid fa-plus", onClick: openCreate }}
                        />
                    ) : affichees.length === 0 ? (
                        <EtatVide
                            icon="fa-solid fa-magnifying-glass"
                            texte="Aucune alliance ne correspond à vos filtres."
                            action={{ label: "Effacer les filtres", icon: "fa-solid fa-xmark", onClick: () => changerFiltres(FILTRES_DEFAUT) }}
                        />
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
                            {affichees.map(({ alliance, membres, chef_de_file }) => {
                                const type = ALLIANCE_TYPES[alliance.type] ?? ALLIANCE_TYPES.Militaire;
                                return (
                                    <ListCard
                                        key={alliance.id}
                                        href={`/alliance/${alliance.id}`}
                                        icon={alliance.icon || type.icon}
                                        iconFallback={type.icon}
                                        iconColor={alliance.color || null}
                                        title={alliance.title}
                                        badges={[
                                            { text: alliance.type, className: type.badge },
                                            ...(alliance.is_public === false ? [{ text: "Privée", className: "badge-warning" }] : []),
                                        ]}
                                        subtitle={chef_de_file ? `Menée par ${chef_de_file.title}` : null}
                                        description={alliance.description}
                                        stats={[{ icon: "fa-solid fa-flag", text: plural(membres.length, "civilisation") }]}
                                    />
                                );
                            })}
                        </div>
                    )}

                    {user ? (
                        <FormModal
                            key={managed.map((civilisation) => civilisation.id).join("-")}
                            id={CREATE_MODAL_ID}
                            title="Fonder une alliance"
                            fields={allianceFormFields(toOptions(managed))}
                            initialValues={{ ...CREATE_INITIAL, civilisation_id: managed.length === 1 ? String(managed[0].id) : "" }}
                            submitLabel="Fonder"
                            onSubmit={createAlliance}
                        />
                    ) : null}
                </div>
            </main>
        </>
    );
}
