import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

import FormModal from '@/components/modals/FormModal';
import { getSessionUser } from '@/services/session';
import { SIGNATURE_MODAL_ID } from '@/utils/signaturesPersonnages';
import { optionsPersonnages } from '@/utils/personnages';

// ===== Signer ses messages du nom d'un personnage (journaux et salons du serveur) =====
// signatures : résultat de useSignatures (utils/signaturesPersonnages.js) ; lieu : « ce journal », « ce salon »…

// Invitation à lier son compte Discord, pour un joueur connecté qui ne l'a pas fait
export function InvitationDiscord({ signatures, lieu, visible = true }) {
  const { userId, platformsChecked, myDiscordUid } = signatures;
  if (!visible || !userId || !platformsChecked || myDiscordUid) return null;
  return (
    <div role="note" className="flex flex-col sm:flex-row sm:items-center gap-3 w-full bg-base-200 rounded-2xl p-3 sm:p-4">
      <FontAwesomeIcon icon="fa-solid fa-masks-theater" className="text-info text-xl shrink-0" />
      <p className="flex-1">Vous avez écrit dans {lieu} ? Liez votre compte Discord pour signer vos messages du nom de vos personnages.</p>
      <a href="/profil" className="btn btn-sm btn-primary self-start sm:self-auto">Lier mon compte Discord</a>
    </div>
  );
}

// Choix du personnage qui signe le message
export function SignatureModal({ signatures, lieu }) {
  const { myDiscordUid, myPersonnages, linkRequest, submitLink } = signatures;
  if (!myDiscordUid) return null;
  return (
    <FormModal
      key={`link-${linkRequest?.count ?? 0}`}
      id={SIGNATURE_MODAL_ID}
      title="Associer à un personnage"
      intro={`Le message apparaîtra au nom du personnage choisi dans ${lieu} et sur sa fiche.`}
      fields={[{
        name: "personnage_id", label: "Personnage", type: "select", required: true,
        // Par civilisation, ses propres personnages en tête (un administrateur voit aussi ceux des autres)
        options: optionsPersonnages(myPersonnages, getSessionUser()),
        empty: "Vous n'avez encore aucun personnage : créez-en un depuis la page Personnages ou votre profil.",
      }]}
      initialValues={{
        personnage_id: linkRequest?.link ? String(linkRequest.link.personnage.id) : myPersonnages.length === 1 ? String(myPersonnages[0].personnage.id) : "",
      }}
      submitLabel="Associer"
      submitIcon="fas fa-masks-theater"
      onSubmit={submitLink}
    />
  );
}
