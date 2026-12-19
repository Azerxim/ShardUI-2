import { useEffect, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

import Aide from '@/components/aide/Aide';
import { getMesGuerres, getMesVotes, getTableauModeration } from '@/services/api';
import { getSessionUser } from '@/services/session';

// Ce qui attend le joueur connecté, affiché sur l'accueil et le profil :
// appels aux armes à accepter, votes à donner, déclarations de guerre en attente de validation, et pour les modérateurs RP les
// décisions du tableau de bord (/moderation : guerres, fermes, pièges).
// Rien n'est affiché sans session ni quand tout est à jour.
export default function ActionsEnAttente({ className = '' }) {
    const [user] = useState(getSessionUser);
    const [mine, setMine] = useState(null);
    // Modérateurs : décisions qu'ils peuvent prendre ({ guerres, fermes, pieges }), hors leurs propres demandes
    const [moderation, setModeration] = useState(null);
    // Scrutins où il reste une voix à donner (personnage votant, ou représentant d'une civilisation ou d'une ville)
    const [votes, setVotes] = useState([]);

    useEffect(() => {
        if (!user) return;
        let annule = false;
        getMesGuerres()
            .then((data) => { if (!annule) setMine(data); })
            .catch(() => { });
        getMesVotes()
            .then((data) => { if (!annule && Array.isArray(data)) setVotes(data); })
            .catch(() => { });
        // Demandé pour tout joueur connecté : le rôle de modérateur stocké dans le navigateur peut dater d'avant
        // sa nomination ; l'API refuse simplement les autres (erreur ignorée)
        getTableauModeration()
            .then((data) => {
                if (annule || !data?.a_traiter) return;
                const { guerres, fermes, pieges, occupations = [], monuments = [] } = data.a_traiter;
                setModeration({ guerres: guerres.length, fermes: fermes.length, pieges: pieges.length, occupations: occupations.length, monuments: monuments.length });
            })
            .catch(() => { });
        return () => { annule = true; };
    }, [user]);

    const appels = mine?.appels?.length || 0;
    const enAttente = mine?.mes_guerres?.length || 0;
    const aValider = mine?.a_valider?.length || 0;
    const decisions = moderation ? moderation.guerres + moderation.fermes + moderation.pieges + moderation.occupations + moderation.monuments : 0;
    if (!appels && !enAttente && !decisions && !votes.length) return null;

    const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
    return (
        <section aria-label="À traiter" className={`flex flex-col gap-2 w-full ${className}`}>
            {appels > 0 && (
                <div role="alert" className="alert alert-error alert-soft rounded-2xl">
                    <FontAwesomeIcon icon="fa-solid fa-bullhorn" />
                    <span className="flex items-center gap-2">
                        {appels > 1 ? `${appels} appels aux armes attendent` : "Un appel aux armes attend"} votre réponse.
                        <Aide terme="appel" />
                    </span>
                    <a href="/guerres" className="btn btn-sm">Répondre</a>
                </div>
            )}
            {votes.length > 0 && (
                <div role="alert" className="alert alert-info alert-soft rounded-2xl">
                    <FontAwesomeIcon icon="fa-solid fa-check-to-slot" />
                    <span className="flex flex-col gap-1">
                        <span>{votes.length > 1 ? `${votes.length} scrutins attendent` : 'Un scrutin attend'} votre vote :</span>
                        <span className="text-sm opacity-80">{votes.map((scrutin) => scrutin.title).join(' · ')}</span>
                    </span>
                    <a href={votes.length > 1 ? '/elections#en-cours' : `/election/${votes[0].id}`} className="btn btn-sm">Voter</a>
                </div>
            )}
            {decisions > 0 && (
                <div role="alert" className="alert alert-warning alert-soft rounded-2xl">
                    <FontAwesomeIcon icon="fa-solid fa-gavel" />
                    <span className="flex flex-col gap-1">
                        <span>{decisions > 1 ? `${decisions} décisions attendent` : 'Une décision attend'} la modération RP :</span>
                        <span className="text-sm opacity-80">
                            {[
                                moderation.guerres && pluriel(moderation.guerres, 'déclaration') + ' de guerre',
                                moderation.fermes && pluriel(moderation.fermes, 'ferme'),
                                moderation.pieges && pluriel(moderation.pieges, 'piège'),
                                moderation.occupations && pluriel(moderation.occupations, 'reprise') + ' contestée' + (moderation.occupations > 1 ? 's' : ''),
                                moderation.monuments && pluriel(moderation.monuments, 'monument') + ' proposé' + (moderation.monuments > 1 ? 's' : ''),
                            ].filter(Boolean).join(' · ')}
                        </span>
                    </span>
                    <a href="/moderation" className="btn btn-sm">Tableau de bord</a>
                </div>
            )}
            {enAttente > 0 && aValider === 0 && (
                <div role="status" className="alert alert-info alert-soft rounded-2xl">
                    <FontAwesomeIcon icon="fa-solid fa-hourglass-half" />
                    <span className="flex items-center gap-2">
                        {enAttente > 1 ? `Vos ${enAttente} déclarations de guerre attendent` : "Votre déclaration de guerre attend"} la validation d'un modérateur RP.
                        <Aide terme="moderateur" />
                    </span>
                    <a href="/guerres" className="btn btn-sm btn-ghost">Voir</a>
                </div>
            )}
        </section>
    );
}
