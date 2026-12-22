import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import { getModerateurs } from "@/services/api";

// Équipe de modération RP, publique (Shard-API /users/moderateurs) : à qui s'adresser pour une guerre à valider,
// une ferme, un piège, une civilisation inactive… Modérateurs RP d'abord, puis administrateurs (mêmes pouvoirs) ;
// profils masqués exclus par l'API.

const nom = (user) => user.full_name || user.username;

function Avatar({ user }) {
    return user.image_url ? (
        <img src={user.image_url} alt="" className="w-12 h-12 rounded-full object-cover shrink-0" loading="lazy" />
    ) : (
        <span className="flex items-center justify-center w-12 h-12 rounded-full bg-base-300 font-bold text-lg shrink-0" aria-hidden="true">
            {nom(user).charAt(0).toUpperCase()}
        </span>
    );
}

function Membre({ user }) {
    const contenu = (
        <>
            <Avatar user={user} />
            <span className="flex flex-col min-w-0">
                <span className="font-bold break-words">{nom(user)}</span>
                {user.full_name && user.full_name !== user.username ? <span className="text-sm opacity-70 break-words">@{user.username}</span> : null}
                <span className="flex flex-wrap gap-1 mt-1">
                    {user.is_moderateur ? <span className="badge badge-sm badge-secondary">Modérateur RP</span> : null}
                    {user.is_admin ? <span className="badge badge-sm badge-primary">Administrateur</span> : null}
                </span>
            </span>
        </>
    );
    return (
        <li>
            <a href={`/profil/${user.id}`} className="flex items-center gap-3 p-3 rounded-2xl bg-base-200 hover:bg-base-300 transition-colors min-w-0" aria-label={`Profil de ${nom(user)}`}>
                {contenu}
            </a>
        </li>
    );
}

export default function ListeModerateurs() {
    // null : chargement ; false : liste indisponible
    const [equipe, setEquipe] = useState(null);

    useEffect(() => {
        let annule = false;
        getModerateurs()
            .then((liste) => { if (!annule) setEquipe(Array.isArray(liste) ? liste : false); })
            .catch(() => { if (!annule) setEquipe(false); });
        return () => { annule = true; };
    }, []);

    if (equipe === null) return <p className="text-sm opacity-70 px-1" role="status">Chargement de l'équipe de modération…</p>;
    if (equipe === false) return <p className="text-sm opacity-80 px-1" role="status">La liste des modérateurs est indisponible pour le moment.</p>;

    const moderateurs = equipe.filter((user) => user.is_moderateur);
    const administrateurs = equipe.filter((user) => !user.is_moderateur);
    const groupes = [
        { id: "moderateurs-rp", titre: "Modérateurs RP", icon: "fa-solid fa-scale-balanced", liste: moderateurs, vide: "Aucun modérateur RP n'est nommé pour l'instant : adressez-vous aux administrateurs." },
        { id: "moderateurs-admins", titre: "Administrateurs", icon: "fa-solid fa-crown", liste: administrateurs, vide: null, aide: "Ils ont aussi les pouvoirs des modérateurs RP." },
    ].filter((groupe) => groupe.liste.length > 0 || groupe.vide);

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2 bg-base-200 rounded-3xl p-5 shadow-md">
                <h3 className="flex items-center gap-3 font-bold text-lg">
                    <FontAwesomeIcon icon="fa-solid fa-circle-info" className="text-secondary" />
                    Leur rôle
                </h3>
                <p className="text-sm opacity-90">
                    Ils valident les déclarations de guerre et les fermes, jugent les pièges des actions secrètes, déclarent les bâtiments des Ouvrages Tempérance
                    et peuvent rendre une civilisation inactive (ou la réactiver). Pour toute question sur le RP, contactez l'un d'eux sur Discord ou en jeu.
                </p>
            </div>
            {groupes.map((groupe) => (
                <section key={groupe.id} id={groupe.id} aria-labelledby={`${groupe.id}-titre`} className="flex flex-col gap-2 scroll-mt-24">
                    <h3 id={`${groupe.id}-titre`} className="flex items-center gap-2 font-bold text-lg px-1">
                        <FontAwesomeIcon icon={groupe.icon} className="text-secondary" />
                        {groupe.titre}
                        <span className="badge badge-ghost badge-sm">{groupe.liste.length}</span>
                    </h3>
                    {groupe.aide ? <p className="text-sm opacity-70 px-1">{groupe.aide}</p> : null}
                    {groupe.liste.length === 0 ? (
                        <p className="text-sm opacity-80 px-1">{groupe.vide}</p>
                    ) : (
                        <ul className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                            {groupe.liste.map((user) => <Membre key={user.id} user={user} />)}
                        </ul>
                    )}
                </section>
            ))}
        </div>
    );
}
