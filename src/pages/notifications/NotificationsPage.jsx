import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import Navbar from "@/components/layout/Navbar";
import EtatVide from "@/components/ui/EtatVide";
import TitleH1 from "@/components/ui/TitleH1";
import TitleH2 from "@/components/ui/TitleH2";
import { choisirCanaux, getAbonnements, getPreferencesNotifications, nePlusSuivreFiche, retirerAppareil } from "@/services/api";
import { abonnementActuel, activerAppareil, oublierAppareil, pushPossible } from "@/services/push";
import { getSessionUser } from "@/services/session";
import { alerteErreur } from "@/utils/alerteErreur";

// ===== Réglages des notifications =====
// Où arrive chaque famille (site, Discord, téléphone), les appareils abonnés, et les fiches suivies (bouton « Suivre » des
// fiches, utils/useSuivi.js). Shard-API envoi_notifications.py et abonnements.py.
const CANAUX = [["site", "Site", "fa-solid fa-bell"], ["discord", "Discord", "fa-brands fa-discord"], ["telephone", "Appareils", "fa-solid fa-mobile-screen"]];
const TYPES = {
    civilisation: ["Civilisation", "fa-solid fa-flag"], religion: ["Religion", "fa-solid fa-cross"], commerce: ["Commerce", "fa-solid fa-shop"],
    alliance: ["Alliance", "fa-solid fa-handshake"], maison: ["Maison", "fa-solid fa-chess-king"], guerre: ["Guerre", "fa-solid fa-shield-halved"],
};

export default function NotificationsPage() {
    const user = getSessionUser();
    const connecte = Boolean(user);
    const [prefs, setPrefs] = useState(null);
    const [suivis, setSuivis] = useState(null);
    const [endpoint, setEndpoint] = useState(null);
    const [occupe, setOccupe] = useState(false);
    const [erreur, setErreur] = useState(false);

    useEffect(() => {
        if (!connecte) return;
        getPreferencesNotifications().then(setPrefs).catch(() => setErreur(true));
        getAbonnements().then(setSuivis).catch(() => setSuivis([]));
        abonnementActuel().then((abonnement) => setEndpoint(abonnement?.endpoint ?? null));
    }, [connecte]);

    const basculer = async (famille, canal, valeur) => {
        const avant = prefs;
        setPrefs({ ...prefs, familles: prefs.familles.map((f) => (f.famille === famille ? { ...f, [canal]: valeur } : f)) });
        try {
            await choisirCanaux(famille, { [canal]: valeur });
        } catch (error) {
            setPrefs(avant);
            alerteErreur("Réglage non enregistré", error);
        }
    };
    const activer = async () => {
        setOccupe(true);
        try {
            const appareils = await activerAppareil(prefs.cle_publique);
            setPrefs((p) => ({ ...p, appareils }));
            setEndpoint((await abonnementActuel())?.endpoint ?? null);
        } catch (error) {
            alerteErreur("Activation impossible", error);
        } finally {
            setOccupe(false);
        }
    };
    const retirer = async (appareil) => {
        try {
            const appareils = await retirerAppareil(appareil.id);
            if (appareil.endpoint === endpoint) {
                await oublierAppareil();
                setEndpoint(null);
            }
            setPrefs((p) => ({ ...p, appareils }));
        } catch (error) {
            alerteErreur("Retrait impossible", error);
        }
    };
    const oublier = async (fiche) => {
        try {
            await nePlusSuivreFiche(fiche.type, fiche.id);
            setSuivis((liste) => liste.filter((f) => f.type !== fiche.type || f.id !== fiche.id));
        } catch (error) {
            alerteErreur("Action impossible", error);
        }
    };

    const actif = prefs?.appareils.some((a) => a.endpoint === endpoint);

    return (
        <>
            <Navbar active="notifications" />
            <main className="container mx-auto px-4 pb-10">
                <div className="flex flex-col gap-3 w-full max-w-3xl mx-auto">
                    <TitleH1 text="Mes notifications" icon="fas fa-bell" />
                    {!connecte ? <EtatVide icon="fa-solid fa-bell" texte="Connectez-vous pour régler vos notifications." action={{ label: "Se connecter", href: "/login" }} />
                        : erreur ? <EtatVide icon="fa-solid fa-triangle-exclamation" texte="Vos réglages n'ont pas pu être chargés." action={{ label: "Recharger la page", onClick: () => window.location.reload() }} />
                            : !prefs ? <div className="flex justify-center py-8"><span className="loading loading-dots" aria-label="Chargement"></span></div> : (
                                <>
                                    <section id="canaux" className="flex flex-col gap-2">
                                        <TitleH2 text="Ce que je reçois, et où" icon="fas fa-sliders" />
                                        <table className="table table-fixed">
                                            <thead>
                                                <tr>
                                                    <th className="px-1">Notifications</th>
                                                    {CANAUX.map(([canal, label, icone]) => (
                                                        <th key={canal} className="w-16 sm:w-28 px-1 text-center"><span className="flex flex-col items-center gap-1 text-xs sm:text-sm"><FontAwesomeIcon icon={icone} />{label}</span></th>
                                                    ))}
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {prefs.familles.map((f) => (
                                                    <tr key={f.famille} data-famille={f.famille}>
                                                        <th scope="row" className="px-1 font-normal"><span className="font-semibold">{f.label}</span><span className="block text-sm opacity-70">{f.aide}</span></th>
                                                        {CANAUX.map(([canal, label]) => (
                                                            <td key={canal} className="px-1 text-center">
                                                                <input type="checkbox" className="toggle toggle-sm toggle-primary" aria-label={`${f.label} : ${label}`} checked={f[canal]} onChange={(e) => basculer(f.famille, canal, e.target.checked)} />
                                                            </td>
                                                        ))}
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                        <p className="text-sm opacity-80">
                                            {prefs.discord_lie ? "Discord : le bot vous écrit en message privé. Autorisez les messages des membres du serveur dans vos réglages Discord."
                                                : <>Discord : <a href="/profil" className="link">liez d'abord votre compte Discord</a> pour recevoir ces messages en privé.</>}
                                        </p>
                                    </section>

                                    <section id="appareils" className="flex flex-col gap-2">
                                        <TitleH2 text="Mes appareils" icon="fas fa-mobile-screen" />
                                        <p className="text-sm opacity-80">Un téléphone ou un ordinateur abonné reçoit vos notifications même quand le site est fermé.</p>
                                        {prefs.appareils.length ? (
                                            <ul className="flex flex-col">
                                                {prefs.appareils.map((appareil) => (
                                                    <li key={appareil.id} className="flex items-center gap-3 ligne-fiche py-2">
                                                        <span className="flex-1 min-w-0 break-words">{appareil.nom}{appareil.endpoint === endpoint ? <span className="badge badge-sm badge-success ml-2">Cet appareil</span> : null}</span>
                                                        <button type="button" className="btn btn-sm btn-ghost bg-base-200" onClick={() => retirer(appareil)} aria-label={`Retirer ${appareil.nom}`}>Retirer</button>
                                                    </li>
                                                ))}
                                            </ul>
                                        ) : null}
                                        {actif ? null : pushPossible() ? (
                                            <button type="button" className="btn btn-primary self-start" disabled={occupe} onClick={activer}>
                                                {occupe ? <span className="loading loading-spinner loading-sm"></span> : <FontAwesomeIcon icon="fa-solid fa-bell" />}Activer sur cet appareil
                                            </button>
                                        ) : <p className="text-sm">Ce navigateur ne le permet pas. Sur iPhone, <a href="/aides" className="link">installez d'abord le site</a> sur l'écran d'accueil, puis revenez ici depuis l'application.</p>}
                                    </section>

                                    <section id="suivis" className="flex flex-col gap-2">
                                        <TitleH2 text="Fiches suivies" icon="fas fa-star" />
                                        {!suivis?.length ? <EtatVide icon="fa-solid fa-bell" texte="Vous ne suivez aucune fiche." aide="Sur la fiche d'une civilisation, d'une religion, d'un commerce, d'une alliance, d'une guerre ou d'une maison, « Suivre » vous prévient de ce qui lui arrive." /> : (
                                            <ul className="flex flex-col">
                                                {suivis.map((fiche) => (
                                                    <li key={`${fiche.type}-${fiche.id}`} className="flex items-center gap-3 ligne-fiche py-2">
                                                        <FontAwesomeIcon icon={TYPES[fiche.type][1]} className="w-5 opacity-70" />
                                                        <span className="flex-1 min-w-0 break-words"><a href={fiche.lien} className="link link-hover font-semibold">{fiche.title}</a><span className="text-sm opacity-70"> · {TYPES[fiche.type][0]}</span></span>
                                                        <button type="button" className="btn btn-sm btn-ghost bg-base-200" aria-label={`Ne plus suivre ${fiche.title}`} onClick={() => oublier(fiche)}>Ne plus suivre</button>
                                                    </li>
                                                ))}
                                            </ul>
                                        )}
                                    </section>
                                </>
                            )}
                </div>
            </main>
        </>
    );
}
