import { useEffect, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { alerte } from '@/utils/alerte';

import FormModal from '@/components/modals/FormModal';
import { ajouterCoauteur, getCoauteurs, retirerCoauteur } from '@/services/api';
import { getSessionUser } from '@/services/session';
import { runAction } from '@/utils/conflits';
import { showModalID } from '@/utils/showModal';

// ===== Co-auteurs d'un livre ou d'un journal =====
// Shard-API services/coauteurs.py : un co-auteur modifie l'écrit comme son auteur (informations, chapitres, liens), mais
// ne le supprime pas et ne choisit pas les autres co-auteurs. L'auteur (ou un administrateur : gestion) ajoute un compte
// par son nom d'utilisateur, sans accord préalable : le co-auteur est prévenu et peut se retirer lui-même.
// onCoauteurs(liste) : à chaque chargement (la page en déduit les droits du visiteur).

const NOMS = { livre: 'le livre', journal: 'le journal' };

export default function CoauteursSection({ ecrit, support = 'livre', gestion = false, onCoauteurs = () => { } }) {
    const MODAL_ID = `${support}-coauteur-modal`;
    const user = getSessionUser();
    const [coauteurs, setCoauteurs] = useState([]);
    const [edition, setEdition] = useState(0);

    const charger = () => getCoauteurs(support, ecrit.id)
        .then((data) => {
            const liste = Array.isArray(data) ? data : [];
            setCoauteurs(liste);
            onCoauteurs(liste);
        })
        .catch(() => setCoauteurs([]));

    useEffect(() => {
        charger();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ecrit.id, support]);

    useEffect(() => { if (edition) showModalID(MODAL_ID); }, [edition, MODAL_ID]);

    const ajouter = async (values) => {
        const data = await ajouterCoauteur(support, ecrit.id, values.username.trim());
        alerte({ icon: 'success', title: 'Co-auteur ajouté', text: data?.text ?? "C'est fait." });
        charger();
    };

    const retirer = async (coauteur) => {
        const soiMeme = coauteur.user_id === user?.id;
        const result = await runAction(() => retirerCoauteur(coauteur.id), {
            confirm: soiMeme
                ? { title: `Ne plus être co-auteur de « ${ecrit.title} » ?`, text: `Vous ne pourrez plus modifier ${NOMS[support]}, sauf si son auteur vous ajoute de nouveau.`, button: 'Me retirer' }
                : { title: `Retirer ${coauteur.username} ?`, text: `${coauteur.username} ne pourra plus modifier ${NOMS[support]}.`, button: 'Retirer' },
        });
        if (!result) return;
        if (soiMeme) window.location.reload();
        else charger();
    };

    if (coauteurs.length === 0 && !gestion) return null;

    return (
        <div className="flex flex-row flex-wrap items-center gap-2 w-full" data-testid="coauteurs">
            <span className="flex items-center gap-2 font-bold">
                <FontAwesomeIcon icon="fa-solid fa-feather-pointed" />
                {coauteurs.length > 1 ? 'Co-auteurs' : 'Co-auteur'}
            </span>
            {coauteurs.length === 0 && <span className="text-sm opacity-70">aucun pour l'instant</span>}
            {coauteurs.map((coauteur) => {
                const retirable = gestion || coauteur.user_id === user?.id;
                return (
                    <span key={coauteur.id} className="flex items-center gap-1 bg-base-100 rounded-3xl pl-3 pr-1 py-1 text-sm">
                        <a href={`/profil/${coauteur.user_id}`} className="link link-hover font-semibold">{coauteur.full_name || coauteur.username}</a>
                        {retirable ? (
                            <button
                                type="button"
                                className="btn btn-xs btn-ghost btn-circle"
                                aria-label={coauteur.user_id === user?.id ? 'Ne plus être co-auteur' : `Retirer ${coauteur.username}`}
                                title={coauteur.user_id === user?.id ? 'Ne plus être co-auteur' : 'Retirer'}
                                onClick={() => retirer(coauteur)}
                            >
                                <FontAwesomeIcon icon={coauteur.user_id === user?.id ? 'fa-solid fa-right-from-bracket' : 'fa-solid fa-xmark'} />
                            </button>
                        ) : <span className="w-1" />}
                    </span>
                );
            })}
            {gestion && (
                <button type="button" className="btn btn-sm btn-ghost bg-base-100 rounded-3xl" onClick={() => setEdition((n) => n + 1)}>
                    <FontAwesomeIcon icon="fa-solid fa-user-plus" />
                    Ajouter
                </button>
            )}
            {gestion && edition > 0 ? (
                <FormModal
                    key={`${MODAL_ID}-${edition}`}
                    id={MODAL_ID}
                    title={`Co-auteur de « ${ecrit.title} »`}
                    intro={`Un co-auteur peut modifier ${NOMS[support]}${support === 'livre' ? ', écrire et réordonner ses chapitres' : ''} et le lier, comme vous ; il ne peut ni le supprimer ni choisir d'autres co-auteurs. Il sera prévenu par une notification et pourra se retirer.`}
                    fields={[{ name: 'username', label: "Nom d'utilisateur sur le site", type: 'text', required: true, placeholder: 'ex. : scribe_du_nord', help: "Son nom de compte, affiché après # sur son profil (pas le nom d'un personnage)." }]}
                    initialValues={{ username: '' }}
                    submitLabel="Ajouter"
                    submitIcon="fas fa-user-plus"
                    onSubmit={ajouter}
                />
            ) : null}
        </div>
    );
}
