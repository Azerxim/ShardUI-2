import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Swal from "sweetalert2";

import Navbar from "@/components/layout/Navbar";
import GrimoireHero from "@/components/layout/GrimoireHero";
import DynamicNavbar from "@/components/layout/DynamicNavbar";
import TitleH2 from "@/components/ui/TitleH2";
import EtatVide from "@/components/ui/EtatVide";
import FormModal from "@/components/modals/FormModal";
import ActionCard from "@/components/actions/ActionCard";
import BarreFiltres from "@/components/ui/BarreFiltres";
import { correspond, normalize, parDate, parTitre, useFiltresMemorises } from "@/utils/filtres";

import { showModalID } from "@/utils/showModal";
import { optionsPersonnages, personnagesChoisissables } from "@/utils/personnages";
import { requireLogin } from "@/utils/requireLogin";
import { isModerateur, managedEntities } from "@/utils/conflits";
import { alerteErreur } from "@/utils/alerteErreur";
import { getSessionUser } from "@/services/session";
import { ENTITE_TYPES } from "@/utils/actions";
import {
    createAction, createPacte, getActionsSecretes, getCivilisations, getGuerres, getMesActions, getPartiesPactes, getReligions,
    lireAction, refuserPacte, retirerPacte, revelerAction, signerPacte,
} from "@/services/api";

// ===== Actions secrètes =====
// Une action RP consignée avant d'être jouée : scellée à l'heure réelle, révélée plus tard par son auteur, par un
// modérateur RP ou à une date fixée. Avant révélation, le public n'en voit que l'existence (code, date, empreinte).
// Lecture tracée : administrateurs et modérateurs RP jouent aussi ; ils peuvent lire, mais chaque lecture est
// enregistrée, visible de l'auteur aussitôt et de tous à la révélation.
// Pacte secret : une civilisation, une alliance ou un commerce le propose à une autre partie, qui le signe ou le refuse ;
// signé, il entre au registre comme une action scellée, et chacune des deux parties peut le révéler.

const CREATE_MODAL_ID = "action-secrete-modal";
const PACTE_MODAL_ID = "pacte-secret-modal";

// ===== Filtres du registre public (BarreFiltres) =====
// Une action scellée ne montre que son code et sa date : auteur, titre, guerre et nature ne se filtrent qu'une fois révélée.
const FILTRES_DEFAUT = { recherche: "", etat: "toutes", nature: "toutes", guerre: "toutes", tri: "scellee-desc" };

const ETATS = { toutes: "Scellées et révélées", scellees: "Encore scellées", revelees: "Révélées" };
const NATURES = { toutes: "Toutes natures", actions: "Actions (révélées)", pieges: "Pièges mortels (révélés)", pactes: "Pactes secrets (révélés)" };

const TRIS = {
    "scellee-desc": { label: "Scellées récemment", compare: parDate((a) => a.created_at, -1) },
    "scellee-asc": { label: "Scellées il y a longtemps", compare: parDate((a) => a.created_at, 1) },
    "revelee-desc": { label: "Révélées récemment", compare: parDate((a) => a.revealed_at, -1) },
    "code-asc": { label: "Code", compare: parTitre((a) => a.code, 1) },
};
const TRI_LIBELLES = Object.fromEntries(Object.entries(TRIS).map(([value, { label }]) => [value, label]));

const filtrerActions = (actions, filtres, guerreFiltre) => {
    const query = normalize(filtres.recherche.trim());
    return actions
        .filter((action) => correspond(query, [action.code, action.title, action.content, action.entite?.title, action.pacte?.partie?.title, action.guerre?.title, action.created_by?.full_name, action.created_by?.username]))
        .filter((action) => ({ toutes: true, scellees: !action.revealed, revelees: action.revealed })[filtres.etat])
        .filter((action) => ({ toutes: true, actions: action.revealed && !action.piege && !action.pacte, pieges: action.revealed && action.piege, pactes: action.revealed && Boolean(action.pacte) })[filtres.nature])
        .filter((action) => guerreFiltre === "toutes" || String(action.guerre?.id) === guerreFiltre)
        .sort(TRIS[filtres.tri].compare);
};

const ETAPES = [
    { icon: "fa-solid fa-envelope-circle-check", titre: "Scellez", texte: "L'action est horodatée à la date et à l'heure réelles. Son empreinte, publiée aussitôt, prouvera qu'elle n'a pas été réécrite." },
    { icon: "fa-solid fa-eye", titre: "Lecture tracée", texte: "Les administrateurs et modérateurs RP peuvent la lire pour arbitrer, mais chaque lecture est enregistrée et rendue publique." },
    { icon: "fa-solid fa-lock-open", titre: "Révélez", texte: "Vous la révélez quand vous le voulez, ou à la date choisie au dépôt ; un modérateur RP peut aussi la révéler pour trancher un litige." },
    { icon: "fa-solid fa-handshake", titre: "Pactisez", texte: "Une civilisation, une alliance ou un commerce propose un pacte secret à une autre partie. Signé, il est scellé ; chacune des deux peut le révéler." },
];

// Libellé d'une partie de pacte dans les listes : « Alliance · Ligue du Nord »
const optionPartie = (partie) => ({ value: `${partie.type}:${partie.id}`, label: `${ENTITE_TYPES[partie.type]?.label} · ${partie.title}` });

export default function ActionsSecretesPage() {
    const user = getSessionUser();
    const moderateur = isModerateur(user);
    const [registre, setRegistre] = useState(null);
    const [mesActions, setMesActions] = useState([]);
    const [luesParMoi, setLuesParMoi] = useState({});
    const [reloadKey, setReloadKey] = useState(0);
    const [auteurs, setAuteurs] = useState({ personnages: [], civilisations: [], religions: [] });
    const [guerres, setGuerres] = useState([]);
    const [parties, setParties] = useState([]);
    const [pret, setPret] = useState(false);
    const [filtres, changerFiltres] = useFiltresMemorises("actions-filtres", FILTRES_DEFAUT, { etat: ETATS, nature: NATURES, tri: TRIS });
    // Bouton « Action » des pages de guerre : /actions-secretes?nouvelle=1[&guerre=ID]
    const [searchParams] = useSearchParams();
    const demandeDepot = searchParams.get("nouvelle") === "1";
    // Lien direct vers le formulaire d'un pacte : /actions-secretes?pacte=1[&avec=type:ID]
    const demandePacte = searchParams.get("pacte") === "1";
    const partieDemandee = searchParams.get("avec") || "";
    const guerreDemandee = searchParams.get("guerre") || "";

    useEffect(() => {
        getActionsSecretes()
            .then((data) => setRegistre(Array.isArray(data) ? data : []))
            .catch(() => setRegistre([]));
        if (user) {
            getMesActions().then((data) => setMesActions(Array.isArray(data) ? data : [])).catch(() => setMesActions([]));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [reloadKey]);

    // Au nom de qui déposer : ses personnages, les civilisations et religions qu'on dirige ; à quelle guerre en cours rattacher
    useEffect(() => {
        if (!user) return;
        Promise.all([
            personnagesChoisissables(user).catch(() => []),
            getCivilisations().catch(() => []),
            getReligions().catch(() => []),
            getGuerres().catch(() => []),
            getPartiesPactes().catch(() => []),
        ]).then(([personnages, civilisations, religions, listeGuerres, listeParties]) => {
            setAuteurs({
                // Ses personnages ; tous ceux du site pour un administrateur
                personnages: Array.isArray(personnages) ? personnages : [],
                civilisations: managedEntities(civilisations, "civilisation"),
                religions: managedEntities(religions, "religion"),
            });
            setGuerres((Array.isArray(listeGuerres) ? listeGuerres : []).filter(({ guerre }) => guerre.status === "en_cours").map(({ guerre }) => guerre));
            setParties(Array.isArray(listeParties) ? listeParties : []);
            setPret(true);
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const recharger = () => setReloadKey((key) => key + 1);
    const mesIds = new Set(mesActions.map((action) => action.id));
    // Pactes qu'on m'invite à signer, en tête ; le reste de mes actions et pactes ensuite
    const aSigner = mesActions.filter((action) => action.peut_signer);
    const mesAutres = mesActions.filter((action) => !action.peut_signer);
    const autres = (registre || []).filter((action) => !mesIds.has(action.id)).map((action) => luesParMoi[action.id] || action);
    const scellees = autres.filter((action) => !action.revealed).length;

    // Filtre « guerre » : guerres liées aux actions révélées. Une valeur gardée qui n'y figure plus est ignorée.
    const guerresDesActions = new Map(autres.filter((action) => action.guerre).map((action) => [action.guerre.id, action.guerre]));
    const optionsGuerres = [
        ["toutes", "Toutes les guerres"],
        ...[...guerresDesActions.values()].sort((a, b) => (a.title || "").localeCompare(b.title || "")).map((guerre) => [String(guerre.id), guerre.title]),
    ];
    const guerreFiltre = optionsGuerres.some(([value]) => value === filtres.guerre) ? filtres.guerre : "toutes";
    const affichees = filtrerActions(autres, filtres, guerreFiltre);

    const optionsAuteur = [
        // Un groupe par civilisation pour les personnages (les siens en tête), puis les civilisations et religions dirigées
        ...optionsPersonnages(auteurs.personnages, user, (fiche) => `personnage:${fiche.personnage.id}`)
            .map((option) => ({ ...option, groupe: option.groupe.startsWith("Mes personnages") ? option.groupe : `Personnages · ${option.groupe}` })),
        ...auteurs.civilisations.map((c) => ({ value: `civilisation:${c.id}`, label: c.title, groupe: "Civilisations dirigées" })),
        ...auteurs.religions.map((r) => ({ value: `religion:${r.id}`, label: r.title, groupe: "Religions dirigées" })),
    ];

    const fields = [
        {
            name: "auteur", label: "Au nom de", type: "select", required: true, options: optionsAuteur,
            empty: "Créez d'abord un personnage, ou dirigez une civilisation ou une religion.",
        },
        { name: "title", label: "Titre", type: "text", required: true, placeholder: "Ex. Piège sur la route du Gué" },
        { name: "content", label: "L'action", type: "textarea", required: true, placeholder: "Ce qui est décidé, où, quand, par qui : tout ce qui devra être prouvé à la révélation." },
        {
            name: "piege", label: "Nature", type: "radio", required: true,
            options: [{ value: "non", label: "Action" }, { value: "oui", label: "Piège mortel" }],
            help: (values) => values.piege === "oui"
                ? "Le piège ne tuera que si un modérateur RP le valide après sa révélation ; sinon il ne fait que blesser. Cela ne se déclare qu'au dépôt."
                : "Un piège qui doit pouvoir tuer se déclare maintenant : il ne peut plus l'être après coup.",
        },
        {
            name: "guerre_id", label: "Guerre liée", type: "select", placeholder: "Aucune",
            options: guerres.map((guerre) => ({ value: guerre.id, label: guerre.title })).sort((a, b) => a.label.localeCompare(b.label)),
            empty: "Aucune guerre en cours.",
            help: "Facultatif. La guerre n'est indiquée qu'à la révélation.",
        },
        {
            name: "reveal_at", label: "Révélation automatique", type: "datetime-local",
            help: "Facultatif. Sans date, l'action reste scellée jusqu'à ce que vous la révéliez.",
        },
    ];

    const optionsProposant = parties.filter((partie) => partie.gere).map(optionPartie);
    const champsPacte = [
        {
            name: "auteur", label: "Au nom de", type: "select", required: true, options: optionsProposant,
            empty: "Dirigez d'abord une civilisation, un commerce, ou la civilisation chef de file d'une alliance.",
        },
        {
            name: "partie", label: "Avec", type: "select", required: true,
            options: (values) => parties.filter((partie) => `${partie.type}:${partie.id}` !== values.auteur).map(optionPartie),
            empty: "Aucune autre civilisation, alliance ou commerce.",
            help: "Ses dirigeants recevront la proposition : ils pourront la signer telle quelle ou la refuser.",
        },
        { name: "title", label: "Titre", type: "text", required: true, placeholder: "Ex. Pacte de non-agression du Gué" },
        { name: "content", label: "Les termes du pacte", type: "textarea", required: true, placeholder: "Ce que chaque partie s'engage à faire ou à ne pas faire, pour combien de temps, en échange de quoi." },
        {
            name: "guerre_id", label: "Guerre liée", type: "select", placeholder: "Aucune",
            options: guerres.map((guerre) => ({ value: guerre.id, label: guerre.title })).sort((a, b) => a.label.localeCompare(b.label)),
            empty: "Aucune guerre en cours.",
            help: "Facultatif. La guerre n'est indiquée qu'à la révélation.",
        },
        {
            name: "reveal_at", label: "Révélation automatique", type: "datetime-local",
            help: "Facultatif. Sans date, le pacte reste scellé jusqu'à ce que l'une des parties le révèle.",
        },
    ];

    const proposer = async (values) => {
        const [entity_type, entity_id] = String(values.auteur || "").split(":");
        const [partie_type, partie_id] = String(values.partie || "").split(":");
        const data = await createPacte({
            entity_type,
            entity_id: Number(entity_id),
            partie_type,
            partie_id: Number(partie_id),
            title: values.title,
            content: values.content,
            guerre_id: values.guerre_id ? Number(values.guerre_id) : null,
            reveal_at: values.reveal_at || null,
        });
        await Swal.fire({
            icon: "success",
            title: `Pacte ${data.action.code} proposé`,
            text: `${data.action.pacte.partie.title} doit maintenant le signer. Son texte ne peut plus changer ; vous pouvez le retirer tant qu'il n'est pas signé.`,
        });
        recharger();
    };

    const repondre = async (action, request, confirmation, succes) => {
        const answer = await Swal.fire({ icon: "question", showCancelButton: true, cancelButtonText: "Annuler", ...confirmation });
        if (!answer.isConfirmed) return;
        try {
            await request(answer.value?.trim?.() || null);
            await Swal.fire({ icon: "success", title: succes });
            recharger();
        } catch (error) {
            alerteErreur("Action impossible", error);
        }
    };

    const signer = (action) => repondre(action, () => signerPacte(action.id), {
        title: `Signer le pacte ${action.code} ?`,
        text: `Au nom de ${action.pacte.partie.title}. Le pacte sera scellé dans le registre ; chacune des deux parties pourra le révéler.`,
        confirmButtonText: "Signer",
    }, `${action.code} est signé et scellé`);

    const refuser = (action) => repondre(action, (motif) => refuserPacte(action.id, motif), {
        title: `Refuser le pacte ${action.code} ?`,
        text: "Le pacte ne sera jamais scellé. Motif facultatif, vu des deux parties seulement :",
        input: "textarea",
        inputPlaceholder: "Ex. les termes ne conviennent pas au conseil",
        confirmButtonText: "Refuser",
    }, `${action.code} est refusé`);

    const retirer = (action) => repondre(action, () => retirerPacte(action.id), {
        title: `Retirer la proposition ${action.code} ?`,
        text: `${action.pacte.partie.title} ne pourra plus la signer.`,
        confirmButtonText: "Retirer",
    }, "La proposition est retirée");

    const sceller = async (values) => {
        const [entity_type, entity_id] = String(values.auteur || "").split(":");
        const data = await createAction({
            entity_type,
            entity_id: Number(entity_id),
            title: values.title,
            content: values.content,
            guerre_id: values.guerre_id ? Number(values.guerre_id) : null,
            reveal_at: values.reveal_at || null,
            piege: values.piege === "oui",
        });
        await Swal.fire({
            icon: "success",
            title: `Action ${data.action.code} scellée`,
            text: `Horodatée le ${new Date(data.action.created_at).toLocaleString("fr-FR")}. Elle ne peut plus être modifiée ni supprimée.`,
        });
        recharger();
    };

    // Clic avant la fin du chargement des auteurs, guerres et parties : la modale s'ouvrira ensuite. Ouverte trop tôt, elle
    // serait recréée, donc refermée, par le changement de sa key (connexion lente)
    const enAttente = useRef(null);
    const ouvrir = (modalId) => {
        if (pret) showModalID(modalId);
        else enAttente.current = modalId;
    };
    useEffect(() => {
        if (!pret || !enAttente.current) return;
        showModalID(enAttente.current);
        enAttente.current = null;
    }, [pret]);
    const ouvrirDepot = () => requireLogin(() => ouvrir(CREATE_MODAL_ID), "sceller une action");
    const ouvrirPacte = () => requireLogin(() => ouvrir(PACTE_MODAL_ID), "proposer un pacte");

    // Formulaire ouvert d'emblée quand on arrive d'une page de guerre (après le chargement des auteurs et des guerres,
    // sinon la modale serait recréée, donc refermée, par le changement de sa key)
    useEffect(() => {
        if (!demandeDepot) return;
        if (!user) ouvrirDepot();
        else if (pret) showModalID(CREATE_MODAL_ID);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [demandeDepot, pret]);

    useEffect(() => {
        if (!demandePacte) return;
        if (!user) ouvrirPacte();
        else if (pret) showModalID(PACTE_MODAL_ID);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [demandePacte, pret]);

    const cartePerso = (action) => (
        <ActionCard
            key={action.id}
            action={action}
            onReveler={action.revealed || (action.pacte && action.pacte.statut !== "signe") ? null : () => reveler(action, true)}
            onSigner={action.peut_signer ? () => signer(action) : null}
            onRefuser={action.peut_signer ? () => refuser(action) : null}
            onRetirer={action.peut_retirer ? () => retirer(action) : null}
        />
    );

    const lire = async (action) => {
        const answer = await Swal.fire({
            icon: "warning",
            title: "Lecture tracée",
            text: `Votre lecture de ${action.code} sera enregistrée : son auteur la verra aussitôt, et tout le monde à sa révélation.`,
            showCancelButton: true,
            confirmButtonText: "Lire quand même",
            cancelButtonText: "Annuler",
        });
        if (!answer.isConfirmed) return;
        try {
            const data = await lireAction(action.id);
            setLuesParMoi((prev) => ({ ...prev, [action.id]: data.action }));
        } catch (error) {
            alerteErreur("Lecture impossible", error);
        }
    };

    const reveler = async (action, estAuteur) => {
        let motif = null;
        if (estAuteur) {
            const answer = await Swal.fire({
                icon: "warning",
                title: `Révéler ${action.code} ?`,
                text: "Son contenu, son auteur et les lectures tracées deviennent publics, définitivement.",
                showCancelButton: true,
                confirmButtonText: "Révéler",
                cancelButtonText: "Annuler",
            });
            if (!answer.isConfirmed) return;
        } else {
            const answer = await Swal.fire({
                icon: "warning",
                title: `Révéler ${action.code} en tant que modérateur RP`,
                text: "Le motif sera publié avec l'action.",
                input: "textarea",
                inputPlaceholder: "Ex. litige sur l'assassinat de la nuit du 3 octobre",
                inputValidator: (value) => (!value?.trim() ? "Le motif est obligatoire." : null),
                showCancelButton: true,
                confirmButtonText: "Révéler",
                cancelButtonText: "Annuler",
            });
            if (!answer.isConfirmed) return;
            motif = answer.value.trim();
        }
        try {
            const data = await revelerAction(action.id, motif);
            await Swal.fire({ icon: "success", title: `${data.action.code} est révélée`, text: "Elle figure désormais en entier dans le registre public." });
            setLuesParMoi((prev) => ({ ...prev, [action.id]: data.action }));
            recharger();
        } catch (error) {
            alerteErreur("Révélation impossible", error);
        }
    };

    return (
        <>
            <Navbar active="actions" />
            <main className="container mx-auto p-4">
                <div className="flex flex-col items-center justify-center gap-2">
                    <GrimoireHero
                        icon="fa-solid fa-user-secret"
                        title="Les actions secrètes"
                        description="Un piège, un complot, une marche de nuit : consignez votre action avant de la jouer. Scellée à l'heure réelle, elle prouvera à sa révélation qu'elle avait été décidée avant, et non après coup."
                        topRight={
                            <div className="flex flex-col gap-2">
                                <button onClick={ouvrirDepot} aria-label="Sceller une action" className="flex flex-nowrap justify-end gap-2 items-center h-full bg-base-200 hover:bg-base-300 text-base-content rounded-3xl tooltip tooltip-left" data-tip="Sceller une action" style={{ padding: '0.75rem 0.75rem 0.75rem 1.25rem', cursor: 'pointer' }}>
                                    <span className="flex">Action</span>
                                    <FontAwesomeIcon icon="fas fa-plus" />
                                </button>
                                <button onClick={ouvrirPacte} aria-label="Proposer un pacte" className="flex flex-nowrap justify-end gap-2 items-center h-full bg-base-200 hover:bg-base-300 text-base-content rounded-3xl tooltip tooltip-left" data-tip="Proposer un pacte secret" style={{ padding: '0.75rem 0.75rem 0.75rem 1.25rem', cursor: 'pointer' }}>
                                    <span className="flex">Pacte</span>
                                    <FontAwesomeIcon icon="fa-solid fa-handshake" />
                                </button>
                            </div>
                        }
                    />
                    {/* <DynamicNavbar active_id="actions" /> */}

                    <ol className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 w-full my-2">
                        {ETAPES.map((etape, index) => (
                            <li key={etape.titre} className="flex gap-3 bg-base-200 rounded-2xl p-4">
                                <span className="flex items-center justify-center w-10 h-10 shrink-0 rounded-xl bg-secondary text-secondary-content">
                                    <FontAwesomeIcon icon={etape.icon} />
                                </span>
                                <span>
                                    <strong>{index + 1}. {etape.titre}</strong>
                                    <span className="block text-sm opacity-80">{etape.texte}</span>
                                </span>
                            </li>
                        ))}
                    </ol>

                    {aSigner.length > 0 && (
                        <>
                            <TitleH2 text="Pactes à signer" icon="fa-solid fa-signature" aide="pacte" />
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 w-full items-start">
                                {aSigner.map(cartePerso)}
                            </div>
                        </>
                    )}

                    {mesAutres.length > 0 && (
                        <>
                            <TitleH2 text="Mes actions et pactes" icon="fa-solid fa-feather-pointed" />
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 w-full items-start">
                                {mesAutres.map(cartePerso)}
                            </div>
                        </>
                    )}

                    <TitleH2 text="Registre public" icon="fa-solid fa-book-open" aide="action" />
                    {registre === null ? (
                        <div className="flex justify-center py-8 w-full"><span className="loading loading-spinner loading-lg"></span></div>
                    ) : autres.length === 0 ? (
                        <EtatVide
                            icon="fa-solid fa-user-secret"
                            texte={mesActions.length ? "Aucune autre action n'a encore été scellée." : "Aucune action n'a encore été scellée."}
                            aide="Préparez un coup en secret : scellez-le maintenant, révélez-le quand il aura été joué."
                            action={{ label: "Sceller une action", icon: "fa-solid fa-plus", onClick: ouvrirDepot }}
                        />
                    ) : (
                        <>
                            <p className="text-sm opacity-70 px-1 w-full">
                                {autres.length} action{autres.length > 1 ? "s" : ""}, dont {scellees} encore scellée{scellees > 1 ? "s" : ""}. Le contenu, l'auteur et la guerre liée d'une action scellée restent cachés.
                            </p>
                            <BarreFiltres
                                filtres={{ ...filtres, guerre: guerreFiltre }}
                                defauts={FILTRES_DEFAUT}
                                onChange={changerFiltres}
                                recherche={{ placeholder: "Code, titre, auteur, guerre…", label: "Rechercher une action" }}
                                selects={[
                                    { name: "etat", label: "État", options: ETATS, className: "sm:w-44" },
                                    { name: "nature", label: "Nature", options: NATURES, className: "sm:w-52" },
                                    { name: "guerre", label: "Guerre liée", options: optionsGuerres, className: "sm:w-48" },
                                    { name: "tri", label: "Trier", options: TRI_LIBELLES, className: "sm:w-52" },
                                ]}
                            />
                            {affichees.length === 0 ? (
                                <EtatVide
                                    icon="fa-solid fa-magnifying-glass"
                                    texte="Aucune action ne correspond à vos filtres."
                                    action={{ label: "Effacer les filtres", icon: "fa-solid fa-xmark", onClick: () => changerFiltres(FILTRES_DEFAUT) }}
                                />
                            ) : (
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 w-full items-start">
                                    {affichees.map((action) => (
                                        <ActionCard
                                            key={action.id}
                                            action={action}
                                            onLire={moderateur && !action.revealed && action.content === undefined ? () => lire(action) : null}
                                            onReveler={moderateur && !action.revealed ? () => reveler(action, false) : null}
                                        />
                                    ))}
                                </div>
                            )}
                        </>
                    )}

                    {user ? (
                        <FormModal
                            key={`${optionsAuteur.length}-${guerres.length}-${guerreDemandee}`}
                            initialValues={guerreDemandee ? { guerre_id: guerreDemandee, piege: "non" } : { piege: "non" }}
                            id={CREATE_MODAL_ID}
                            title="Sceller une action"
                            intro="Une fois scellée, l'action ne peut plus être modifiée ni supprimée. Les administrateurs et modérateurs RP peuvent la lire ; chaque lecture sera rendue publique à sa révélation."
                            fields={fields}
                            submitLabel="Sceller"
                            submitIcon="fas fa-envelope-circle-check"
                            onSubmit={sceller}
                        />
                    ) : null}
                    {user ? (
                        <FormModal
                            key={`pacte-${parties.length}-${guerres.length}-${partieDemandee}`}
                            initialValues={partieDemandee ? { partie: partieDemandee } : {}}
                            id={PACTE_MODAL_ID}
                            title="Proposer un pacte secret"
                            intro="Le texte est figé dès la proposition : l'autre partie le signe tel quel ou le refuse. Signé, le pacte est scellé dans le registre (sans dire entre qui) ; chacune des deux parties peut le révéler."
                            fields={champsPacte}
                            submitLabel="Proposer"
                            submitIcon="fa-solid fa-handshake"
                            onSubmit={proposer}
                        />
                    ) : null}
                </div>
            </main>
        </>
    );
}
