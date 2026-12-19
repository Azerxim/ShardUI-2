import { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { alerte } from "@/utils/alerte";

import Navbar from "@/components/layout/Navbar";
import DynamicNavbar from "@/components/layout/DynamicNavbar";
import GrimoireHero from "@/components/layout/GrimoireHero";
import SkeletonCivilisation from "@/components/civilisations/SkeletonCivilisation";
import PersonnageAvatar from "@/components/personnages/PersonnageAvatar";
import FormModal from "@/components/modals/FormModal";

import { showModalID } from "@/utils/showModal";
import { requireLogin } from "@/utils/requireLogin";
import { plural } from "@/utils/plural";
import { EMPTY_LIEUX, EMPTY_REFERENTIEL, PERSONNAGE_STATUTS, enregistrerPersonnage, personnageValeursCreation, identityText, loadLieux, loadReferentiel, personnageFormFields, residenceText } from "@/utils/personnages";
import { getSessionUser } from "@/services/session";
import { getPersonnages } from "@/services/api";
import EtatVide from '@/components/ui/EtatVide';
import { DemandesParente } from "@/components/personnages/FamilleSection";
import { getDemandesParente } from "@/services/api";

const CREATE_MODAL_ID = "personnage-create-modal";

// Recherche sans tenir compte des accents ni de la casse
const normalize = (text) => (text || "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

function PersonnageCard({ fiche }) {
    const { personnage, joueur } = fiche;
    const statut = PERSONNAGE_STATUTS[personnage.status] ?? PERSONNAGE_STATUTS.vivant;
    const residence = residenceText(fiche);
    const identity = identityText(fiche);
    return (
        <a href={`/personnage/${personnage.id}`} className="flex flex-col gap-2 p-4 bg-base-200 hover:bg-base-300 transition-colors rounded-3xl shadow-md w-full min-w-0">
            <div className="flex flex-row items-center gap-3">
                <PersonnageAvatar personnage={personnage} size="lg" />
                <div className="flex flex-col flex-1 min-w-0">
                    <span className="flex flex-row flex-wrap items-center gap-2">
                        <h2 className="text-xl font-bold break-words">{personnage.name}</h2>
                        {personnage.status !== "vivant" ? <span className={`badge badge-sm ${statut.badge}`}>{statut.label}</span> : null}
                    </span>
                    {identity ? <span className="text-sm font-semibold truncate">{identity}</span> : null}
                    {joueur ? <span className="text-sm opacity-70 truncate">Joué par {joueur.full_name || joueur.username}</span> : null}
                </div>
            </div>
            {personnage.description ? <p className="line-clamp-2 break-words">{personnage.description}</p> : null}
            <div className="flex flex-row flex-wrap gap-x-4 gap-y-1 text-sm opacity-70">
                {residence ? (
                    <span className="flex flex-row items-center gap-1 min-w-0">
                        <FontAwesomeIcon icon="fa-solid fa-house" />
                        <span className="truncate">{residence}</span>
                    </span>
                ) : null}
                <span className="flex flex-row items-center gap-1">
                    <FontAwesomeIcon icon="fa-solid fa-feather" />
                    <span>{plural(fiche.messages_count, "message")}</span>
                </span>
            </div>
        </a>
    );
}

export default function PersonnagesPage() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const user = getSessionUser();
    const [fiches, setFiches] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [lieux, setLieux] = useState(EMPTY_LIEUX);
    const [referentiel, setReferentiel] = useState(EMPTY_REFERENTIEL);
    const [referentielPret, setReferentielPret] = useState(false);
    const [search, setSearch] = useState("");
    const [statut, setStatut] = useState("");
    const [onlyMine, setOnlyMine] = useState(false);
    // Demandes de parenté qui attendent une réponse du joueur (ou l'accord d'un autre)
    const [demandes, setDemandes] = useState({ recues: [], envoyees: [] });
    const [demandesKey, setDemandesKey] = useState(0);

    useEffect(() => {
        if (user) getDemandesParente().then(setDemandes).catch(() => { });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [demandesKey]);

    useEffect(() => {
        getPersonnages()
            .then((data) => setFiches(Array.isArray(data) ? data : []))
            .catch((err) => {
                console.error("Error fetching personnages:", err);
                setError(true);
            })
            .finally(() => setLoading(false));
        loadLieux().then(setLieux);
        loadReferentiel().then(setReferentiel).finally(() => setReferentielPret(true));
    }, []);

    // Clic avant l'arrivée du référentiel (espèces…) : le formulaire s'ouvre ensuite. Ouvert trop tôt, il serait recréé,
    // donc refermé, par le changement de sa key (connexion lente)
    const creationEnAttente = useRef(false);
    const openCreate = () => requireLogin(() => {
        if (referentielPret) showModalID(CREATE_MODAL_ID);
        else creationEnAttente.current = true;
    }, "créer un personnage");
    useEffect(() => {
        if (!referentielPret || !creationEnAttente.current) return;
        creationEnAttente.current = false;
        showModalID(CREATE_MODAL_ID);
    }, [referentielPret]);

    // Lien « Nouveau personnage » du profil : /personnages?nouveau=1
    const wantsCreate = searchParams.get("nouveau") === "1";
    useEffect(() => {
        if (wantsCreate) openCreate();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [wantsCreate]);

    const query = normalize(search.trim());
    const visibles = fiches.filter((fiche) => (
        (!statut || fiche.personnage.status === statut)
        && (!onlyMine || fiche.personnage.user_id === user?.id)
        && (!query || normalize([fiche.personnage.name, fiche.joueur?.full_name, fiche.joueur?.username, residenceText(fiche), identityText(fiche)].join(" ")).includes(query))
    ));

    const createPersonnage = async (values) => {
        const { data, avertissement } = await enregistrerPersonnage(values);
        await alerte({ icon: avertissement ? "warning" : "success", title: "Personnage créé", text: avertissement ?? `${data.personnage.name} est prêt à entrer dans l'histoire.` });
        navigate(`/personnage/${data.personnage.id}`);
    };

    return (
        <>
            <Navbar active="personnages" />
            <main className="container mx-auto p-4">
                <div className="flex flex-col items-center justify-center gap-2">
                    <GrimoireHero
                        icon="fa-solid fa-masks-theater"
                        title="Les Personnages de Tetrago"
                        description="Héros, marchands, prêtres ou brigands : chaque joueur incarne autant de personnages qu'il le souhaite, sans validation. Associez-leur vos messages de journaux pour signer vos récits de leur nom."
                        topRight={
                            <button onClick={openCreate} aria-label="Nouveau personnage" className="flex flex-nowrap justify-end gap-2 items-center h-full bg-base-200 hover:bg-base-300 text-base-content rounded-3xl tooltip tooltip-left" data-tip="Nouveau personnage" style={{ padding: '0.75rem 0.75rem 0.75rem 1.25rem', cursor: 'pointer' }}>
                                <span className="flex">Personnage</span>
                                <FontAwesomeIcon icon="fas fa-plus" />
                            </button>
                        }
                    />
                    {/* <DynamicNavbar active_id="personnages" /> */}
                    <DemandesParente demandes={demandes} reload={() => setDemandesKey((key) => key + 1)} />

                    <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full">
                        <label className="input input-ghost bg-base-200 rounded-3xl flex-1 min-w-0 sm:min-w-64">
                            <FontAwesomeIcon icon="fa-solid fa-magnifying-glass" className="opacity-60" />
                            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nom, joueur, lieu, espèce…" aria-label="Rechercher un personnage" />
                        </label>
                        <select value={statut} onChange={(e) => setStatut(e.target.value)} aria-label="Filtrer par statut" className="select select-ghost bg-base-200 rounded-3xl w-full sm:w-44">
                            <option value="">Tous les statuts</option>
                            {Object.entries(PERSONNAGE_STATUTS).map(([value, item]) => <option key={value} value={value}>{item.label}</option>)}
                        </select>
                        {user ? (
                            <label className="flex flex-row items-center gap-2 cursor-pointer bg-base-200 rounded-3xl px-4 h-10">
                                <input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} className="toggle toggle-sm toggle-primary" />
                                <span>Mes personnages</span>
                            </label>
                        ) : null}
                    </div>

                    {loading ? (
                        <div className="flex flex-col gap-4 w-full">
                            <SkeletonCivilisation />
                            <SkeletonCivilisation />
                        </div>
                    ) : error ? (
                        <div className="alert alert-error w-full">
                            <span>Impossible de récupérer la liste des personnages.</span>
                        </div>
                    ) : fiches.length === 0 ? (
                        <EtatVide
                            icon="fa-solid fa-masks-theater"
                            texte="Aucun personnage n'a encore été créé : soyez le premier !"
                            aide="Un personnage signe vos messages de journaux et peut résider dans une ville ou un quartier."
                            action={{ label: "Créer mon personnage", icon: "fa-solid fa-plus", onClick: openCreate }}
                        />
                    ) : visibles.length === 0 ? (
                        <EtatVide
                            icon="fa-solid fa-magnifying-glass"
                            texte="Aucun personnage ne correspond à votre recherche."
                            action={{ label: "Effacer les filtres", icon: "fa-solid fa-xmark", onClick: () => { setSearch(""); setStatut(""); setOnlyMine(false); } }}
                        />
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 w-full">
                            {visibles.map((fiche) => <PersonnageCard key={fiche.personnage.id} fiche={fiche} />)}
                        </div>
                    )}

                    {user ? (
                        <FormModal
                            // Repart des valeurs par défaut (espèce « Humain ») une fois le référentiel chargé
                            key={`create-${referentiel.especes?.length ?? 0}`}
                            id={CREATE_MODAL_ID}
                            title="Créer un personnage"
                            intro="Pas de validation : votre personnage existe dès sa création. Vous pourrez le modifier à tout moment."
                            fields={personnageFormFields(lieux, referentiel)}
                            initialValues={personnageValeursCreation(referentiel)}
                            submitLabel="Créer"
                            onSubmit={createPersonnage}
                        />
                    ) : null}
                </div>
            </main>
        </>
    );
}
