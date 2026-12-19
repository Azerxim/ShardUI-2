import { useState } from "react";
import { alerte } from "@/utils/alerte";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { getApiURL } from "@/services/api";
import { messageErreur } from "@/utils/alerteErreur";
import Fenetre from "@/components/ui/Fenetre";
import ChampInfluence from "@/components/civilisations/ChampInfluence";

// Modifie l'influence d'une religion dans une ville, ou dans un quartier avec scope="quartier".
// Ouverte par showModalID(id). Une erreur de l'API s'affiche dans la fenêtre, qui reste ouverte.
export default function VilleReligionEditModal({
  id,
  ville_id, // identifiant du lieu : une ville, ou un quartier avec scope="quartier"
  religion,
  scope = "ville",
  onSubmit = () => { },
}) {
  // Saisie en cours ; null = valeur actuelle de la religion (suit les mises à jour de la page)
  const [draft, setDraft] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [occupe, setOccupe] = useState(false);
  const influence = draft ?? religion?.influence ?? 0;
  const apiURL = getApiURL();

  const close = () => document.getElementById(id)?.close();

  const resetForm = () => {
    setDraft(null);
    setErreur(null);
  };

  const saveData = async (event) => {
    event.preventDefault();
    setOccupe(true);
    setErreur(null);
    try {
      const response = await fetch(`${apiURL}/religions/${scope}/${ville_id}/update/influence`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({ ReligionID: religion.id, influence }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.religion) {
        throw new Error(data.erreur || data.text || (typeof data.detail === "string" ? data.detail : null) || "Erreur API lors de la mise à jour de la religion.");
      }
      close();
      alerte({ icon: "success", title: "Succès", text: "Influence mise à jour avec succès." });
      onSubmit(data);
    } catch (error) {
      setErreur(`Modification impossible : ${messageErreur(error)}`);
    } finally {
      setOccupe(false);
    }
  };

  return (
    <Fenetre
      id={id}
      titre={religion?.title ? `Influence : ${religion.title}` : "Modifier la religion"}
      icone="fa-solid fa-place-of-worship"
      taille="petite"
      erreur={erreur}
      onFermer={resetForm}
      onSubmit={saveData}
      pied={(
        <>
          <button type="button" className="btn btn-ghost" onClick={close}>Annuler</button>
          <button type="submit" className="btn btn-primary gap-2" disabled={occupe}>
            {occupe ? <span className="loading loading-spinner loading-sm"></span> : <FontAwesomeIcon icon="fa-solid fa-check" />}
            Enregistrer
          </button>
        </>
      )}
    >
      <ChampInfluence
        value={influence}
        onChange={setDraft}
        aide={`Part de la population ${scope === "quartier" ? "du quartier" : "de la ville"} qui suit cette religion.`}
      />
    </Fenetre>
  );
}
