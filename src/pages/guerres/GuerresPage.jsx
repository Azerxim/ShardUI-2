import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { alerte } from "@/utils/alerte";

import Navbar from "@/components/layout/Navbar";
import DynamicNavbar from "@/components/layout/DynamicNavbar";
import GrimoireHero from "@/components/layout/GrimoireHero";
import SkeletonCivilisation from "@/components/civilisations/SkeletonCivilisation";
import ListCard from "@/components/ui/ListCard";
import TitleH2 from "@/components/ui/TitleH2";
import FormModal from "@/components/modals/FormModal";
import { MarcheMercenaires } from "@/components/conflits/MercenairesSection";

import { showModalID } from "@/utils/showModal";
import { requireLogin } from "@/utils/requireLogin";
import { GUERRE_STATUTS, GUERRE_TYPES, dateDeclaration, managedEntities, runAction, toOptions } from "@/utils/conflits";
import { dateRp } from "@/config/chroniques";
import { getSessionUser } from "@/services/session";
import { apiRequest, getCivilisations, getGuerres, getMesGuerres, getReligions } from "@/services/api";
import EtatVide from '@/components/ui/EtatVide';
import BarreFiltres from "@/components/ui/BarreFiltres";
import { correspond, normalize, parDate, parNombre, parTitre, useFiltresMemorises } from "@/utils/filtres";

const DECLARE_MODAL_ID = "guerre-declare-modal";

const leaders = (camps) => ({
    attaquant: (camps?.attaquant ?? []).find((b) => b.is_leader)?.entite,
    defenseur: (camps?.defenseur ?? []).find((b) => b.is_leader)?.entite,
});

const engagedCount = (camp) => (camp ?? []).filter((b) => b.status === "engage").length;

// ===== Filtres des guerres publiques (BarreFiltres) : en cours et archives =====
const FILTRES_DEFAUT = { recherche: "", afficher: "toutes", type: "tous", participant: "tous", tri: "declaration-desc", mesGuerres: false };

const AFFICHER = { toutes: "En cours et archives", en_cours: "En cours seulement", terminee: "Archives seulement" };
const TYPES = { tous: "Tous les types", ...Object.fromEntries(Object.entries(GUERRE_TYPES).map(([value, { label }]) => [value, label])) };

// Belligérants engagés (une entité supprimée garde son nom dans les archives)
const engages = (camps) => Object.values(camps ?? {}).flat().filter((b) => b.status === "engage");
const cleEntite = (entite) => `${entite.type}-${entite.id}`;

const TRIS = {
    "declaration-desc": { label: "Déclarées récemment", compare: parDate((item) => item.guerre.declared_at, -1) },
    "declaration-asc": { label: "Déclarées il y a longtemps", compare: parDate((item) => item.guerre.declared_at, 1) },
    "debut-desc": { label: "Début RP : récentes", compare: parDate((item) => item.guerre.date_debut, -1) },
    "debut-asc": { label: "Début RP : anciennes", compare: parDate((item) => item.guerre.date_debut, 1) },
    "titre-asc": { label: "Nom : A → Z", compare: parTitre((item) => item.guerre.title, 1) },
    "belligerants-desc": { label: "Plus de belligérants", compare: parNombre((item) => engages(item.camps).length, -1) },
};
const TRI_LIBELLES = Object.fromEntries(Object.entries(TRIS).map(([value, { label }]) => [value, label]));

// Recherche (nom, casus belli, description, issue, belligérants et leurs alliances), type, participant, « mes guerres »
// (une civilisation ou religion dont je suis membre est engagée) et tri ; le statut est traité par section
const filtrerGuerres = (guerres, filtres, participantFiltre, mesEntites) => {
    const query = normalize(filtres.recherche.trim());
    return guerres
        .filter(({ guerre, camps }) => correspond(query, [
            guerre.title, guerre.casus_belli, guerre.description, guerre.issue,
            ...engages(camps).flatMap((b) => [b.entite?.title, b.alliance?.title]),
        ]))
        .filter(({ guerre }) => filtres.type === "tous" || guerre.type === filtres.type)
        .filter(({ camps }) => participantFiltre === "tous" || engages(camps).some((b) => b.entite && cleEntite(b.entite) === participantFiltre))
        .filter(({ camps }) => !filtres.mesGuerres || engages(camps).some((b) => b.entite && mesEntites.has(cleEntite(b.entite))))
        .sort(TRIS[filtres.tri].compare);
};

function GuerreCard({ guerre, camps }) {
    const type = GUERRE_TYPES[guerre.type] ?? GUERRE_TYPES.Militaire;
    const statut = GUERRE_STATUTS[guerre.status] ?? { label: guerre.status, badge: "badge-ghost" };
    const { attaquant, defenseur } = leaders(camps);
    const periode = guerre.status === "terminee"
        ? `Du ${dateRp(guerre.date_debut) ?? "?"} au ${dateRp(guerre.date_fin) ?? "?"}`
        : guerre.date_debut ? `Depuis le ${dateRp(guerre.date_debut)}` : `Déclarée le ${dateDeclaration(guerre)}`;

    return (
        <ListCard
            href={`/guerre/${guerre.id}`}
            icon={type.icon}
            iconColor={guerre.status === "en_cours" ? "#b3263a" : null}
            title={guerre.title}
            badges={[{ text: type.label, className: "badge-ghost" }, { text: statut.label, className: statut.badge }]}
            subtitle={attaquant && defenseur ? `${attaquant.title} contre ${defenseur.title}` : null}
            description={guerre.status === "terminee" && guerre.issue ? `Issue : ${guerre.issue}` : guerre.casus_belli}
            stats={[
                { icon: "fa-solid fa-people-group", text: `${engagedCount(camps?.attaquant)} contre ${engagedCount(camps?.defenseur)}` },
                { icon: "fa-solid fa-calendar", text: periode },
            ]}
        />
    );
}

export default function GuerresPage() {
    const navigate = useNavigate();
    const user = getSessionUser();
    const [guerres, setGuerres] = useState([]);
    const [mine, setMine] = useState({ a_valider: [], mes_guerres: [], appels: [] });
    const [civilisations, setCivilisations] = useState([]);
    const [religions, setReligions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [reloadKey, setReloadKey] = useState(0);
    const [filtres, changerFiltres] = useFiltresMemorises("guerres-filtres", FILTRES_DEFAUT, { afficher: AFFICHER, type: TYPES, tri: TRIS });

    useEffect(() => {
        getGuerres()
            .then((data) => setGuerres(Array.isArray(data) ? data : []))
            .catch((err) => {
                console.error("Error fetching guerres:", err);
                setError(true);
            })
            .finally(() => setLoading(false));
        if (localStorage.getItem("token")) {
            getMesGuerres()
                .then((data) => setMine({ a_valider: [], mes_guerres: [], appels: [], ...data }))
                .catch((err) => console.error("Error fetching my guerres:", err));
        }
    }, [reloadKey]);

    // Civilisations et religions chargées (les deux) : avant, on ne sait pas encore au nom de qui déclarer
    const [entitesChargees, setEntitesChargees] = useState(0);
    useEffect(() => {
        const chargee = () => setEntitesChargees((n) => n + 1);
        getCivilisations().then((data) => setCivilisations(Array.isArray(data) ? data : [])).catch((err) => console.error(err)).finally(chargee);
        getReligions().then((data) => setReligions(Array.isArray(data) ? data : [])).catch((err) => console.error(err)).finally(chargee);
    }, []);
    const entitesPretes = entitesChargees >= 2;

    const managedCivs = managedEntities(civilisations, "civilisation");
    const managedReligions = managedEntities(religions, "religion");
    const managedCivIds = new Set(managedCivs.map((item) => item.id));
    const managedReligionIds = new Set(managedReligions.map((item) => item.id));
    const allCivs = civilisations.map((item) => item.civilisation).filter((item) => item.is_public !== false || managedCivIds.has(item.id));
    const allReligions = religions.map((item) => item.religion).filter((item) => item.is_public !== false || managedReligionIds.has(item.id));

    // « Mes guerres » : civilisations et religions dont je suis membre, quel que soit mon rôle
    const mesEntites = new Set([
        ...civilisations.filter(({ members }) => (members || []).some((member) => member.user_id === user?.id)).map(({ civilisation }) => `civilisation-${civilisation.id}`),
        ...religions.filter(({ members }) => (members || []).some((member) => member.user_id === user?.id)).map(({ religion }) => `religion-${religion.id}`),
    ]);

    // Filtre « participant » : les belligérants engagés des guerres publiques, par nom. Une valeur gardée qui n'y figure
    // plus est ignorée.
    const participants = new Map(guerres.flatMap(({ camps }) => engages(camps)).filter((b) => b.entite).map((b) => [cleEntite(b.entite), b.entite]));
    const optionsParticipants = [
        ["tous", "Tous les belligérants"],
        ...[...participants.entries()]
            .sort(([, a], [, b]) => (a.title || "").localeCompare(b.title || ""))
            .map(([cle, entite]) => [cle, `${entite.title}${entite.type === "religion" ? " (religion)" : ""}`]),
    ];
    const participantFiltre = optionsParticipants.some(([value]) => value === filtres.participant) ? filtres.participant : "tous";
    const filtrees = filtrerGuerres(guerres, filtres, participantFiltre, mesEntites);
    const effacerFiltres = { label: "Effacer les filtres", icon: "fa-solid fa-xmark", onClick: () => changerFiltres(FILTRES_DEFAUT) };

    const enCoursToutes = guerres.filter(({ guerre }) => guerre.status === "en_cours");
    const termineesToutes = guerres.filter(({ guerre }) => guerre.status === "terminee");
    const enCours = filtrees.filter(({ guerre }) => guerre.status === "en_cours");
    const terminees = filtrees.filter(({ guerre }) => guerre.status === "terminee");

    // À traiter : déclarations à valider (modérateurs), ses déclarations non validées, appels aux armes
    const aValiderIds = new Set(mine.a_valider.map(({ guerre }) => guerre.id));
    const aTraiter = [...mine.a_valider, ...mine.mes_guerres.filter(({ guerre }) => !aValiderIds.has(guerre.id))];

    // Clic avant la fin du chargement (connexion lente) : la déclaration s'ouvre ensuite, plutôt que de conclure à tort
    // qu'on ne dirige aucun camp ; la modale, dont la key suit les listes, n'est ouverte qu'une fois celles-ci arrivées
    const declarationEnAttente = useRef(false);
    const declarer = () => {
        if (managedCivs.length === 0 && managedReligions.length === 0) {
            alerte({
                icon: "info",
                title: "Un camp est nécessaire",
                text: "Une guerre se déclare au nom d'une civilisation (guerre militaire) ou d'une religion (guerre de religion) dont vous êtes fondateur ou admin.",
            });
            return;
        }
        showModalID(DECLARE_MODAL_ID);
    };
    const openDeclare = () => requireLogin(() => {
        if (entitesPretes) declarer();
        else declarationEnAttente.current = true;
    }, "déclarer une guerre");
    useEffect(() => {
        if (!entitesPretes || !declarationEnAttente.current) return;
        declarationEnAttente.current = false;
        declarer();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [entitesPretes]);

    const declareFields = [
        { name: "title", label: "Nom de la guerre", type: "text", required: true, placeholder: "Ex. Guerre des Trois Rivières" },
        {
            name: "type", label: "Type", type: "radio", required: true, resets: ["attaquant_id", "defenseur_id"],
            options: [{ value: "Militaire", label: "Guerre militaire" }, { value: "Religion", label: "Guerre de religion" }],
            help: (values) => values.type === "Religion" ? "Entre religions ; des civilisations pourront rejoindre chaque camp." : "Entre civilisations ; leurs alliés pourront être appelés aux armes.",
        },
        {
            name: "attaquant_id", label: "Au nom de (camp attaquant)", type: "select", required: true,
            options: (values) => toOptions(values.type === "Religion" ? managedReligions : managedCivs),
            empty: (values) => values.type === "Religion" ? "Vous ne dirigez aucune religion." : "Vous ne dirigez aucune civilisation.",
        },
        {
            name: "defenseur_id", label: "Contre (camp défenseur)", type: "select", required: true,
            options: (values) => toOptions((values.type === "Religion" ? allReligions : allCivs).filter((item) => String(item.id) !== String(values.attaquant_id))),
        },
        { name: "casus_belli", label: "Casus belli", type: "textarea", required: true, placeholder: "Pourquoi cette guerre ? Offense, revendication, schisme…" },
        { name: "description", label: "Description", type: "textarea", placeholder: "Enjeux, objectifs, contexte RP (Markdown accepté)" },
        { name: "date_declaration", label: "Déclarée le (date RP)", type: "date", help: "Vide : la date du jour dans le RP." },
    ];

    const declare = async (values) => {
        const data = await apiRequest("POST", "/guerres/declarer", {
            ...values,
            attaquant_id: Number(values.attaquant_id),
            defenseur_id: Number(values.defenseur_id),
        });
        await alerte({ icon: "info", title: "Déclaration envoyée", text: "Votre déclaration reste privée jusqu'à sa validation par un modérateur RP. Vous pouvez déjà appeler vos alliés." });
        navigate(`/guerre/${data.guerre.id}`);
    };

    const answerCall = async (appel, accepter) => {
        const result = await runAction(() => apiRequest("PUT", `/guerres/${appel.guerre.id}/appels/${appel.belligerant_id}/repondre`, { accepter }));
        if (result) setReloadKey((key) => key + 1);
    };

    return (
        <>
            <Navbar active="guerres" />
            <main className="container mx-auto p-4">
                <div className="flex flex-col items-center justify-center gap-2">
                    <GrimoireHero
                        icon="fa-solid fa-shield-halved"
                        title="Les Guerres de Tetrago"
                        description="Les guerres se déclarent, elles ne s'improvisent pas : chaque conflit est validé par un modérateur RP, puis consigné dans la mémoire du monde, qu'il s'achève par la victoire, la paix ou la ruine."
                        topRight={
                            <div className="flex flex-col items-end gap-2">
                                <button onClick={openDeclare} className="flex flex-nowrap justify-end gap-2 items-center h-full bg-base-200 hover:bg-base-300 text-base-content rounded-3xl tooltip tooltip-left" data-tip="Déclarer une guerre" style={{ padding: '0.75rem 0.75rem 0.75rem 1.25rem', cursor: 'pointer' }}>
                                    <span className="flex">Guerre</span>
                                    <FontAwesomeIcon icon="fas fa-plus" />
                                </button>
                                {/* Sceller une action secrète (piège, marche de nuit…) : formulaire ouvert sur la page des actions */}
                                <a href="/actions-secretes?nouvelle=1" aria-label="Sceller une action secrète" className="flex flex-nowrap justify-end gap-2 items-center h-full bg-base-200 hover:bg-base-300 text-base-content rounded-3xl tooltip tooltip-left" data-tip="Sceller une action secrète" style={{ padding: '0.75rem 0.75rem 0.75rem 1.25rem' }}>
                                    <span className="flex">Action</span>
                                    <FontAwesomeIcon icon="fas fa-user-secret" />
                                </a>
                            </div>
                        }
                    />
                    {/* <DynamicNavbar active_id="guerres" /> */}

                    {mine.appels.length > 0 ? (
                        <>
                            <TitleH2 text="Appels aux armes" icon="fas fa-bullhorn" aide="appel" />
                            <ul className="flex flex-col gap-2 w-full">
                                {mine.appels.map((appel) => (
                                    <li key={appel.belligerant_id} className="flex flex-col sm:flex-row sm:items-center gap-2 bg-base-200 rounded-2xl p-3">
                                        <span className="flex-1 min-w-0">
                                            <strong>{appel.entite.title}</strong> est appelée à rejoindre le camp {appel.camp === "attaquant" ? "attaquant" : "défenseur"} de{" "}
                                            <a href={`/guerre/${appel.guerre.id}`} className="link link-hover font-semibold">{appel.guerre.title}</a>
                                        </span>
                                        <div className="flex flex-row gap-1">
                                            <button type="button" className="btn btn-sm btn-error" onClick={() => answerCall(appel, true)}>Rejoindre</button>
                                            <button type="button" className="btn btn-sm btn-ghost bg-base-100" onClick={() => answerCall(appel, false)}>Décliner</button>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </>
                    ) : null}

                    {aTraiter.length > 0 ? (
                        <>
                            <TitleH2 text={mine.a_valider.length > 0 ? "Déclarations à traiter" : "Vos déclarations en attente"} icon="fas fa-gavel" />
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
                                {aTraiter.map(({ guerre, camps }) => <GuerreCard key={guerre.id} guerre={guerre} camps={camps} />)}
                            </div>
                        </>
                    ) : null}

                    {loading ? (
                        <div className="flex flex-col gap-4 w-full">
                            <SkeletonCivilisation />
                            <SkeletonCivilisation />
                        </div>
                    ) : error ? (
                        <div className="alert alert-error w-full">
                            <span>Impossible de récupérer la liste des guerres.</span>
                        </div>
                    ) : (
                        <>
                            <BarreFiltres
                                filtres={{ ...filtres, participant: participantFiltre }}
                                defauts={FILTRES_DEFAUT}
                                onChange={changerFiltres}
                                recherche={{ placeholder: "Nom, belligérant, casus belli, issue…", label: "Rechercher une guerre" }}
                                selects={[
                                    { name: "afficher", label: "Afficher", options: AFFICHER, className: "sm:w-48" },
                                    { name: "type", label: "Type", options: TYPES, className: "sm:w-44" },
                                    { name: "participant", label: "Belligérant", options: optionsParticipants, className: "sm:w-56" },
                                    { name: "tri", label: "Trier", options: TRI_LIBELLES, className: "sm:w-56" },
                                ]}
                                toggles={user ? [{ name: "mesGuerres", label: "Mes guerres" }] : []}
                            />

                            {filtres.afficher !== "terminee" ? (
                                <>
                                    <TitleH2 text="Guerres en cours" icon="fas fa-fire" aide="guerre" />
                                    {enCoursToutes.length === 0 ? (
                                        <EtatVide
                                            icon="fa-solid fa-dove"
                                            texte="Aucune guerre ne fait rage pour le moment."
                                            aide="Le dirigeant d'une civilisation ou d'une religion peut déclarer une guerre ; elle reste privée jusqu'à sa validation par un modérateur RP."
                                            action={{ label: "Déclarer une guerre", icon: "fa-solid fa-shield-halved", onClick: openDeclare }}
                                        />
                                    ) : enCours.length === 0 ? (
                                        <EtatVide icon="fa-solid fa-magnifying-glass" texte="Aucune guerre en cours ne correspond à vos filtres." action={effacerFiltres} />
                                    ) : (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
                                            {enCours.map(({ guerre, camps }) => <GuerreCard key={guerre.id} guerre={guerre} camps={camps} />)}
                                        </div>
                                    )}
                                </>
                            ) : null}

                            <MarcheMercenaires />

                            {filtres.afficher !== "en_cours" ? (
                                <>
                                    <TitleH2 text="Archives des guerres" icon="fas fa-book-skull" />
                                    {termineesToutes.length === 0 ? (
                                        <EtatVide icon="fa-solid fa-book-skull" texte="Aucune guerre n'est encore entrée dans l'histoire." aide="Les guerres terminées sont archivées ici, avec leurs événements." />
                                    ) : terminees.length === 0 ? (
                                        <EtatVide icon="fa-solid fa-magnifying-glass" texte="Aucune guerre archivée ne correspond à vos filtres." action={effacerFiltres} />
                                    ) : (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
                                            {terminees.map(({ guerre, camps }) => <GuerreCard key={guerre.id} guerre={guerre} camps={camps} />)}
                                        </div>
                                    )}
                                </>
                            ) : null}
                        </>
                    )}

                    {user ? (
                        <FormModal
                            key={`${managedCivs.length}-${managedReligions.length}-${allCivs.length}-${allReligions.length}`}
                            id={DECLARE_MODAL_ID}
                            title="Déclarer une guerre"
                            intro="La déclaration reste privée jusqu'à sa validation par un modérateur RP, qui encadre ses enjeux et son issue."
                            fields={declareFields}
                            initialValues={{ type: managedCivs.length === 0 ? "Religion" : "Militaire" }}
                            submitLabel="Déclarer la guerre"
                            submitIcon="fas fa-shield-halved"
                            submitClass="btn-error"
                            onSubmit={declare}
                        />
                    ) : null}
                </div>
            </main>
        </>
    );
}
