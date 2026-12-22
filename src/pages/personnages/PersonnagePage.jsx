import { salonServeur } from '@/config/salons';
import { useState, useEffect } from "react";
import { usePageTitle } from "@/utils/pageTitle";
import { useOngletsFiche } from "@/utils/useOngletsFiche";
import { useParams, useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { alerte } from "@/utils/alerte";

import Navbar from "@/components/layout/Navbar";
import Skeleton from "@/components/ui/Skeleton";
import TitleH1 from "@/components/ui/TitleH1";
import EnTeteFiche from "@/components/ui/EnTeteFiche";
import BlasonMaison from "@/components/personnages/BlasonMaison";
import Onglets, { PanneauOnglet } from "@/components/ui/Onglets";
import TitleH2 from "@/components/ui/TitleH2";
import Stat from "@/components/ui/Stat";
import InfoLine from "@/components/ui/InfoLine";
import MarkdownTextEditor from "@/components/ui/MarkdownTextEditor";
import DescriptionLongue from "@/components/ui/DescriptionLongue";
import PersonnageAvatar from "@/components/personnages/PersonnageAvatar";
import SkinViewer3D from "@/components/personnages/SkinViewer3D";
import FormModal from "@/components/modals/FormModal";

import { showModalID } from "@/utils/showModal";
import { formatDate, runAction } from "@/utils/conflits";
import { EMPTY_LIEUX, EMPTY_REFERENTIEL, PERSONNAGE_STATUTS, enregistrerPersonnage, loadLieux, loadReferentiel, minecraftBody, minecraftSkin, personnageFormFields, personnageInitialValues, skinFichierUrl, villeHref } from "@/utils/personnages";
import { getSessionUser } from "@/services/session";
import { couleurFiche } from "@/utils/couleurFiche";
import { apiRequest, getPersonnageById, getPostesPersonnage } from "@/services/api";
import LivresLiesSection from "@/components/bibliotheque/LivresLiesSection";
import HistoriqueSection from "@/components/ui/HistoriqueSection";
import FamilleSection from "@/components/personnages/FamilleSection";

const EDIT_MODAL_ID = "personnage-edit-modal";

// Onglets de la fiche, comme celles des civilisations et des villes ; la colonne de droite reste visible sur tous
const PREFIXE_ONGLETS = "personnage";
const ONGLETS = [
    { id: "presentation", text: "Présentation", icon: "fa-solid fa-scroll" },
    { id: "famille", text: "Famille", icon: "fa-solid fa-sitemap" },
    { id: "messages", text: "Messages signés", icon: "fa-solid fa-feather" },
    { id: "bibliotheque", text: "Bibliothèque", icon: "fa-solid fa-book" },
    { id: "historique", text: "Historique", icon: "fa-solid fa-clock-rotate-left" },
];

export default function PersonnagePage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const user = getSessionUser();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [reloadKey, setReloadKey] = useState(0);
    const [lieux, setLieux] = useState(EMPTY_LIEUX);
    const [referentiel, setReferentiel] = useState(EMPTY_REFERENTIEL);
    // Rôles : postes de gouvernement qu'il occupe (civilisations et villes)
    const [roles, setRoles] = useState([]);

    const [onglet, ouvrirOnglet] = useOngletsFiche(ONGLETS, PREFIXE_ONGLETS, id);
    usePageTitle(data?.personnage?.name);

    useEffect(() => {
        getPersonnageById(id)
            .then(setData)
            .catch((error) => {
                console.error("Error fetching personnage:", error);
                setData(null);
            })
            .finally(() => setLoading(false));
    }, [id, reloadKey]);

    useEffect(() => {
        getPostesPersonnage(id).then((liste) => setRoles(Array.isArray(liste) ? liste : [])).catch(() => setRoles([]));
    }, [id, reloadKey]);

    const personnage = data?.personnage;
    const canManage = Boolean(user && personnage && (user.is_admin || user.id === personnage.user_id));

    // Lieux, espèces et classes du formulaire : seulement pour qui peut modifier
    useEffect(() => {
        if (!canManage) return;
        loadLieux().then(setLieux);
        loadReferentiel().then(setReferentiel);
    }, [canManage]);

    const reload = () => setReloadKey((key) => key + 1);

    const messages = data?.messages ?? [];
    const journaux = new Set(messages.map((message) => message.journal?.id).filter(Boolean));
    const statut = PERSONNAGE_STATUTS[personnage?.status] ?? PERSONNAGE_STATUTS.vivant;
    const { joueur, civilisation, ville, quartier, espece, classe, religion, maison } = data ?? {};
    const couleur = couleurFiche(maison?.couleur, personnage?.id);

    const FctModify = [
        { id: 1, title: "Modifier", icon: "fas fa-pen", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: canManage, function: () => showModalID(EDIT_MODAL_ID) },
        {
            id: 2, title: "Supprimer", icon: "fas fa-trash", class: "bg-base-200 hover:bg-base-300 text-error", connected: true, authorisation: canManage,
            function: async () => {
                const result = await runAction(() => apiRequest("DELETE", `/personnages/delete/${id}`), {
                    confirm: { title: "Supprimer ce personnage ?", text: "Sa fiche disparaît et ses messages de journaux ne seront plus signés de son nom. Les messages eux-mêmes restent dans les journaux.", button: "Supprimer" },
                });
                if (result) navigate("/personnages");
            },
        },
    ];

    const unlink = async (message) => {
        const result = await runAction(() => apiRequest("DELETE", `/personnages/messages/${message.id}`), {
            confirm: { title: "Retirer ce message ?", text: `Il restera dans le journal, mais ne sera plus signé par ${personnage.name}.`, button: "Retirer" },
        });
        if (result) reload();
    };

    const saveEdit = async (values) => {
        const { data, avertissement } = await enregistrerPersonnage(values, personnage);
        alerte({ icon: avertissement ? "warning" : "success", title: avertissement ? "Fichier refusé" : "Succès", text: avertissement ?? data?.text ?? "Le personnage a été mis à jour" });
        reload();
    };


    const btnReturn = { text: "Retour aux personnages", icon: "fas fa-arrow-left", class: "btn-ghost bg-base-200 hover:bg-base-300", link: "/personnages" };

    const naissance = formatDate(personnage?.date_naissance);
    const deces = formatDate(personnage?.date_deces);

    const BodyHTML = personnage ? (
        <>
            {/* En-tête aux couleurs de sa maison : le portrait, et le blason de la maison accroché dessous */}
            <EnTeteFiche
                couleur={couleur}
                embleme={
                    <span className="relative shrink-0">
                        <span className="block rounded-full border-[3px] border-[#17131f]"><PersonnageAvatar personnage={personnage} size="xl" /></span>
                        {maison ? (
                            <a href={`/maison/${maison.id}`} aria-label={`Maison ${maison.title}`} className="absolute -right-4 -bottom-2">
                                <BlasonMaison maison={maison} size="md" />
                            </a>
                        ) : null}
                    </span>
                }
                surtitre={["Personnage", maison ? `maison ${maison.title}` : null, civilisation?.title].filter(Boolean).join(" · ")}
                titre={personnage.name}
                infos={
                    <>
                        <span className={`badge ${statut.badge}`}>{statut.label}</span>
                        {personnage.grade ? <InfoLine icon="fa-solid fa-medal"><span className="font-semibold">{personnage.grade}</span></InfoLine> : null}
                        <InfoLine icon="fa-solid fa-user">
                            {joueur ? <>Joué par <a href={`/profil/${joueur.id}`} className="link link-hover font-semibold">{joueur.full_name || joueur.username}</a></> : "Joueur inconnu"}
                        </InfoLine>
                    </>
                }
                fonctions={FctModify}
                ariane={[{ label: "Personnages", href: "/personnages" }, { label: personnage.name }]}
            />

            {/* Corps en deux colonnes (charte « Chancellerie ») : les onglets à gauche, les chiffres clés et les informations
                courtes à droite. Sur téléphone, la colonne de droite passe au-dessus des onglets. */}
            <div className="fiche grid grid-cols-1 lg:grid-cols-3 gap-x-10 w-full items-start">
                <div className="lg:col-span-2 flex flex-col gap-2 min-w-0 mt-4">
                    <Onglets onglets={ONGLETS} actif={onglet} onChange={ouvrirOnglet} label={`Fiche de ${personnage.name}`} prefixe={PREFIXE_ONGLETS} variante="lignes" />

                    <PanneauOnglet prefixe={PREFIXE_ONGLETS} id="presentation" actif={onglet} className="flex flex-col gap-2">
                        <section className="flex flex-col gap-2">
                            <TitleH2 text="Introduction" icon="fas fa-pen-nib" />
                            <MarkdownTextEditor value={personnage.description || "Aucune histoire n'a encore été écrite."} />
                        </section>

                        <TitleH2 text="Description" icon="fas fa-book" />
                        <DescriptionLongue type="personnage" id={personnage.id} auth={canManage} />

                        {personnage.minecraft_uuid || skinFichierUrl(personnage) ? (
                            <section className="flex flex-col gap-2">
                                <TitleH2 text="Skin" icon="fas fa-shirt" />
                                <div className="flex flex-row flex-wrap items-end gap-4">
                                    {/* Rendu 3D ; sans WebGL ou si la texture refuse de se charger, l'ancien rendu 2D */}
                                    <SkinViewer3D
                                        key={personnage.minecraft_uuid || skinFichierUrl(personnage)}
                                        skinUrl={personnage.minecraft_uuid ? minecraftSkin(personnage.minecraft_uuid) : skinFichierUrl(personnage)}
                                        nom={personnage.name}
                                        repli={personnage.minecraft_uuid ? (
                                            <img src={minecraftBody(personnage.minecraft_uuid, 120)} alt={`Skin Minecraft de ${personnage.name}`} loading="lazy" className="h-48 w-auto" style={{ imageRendering: "pixelated" }} />
                                        ) : null}
                                    />
                                    {skinFichierUrl(personnage) ? (
                                        <a href={skinFichierUrl(personnage)} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-1 link link-hover">
                                            <img src={skinFichierUrl(personnage)} alt={`Fichier de skin de ${personnage.name}`} loading="lazy" className="w-32 h-32 bg-base-100 rounded-xl object-contain" style={{ imageRendering: "pixelated" }} />
                                            <span className="text-sm">Ouvrir le fichier de skin</span>
                                        </a>
                                    ) : null}
                                </div>
                            </section>
                        ) : null}
                    </PanneauOnglet>

                    <PanneauOnglet prefixe={PREFIXE_ONGLETS} id="famille" actif={onglet} className="flex flex-col gap-2" vide="Aucun parent connu.">
                        <FamilleSection key={personnage.id} personnage={personnage} canManage={canManage} />
                    </PanneauOnglet>

                    <PanneauOnglet prefixe={PREFIXE_ONGLETS} id="messages" actif={onglet} className="flex flex-col gap-2">
                        <TitleH2 text="Messages signés" icon="fas fa-feather" />
                        {messages.length === 0 ? (
                            <div role="note" className="flex flex-row items-start gap-3 w-full bg-base-200 rounded-2xl p-3 sm:p-4">
                                <FontAwesomeIcon icon="fa-solid fa-circle-info" className="text-info text-xl shrink-0 mt-0.5" />
                                <p className="flex-1">
                                    {canManage
                                        ? "Dans un journal ou un salon du serveur de la bibliothèque, utilisez « Associer à un personnage » sous vos messages pour les signer du nom de ce personnage. Votre compte Discord doit être lié depuis votre profil."
                                        : "Aucun message n'est encore signé par ce personnage."}
                                </p>
                            </div>
                        ) : (
                            <ul className="flex flex-col w-full">
                                {messages.map((message) => (
                                    <li key={message.id} className="flex flex-col gap-2 ligne-fiche">
                                        <div className="flex flex-row flex-wrap items-center gap-x-3 gap-y-1">
                                            {message.journal ? (
                                                <a href={`/bibliotheque/journal/${message.journal.id}`} className="flex flex-row items-center gap-2 font-bold link link-hover min-w-0">
                                                    <FontAwesomeIcon icon="fa-solid fa-newspaper" className="opacity-70" />
                                                    <span className="break-words">{message.journal.title}</span>
                                                </a>
                                            ) : message.salon ? (
                                                // Message d'un salon du serveur (taverne, rumeurs) ou d'un fil du forum de la diplomatie
                                                <a href={message.salon.href} className="flex flex-row items-center gap-2 font-bold link link-hover min-w-0">
                                                    <FontAwesomeIcon icon={salonServeur(message.salon.cle).icon} className="opacity-70" />
                                                    <span className="break-words">{message.salon.fil_title ? `${message.salon.label} · ${message.salon.fil_title}` : message.salon.label}</span>
                                                </a>
                                            ) : <span className="font-bold opacity-70">Journal supprimé</span>}
                                            {message.message_timestamp ? <span className="text-sm opacity-60">{formatDate(message.message_timestamp)}</span> : null}
                                            {canManage ? (
                                                <button type="button" className="btn btn-xs btn-ghost bg-base-100 text-error ml-auto" onClick={() => unlink(message)}>Retirer</button>
                                            ) : null}
                                        </div>
                                        {message.excerpt ? <p className="whitespace-pre-wrap break-words leading-relaxed">{message.excerpt}</p> : null}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </PanneauOnglet>

                    <PanneauOnglet prefixe={PREFIXE_ONGLETS} id="bibliotheque" actif={onglet} className="flex flex-col gap-2" vide="Aucun livre ni journal ne lui est encore lié.">
                        <LivresLiesSection type="personnage" id={personnage.id} />
                        <LivresLiesSection type="personnage" id={personnage.id} support="journal" />
                    </PanneauOnglet>

                    <PanneauOnglet prefixe={PREFIXE_ONGLETS} id="historique" actif={onglet} className="flex flex-col gap-2" vide="L'historique d'une fiche privée est réservé à ses membres.">
                        <HistoriqueSection type="personnage" id={personnage.id} cle={personnage} deplie />
                    </PanneauOnglet>
                </div>
                <aside aria-label="En bref" className="flex flex-col gap-2 min-w-0 order-first lg:order-none">
                    <div className="flex flex-col gap-2 mt-4 lg:mt-7">
                        <div className="grid grid-cols-2 gap-2 bg-base-200 rounded-3xl p-2">
                            <a href="#messages" className="rounded-2xl hover:ring-2 hover:ring-primary" title="Ses messages signés">
                                <Stat icon="fa-solid fa-feather" label={messages.length > 1 ? "Messages signés" : "Message signé"} value={messages.length} />
                            </a>
                            <Stat icon="fa-solid fa-newspaper" label={journaux.size > 1 ? "Journaux" : "Journal"} value={journaux.size} />
                        </div>
                    </div>

                    <TitleH2 text="Identité" icon="fas fa-id-card" />
                    <div className="flex flex-col gap-1 px-1">
                        <InfoLine icon="fa-solid fa-dna">
                            Espèce : {espece?.title ?? "non précisée"} · Classe : {classe?.title ?? "non précisée"}
                        </InfoLine>
                        <InfoLine icon="fa-solid fa-cake-candles">
                            {naissance ? `Né le ${naissance}` : "Date de naissance inconnue"}
                            {deces && personnage.status !== "vivant" ? ` · Mort le ${deces}` : ""}
                        </InfoLine>
                        <InfoLine icon="fa-solid fa-house">
                            {civilisation || ville || quartier ? (
                                <>
                                    Réside à{" "}
                                    {quartier ? <><a href={`/quartier/${quartier.id}`} className="link link-hover">{quartier.title}</a>, </> : null}
                                    {ville ? <a href={villeHref(ville)} className="link link-hover">{ville.title}</a> : null}
                                    {civilisation ? <>{ville ? " (" : ""}<a href={`/civilisation/${civilisation.id}`} className="link link-hover">{civilisation.title}</a>{ville ? ")" : ""}</> : null}
                                </>
                            ) : "Sans résidence connue"}
                        </InfoLine>
                        {roles.length > 0 ? (
                            <InfoLine icon="fa-solid fa-crown">
                                {roles.length > 1 ? "Rôles" : "Rôle"} :{" "}
                                {roles.map((role, index) => (
                                    <span key={role.id}>
                                        {index > 0 ? " · " : ""}
                                        <strong>{role.title}</strong> (<a href={role.lieu.lien} className="link link-hover">{role.lieu.title}</a>)
                                        {role.is_representant ? <span className="badge badge-xs badge-secondary ml-1 align-middle">Représentant</span> : null}
                                    </span>
                                ))}
                            </InfoLine>
                        ) : null}
                        <InfoLine icon="fa-solid fa-hands-praying">
                            {religion ? <>Foi : <a href={`/religion/${religion.id}`} className="link link-hover">{religion.title}</a></> : "Sans religion déclarée"}
                        </InfoLine>
                    </div>
                </aside>
            </div>
        </>
    ) : null;

    return (
        <>
            <Navbar active="personnages" />
            <main className="container mx-auto p-4">
                <div className="flex flex-col items-center justify-center gap-2">
                    {loading ? (
                        <Skeleton />
                    ) : !personnage ? (
                        <>
                            <TitleH1 text="Personnage introuvable" icon="fas fa-masks-theater" btn={btnReturn} />
                            <p>Ce personnage n'existe pas ou a été supprimé.</p>
                        </>
                    ) : BodyHTML}

                    {personnage && canManage ? (
                        <FormModal
                            // Repart des valeurs enregistrées (portrait et skin envoyés compris) une fois la fiche rechargée
                            key={`edit-${personnage.id}-${personnage.updated_at}-${personnage.image_fichier}-${personnage.skin_fichier}`}
                            id={EDIT_MODAL_ID}
                            title="Modifier le personnage"
                            fields={personnageFormFields(lieux, referentiel, personnage)}
                            initialValues={personnageInitialValues(personnage)}
                            submitLabel="Enregistrer"
                            onSubmit={saveEdit}
                        />
                    ) : null}
                </div>
            </main>
        </>
    );
}
