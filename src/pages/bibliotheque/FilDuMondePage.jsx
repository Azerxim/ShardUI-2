import { Fragment, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

import Navbar from '@/components/layout/Navbar';
import GrimoireHero from '@/components/layout/GrimoireHero';
import EtatVide from '@/components/ui/EtatVide';
import DynamicIcon from '@/components/ui/DynamicIcon';
import { MessageGroup } from '@/components/bibliotheque/MessagesDiscord';
import { CATEGORIES_JOURNAUX, categorieJournal } from '@/config/journaux';
import { GROUP_DELAY_MS, dayKey, formatDay } from '@/utils/messagesDiscord';
import { usePageTitle } from '@/utils/pageTitle';
import { getFilDuMonde } from '@/services/api';

// ===== Le fil du monde =====
// Messages de tous les journaux que le visiteur peut lire, du plus récent au plus ancien (Shard-API
// services/fil_du_monde.py). Filtres dans l'adresse (?categorie=monde&civilisation=3&personnage=12), à partager.
// « Charger plus » demande à l'API de lire plus loin dans chaque journal (profondeur).
const PAS = 25;

// Groupes : messages qui se suivent d'un même auteur (et même personnage) dans un même journal ; chaque groupe se lit
// dans l'ordre où il a été écrit, les groupes du plus récent au plus ancien
function grouper(messages) {
    const groupes = [];
    for (const message of messages) {
        const groupe = groupes[groupes.length - 1];
        const precedent = groupe?.[0];
        if (precedent && precedent.journal.id === message.journal.id && precedent.author?.id === message.author?.id
            && (precedent.personnage?.id ?? null) === (message.personnage?.id ?? null)
            && new Date(precedent.timestamp) - new Date(message.timestamp) < GROUP_DELAY_MS) {
            groupe.unshift(message);
        } else {
            groupes.push([message]);
        }
    }
    return groupes;
}

export default function FilDuMondePage() {
    usePageTitle('Le fil du monde');
    const [params, setParams] = useSearchParams();
    const categorie = params.get('categorie') || '';
    const civilisation = params.get('civilisation') || '';
    const personnage = params.get('personnage') || '';
    const [profondeur, setProfondeur] = useState(PAS);
    const [donnees, setDonnees] = useState(null);
    const [chargement, setChargement] = useState(true);
    const [erreur, setErreur] = useState(null);

    useEffect(() => {
        let annule = false;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setChargement(true);
        getFilDuMonde({ profondeur, categorie, civilisation, personnage })
            .then((data) => { if (!annule) { setDonnees(data); setErreur(null); } })
            .catch((e) => { if (!annule) setErreur(e.message || "Le fil du monde n'a pas pu être lu."); })
            .finally(() => { if (!annule) setChargement(false); });
        return () => { annule = true; };
    }, [profondeur, categorie, civilisation, personnage]);

    const filtrer = (cle, valeur) => {
        const suivants = new URLSearchParams(params);
        if (valeur) suivants.set(cle, valeur);
        else suivants.delete(cle);
        setParams(suivants, { replace: true });
        setProfondeur(PAS);
    };

    const messages = useMemo(() => donnees?.messages ?? [], [donnees]);
    const groupes = useMemo(() => grouper(messages), [messages]);
    // Signatures : même forme que sur la page d'un journal (message → personnage)
    const liens = useMemo(() => new Map(messages.filter((m) => m.personnage).map((m) => [String(m.id), { personnage: m.personnage }])), [messages]);
    const choix = donnees?.choix ?? { categories: [], civilisations: [], personnages: [] };
    // « Monde » en tête, puis l'ordre des catégories du site
    const categories = Object.keys(CATEGORIES_JOURNAUX).filter((cle) => choix.categories.includes(cle) || cle === categorie);
    const filtre = Boolean(categorie || civilisation || personnage);

    return (
        <>
            <Navbar active="bibliotheque" />
            <main className="container mx-auto p-4">
                <div className="flex flex-col items-center justify-center gap-3">
                    <GrimoireHero
                        icon="fa-solid fa-newspaper"
                        title="Le fil du monde"
                        description="Tous les journaux du serveur en un seul fil, comme une gazette : les derniers messages d'abord."
                    />

                    <div className="flex flex-col gap-2 w-full" data-testid="filtres-fil">
                        <div role="group" aria-label="Catégories" className="flex flex-row flex-wrap gap-2">
                            <button type="button" aria-pressed={!categorie} onClick={() => filtrer('categorie', '')} className={`btn btn-sm rounded-3xl ${!categorie ? 'btn-secondary' : 'btn-ghost bg-base-200'}`}>
                                Tous les journaux
                            </button>
                            {categories.map((cle) => (
                                <button key={cle} type="button" aria-pressed={categorie === cle} onClick={() => filtrer('categorie', categorie === cle ? '' : cle)} className={`btn btn-sm rounded-3xl gap-2 ${categorie === cle ? 'btn-secondary' : 'btn-ghost bg-base-200'}`}>
                                    <FontAwesomeIcon icon={categorieJournal(cle).icon} />
                                    {categorieJournal(cle).label}
                                </button>
                            ))}
                        </div>
                        <div className="flex flex-row flex-wrap gap-2">
                            <label className="flex items-center gap-2 text-sm">
                                <FontAwesomeIcon icon="fa-solid fa-flag" className="opacity-70" />
                                <select className="select select-sm select-bordered" aria-label="Civilisation liée" value={civilisation} onChange={(e) => filtrer('civilisation', e.target.value)}>
                                    <option value="">Toutes les civilisations</option>
                                    {choix.civilisations.map((civ) => <option key={civ.id} value={civ.id}>{civ.title}</option>)}
                                </select>
                            </label>
                            <label className="flex items-center gap-2 text-sm">
                                <FontAwesomeIcon icon="fa-solid fa-masks-theater" className="opacity-70" />
                                <select className="select select-sm select-bordered" aria-label="Personnage signataire" value={personnage} onChange={(e) => filtrer('personnage', e.target.value)}>
                                    <option value="">Tous les personnages</option>
                                    {choix.personnages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                                </select>
                            </label>
                            {filtre ? (
                                <button type="button" className="btn btn-sm btn-ghost" onClick={() => { setParams(new URLSearchParams(), { replace: true }); setProfondeur(PAS); }}>
                                    <FontAwesomeIcon icon="fa-solid fa-xmark" />
                                    Effacer les filtres
                                </button>
                            ) : null}
                        </div>
                    </div>

                    {donnees?.indisponibles?.length ? (
                        <div role="status" className="alert alert-warning w-full text-sm">
                            <FontAwesomeIcon icon="fa-solid fa-triangle-exclamation" />
                            <span>Discord n'a pas pu être lu pour : {donnees.indisponibles.map((j) => j.title).join(', ')}. Ces journaux manquent au fil.</span>
                        </div>
                    ) : null}

                    {erreur ? (
                        <EtatVide icon="fa-solid fa-triangle-exclamation" texte={erreur} />
                    ) : donnees === null ? (
                        <div className="flex justify-center py-6 w-full"><span className="loading loading-spinner loading-lg"></span></div>
                    ) : groupes.length === 0 ? (
                        <EtatVide
                            icon="fa-solid fa-newspaper"
                            texte={filtre ? "Aucun message pour ces filtres." : "Aucun message dans les journaux pour l'instant."}
                            aide={filtre ? "Essayez une autre catégorie, une autre civilisation ou un autre personnage." : null}
                        />
                    ) : (
                        <div className="flex flex-col w-full" data-testid="fil-du-monde">
                            {groupes.map((groupe, index) => {
                                const premier = groupe[0];
                                const journal = premier.journal;
                                const nouveauJour = index === 0 || dayKey(groupe[groupe.length - 1].timestamp) !== dayKey(groupes[index - 1][groupes[index - 1].length - 1].timestamp);
                                return (
                                    <Fragment key={`${journal.id}-${premier.id}`}>
                                        {nouveauJour ? <div className="divider my-1 text-sm opacity-70 first-letter:uppercase">{formatDay(groupe[groupe.length - 1].timestamp)}</div> : null}
                                        <article className="flex flex-col gap-1" data-testid="fil-groupe">
                                            <a href={`/bibliotheque/journal/${journal.id}#message-${premier.id}`} className="flex items-center gap-2 text-xs opacity-80 link link-hover w-fit ml-1">
                                                <DynamicIcon icon={journal.cover_icon || categorieJournal(journal.categorie).icon} fallback="fa-solid fa-newspaper" />
                                                <span className="font-semibold">{journal.title}</span>
                                                <span>· {categorieJournal(journal.categorie).label}</span>
                                            </a>
                                            <MessageGroup group={groupe} links={liens} myDiscordUid={null} onLink={() => { }} onUnlink={() => { }} />
                                        </article>
                                    </Fragment>
                                );
                            })}
                        </div>
                    )}

                    {donnees?.plus_anciens ? (
                        <button type="button" className="btn btn-ghost bg-base-200" disabled={chargement} onClick={() => setProfondeur((p) => p + PAS)}>
                            {chargement ? <span className="loading loading-spinner loading-sm"></span> : <FontAwesomeIcon icon="fa-solid fa-angles-down" />}
                            Charger plus
                        </button>
                    ) : null}
                </div>
            </main>
        </>
    );
}
