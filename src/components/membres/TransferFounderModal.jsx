import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { alerte } from "@/utils/alerte";
import { getUserById, getUsers, transferFounderCivilisation, transferFounderReligion, transferFounderCommerce } from "@/services/api";
import { messageErreur } from "@/utils/alerteErreur";
import { confirmer } from "@/utils/fenetres";
import Fenetre from "@/components/ui/Fenetre";
import Choix from "@/components/ui/Choix";

// label : "Transférer …", of : "fondateur …", to : "ajouté …", pronoun : "de … transférer"
const ENTITIES = {
  civilisation: { label: "la civilisation", of: "de la civilisation", to: "à la civilisation", pronoun: "la", transfer: transferFounderCivilisation },
  religion: { label: "la religion", of: "de la religion", to: "à la religion", pronoun: "la", transfer: transferFounderReligion },
  commerce: { label: "le commerce", of: "du commerce", to: "au commerce", pronoun: "le", transfer: transferFounderCommerce },
};

const ROLES = [
  { value: "Admin", label: "Admin", aide: "Garde la gestion, sans pouvoir transférer.", icone: "fa-solid fa-user-shield" },
  { value: "Membre", label: "Membre", aide: "Reste membre, sans droit de gestion.", icone: "fa-solid fa-user" },
];

// Transfert du rôle de fondateur d'une civilisation, d'une religion ou d'un commerce à un autre utilisateur.
// Réservé au fondateur actuel ou à un administrateur du site (vérifié par l'API). Ouverte par showModalID(id) ;
// la confirmation s'ouvre par-dessus la fenêtre, et une erreur de l'API s'affiche dans la fenêtre.
export default function TransferFounderModal({ id, entity = "civilisation", entityId, members = [], onTransfer = () => { } }) {
  const { label, of, to, pronoun, transfer } = ENTITIES[entity];
  const [users, setUsers] = useState([]);
  const [userId, setUserId] = useState("");
  const [formerRole, setFormerRole] = useState("Admin");
  const [erreur, setErreur] = useState(null);
  const [occupe, setOccupe] = useState(false);

  // La liste de tous les utilisateurs est réservée aux administrateurs du site : pour un fondateur, les membres
  const membresIds = members.map((member) => member.user_id).join(",");
  useEffect(() => {
    getUsers()
      .then(setUsers)
      .catch(() => Promise.all(membresIds.split(",").filter(Boolean).map((uid) => getUserById(uid).catch(() => null)))
        .then((liste) => setUsers(liste.filter(Boolean))));
  }, [membresIds]);

  const founder = members.find((member) => member.role === "Fondateur");
  const candidates = users.filter((user) => user.id !== founder?.user_id);
  const nameOf = (user) => user?.full_name || user?.username || "Utilisateur inconnu";
  const roleOf = (uid) => members.find((member) => member.user_id === uid)?.role;

  const close = () => document.getElementById(id)?.close();

  const resetForm = () => {
    setUserId("");
    setFormerRole("Admin");
    setErreur(null);
  };

  const saveData = async (event) => {
    event.preventDefault();
    const target = users.find((user) => String(user.id) === userId);
    if (!target) return;

    const ok = await confirmer({
      titre: `Transférer ${label} ?`,
      texte: `${nameOf(target)} deviendra fondateur ${of}.${founder ? ` L'actuel fondateur deviendra ${formerRole}.` : ""}`,
      valider: "Transférer",
      icone: "fa-solid fa-arrow-right-arrow-left",
    });
    if (!ok) return;

    setOccupe(true);
    setErreur(null);
    try {
      const data = await transfer(entityId, target.id, formerRole);
      close();
      alerte({ icon: "success", title: "Succès", text: `${nameOf(target)} est maintenant fondateur ${of}.` });
      onTransfer(data.members || []);
    } catch (error) {
      setErreur(`Transfert impossible : ${messageErreur(error)}`);
    } finally {
      setOccupe(false);
    }
  };

  return (
    <Fenetre
      id={id}
      titre={`Transférer ${label}`}
      icone="fa-solid fa-arrow-right-arrow-left"
      erreur={erreur}
      onFermer={resetForm}
      onSubmit={saveData}
      pied={(
        <>
          <button type="button" className="btn btn-ghost" onClick={close}>Annuler</button>
          <button type="submit" className="btn btn-warning gap-2" disabled={!userId || occupe}>
            {occupe ? <span className="loading loading-spinner loading-sm"></span> : <FontAwesomeIcon icon="fa-solid fa-arrow-right-arrow-left" />}
            Transférer
          </button>
        </>
      )}
    >
      <div role="note" className="alert alert-warning alert-soft">
        <FontAwesomeIcon icon="fa-solid fa-triangle-exclamation" />
        <span>
          Le nouveau fondateur obtiendra tous les droits sur {label}, dont celui de {pronoun} transférer à nouveau.
        </span>
      </div>

      <fieldset className="fieldset">
        <legend className="fieldset-legend">Nouveau fondateur *</legend>
        <Choix
          label="Nouveau fondateur"
          champ="nouveau_fondateur"
          forme="liste"
          options={candidates.map((user) => ({
            value: user.id,
            label: nameOf(user),
            icone: "fa-solid fa-user",
            detail: roleOf(user.id) ?? "non membre",
          }))}
          value={userId}
          required
          onChange={setUserId}
        />
        <p className="label whitespace-normal">Un utilisateur qui n'est pas membre sera ajouté {to}.</p>
      </fieldset>

      {founder ? (
        <fieldset className="fieldset">
          <legend className="fieldset-legend">Nouveau rôle de l'actuel fondateur</legend>
          <Choix label="Nouveau rôle de l'actuel fondateur" champ="ancien_role" options={ROLES} value={formerRole} required onChange={setFormerRole} />
        </fieldset>
      ) : null}
    </Fenetre>
  );
}
