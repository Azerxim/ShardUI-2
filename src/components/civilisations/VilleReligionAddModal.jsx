import { useEffect, useState } from "react";
import { alerte } from "@/utils/alerte";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { getApiURL, getReligions } from "@/services/api";
import { formatInfluence } from "@/utils/religionColor";
import { messageErreur } from "@/utils/alerteErreur";
import Fenetre from "@/components/ui/Fenetre";
import Choix from "@/components/ui/Choix";
import ChampInfluence from "@/components/civilisations/ChampInfluence";

// Ajoute une religion à une ville, ou à un quartier avec scope="quartier", avec son influence.
// Ouverte par showModalID(id). Une erreur de l'API s'affiche dans la fenêtre, qui reste ouverte.
export default function VilleReligionAddModal({
  id,
  ville_id, // identifiant du lieu : une ville, ou un quartier avec scope="quartier"
  scope = "ville",
  ville_religion_list = [],
  onSubmit = () => { },
}) {
  const [religion, setReligion] = useState("");
  const [influence, setInfluence] = useState(0);
  const [religionList, setReligionList] = useState([]);
  const [erreur, setErreur] = useState(null);
  const [occupe, setOccupe] = useState(false);
  const apiURL = getApiURL();

  useEffect(() => {
    getReligions()
      .then((data) => setReligionList(data.map((item) => item.religion)))
      .catch((error) => console.error("Error fetching religions:", error));
  }, []);

  // Une religion ne peut être associée qu'une fois au lieu
  const available = religionList.filter(
    (item) => !ville_religion_list.some((existing) => existing.id === item.id)
  );
  const attributed = ville_religion_list.reduce((sum, item) => sum + (Number(item.influence) || 0), 0);
  const remaining = Math.max(0, 100 - attributed);
  const lieu = scope === "quartier" ? "ce quartier" : "cette ville";

  const close = () => document.getElementById(id)?.close();

  const resetForm = () => {
    setReligion("");
    setInfluence(0);
    setErreur(null);
  };

  const saveData = async (event) => {
    event.preventDefault();
    setOccupe(true);
    setErreur(null);
    try {
      const response = await fetch(`${apiURL}/religions/${scope}/${ville_id}/add`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({ ReligionID: parseInt(religion), influence }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.religion || data.erreur) {
        throw new Error(data.erreur || data.text || (typeof data.detail === "string" ? data.detail : null) || "Erreur API lors de l'ajout de la religion.");
      }
      close();
      alerte({ icon: "success", title: "Succès", text: "Religion ajoutée avec succès." });
      onSubmit(data);
    } catch (error) {
      setErreur(`Ajout impossible : ${messageErreur(error)}`);
    } finally {
      setOccupe(false);
    }
  };

  return (
    <Fenetre
      id={id}
      titre="Ajouter une religion"
      sousTitre={`Influence non attribuée dans ${lieu} : ${formatInfluence(remaining)}`}
      icone="fa-solid fa-place-of-worship"
      erreur={erreur}
      onFermer={resetForm}
      onSubmit={saveData}
      pied={(
        <>
          <button type="button" className="btn btn-ghost" onClick={close}>Annuler</button>
          <button type="submit" className="btn btn-primary gap-2" disabled={occupe || available.length === 0 || !religion}>
            {occupe ? <span className="loading loading-spinner loading-sm"></span> : <FontAwesomeIcon icon="fa-solid fa-check" />}
            Ajouter
          </button>
        </>
      )}
    >
      <fieldset className="fieldset">
        <legend className="fieldset-legend">Religion *</legend>
        {available.length === 0 && religionList.length > 0 ? (
          <p className="italic opacity-70">Toutes les religions sont déjà présentes dans {lieu}.</p>
        ) : (
          <Choix
            label="Religion"
            champ="religion"
            options={available.map((item) => ({ value: item.id, label: item.title, couleur: item.color || null, icone: "fa-solid fa-place-of-worship" }))}
            value={religion}
            required
            onChange={setReligion}
          />
        )}
      </fieldset>
      <ChampInfluence
        value={influence}
        onChange={setInfluence}
        aide={`Part de la population ${scope === "quartier" ? "du quartier" : "de la ville"} qui suit cette religion.`}
      />
    </Fenetre>
  );
}
