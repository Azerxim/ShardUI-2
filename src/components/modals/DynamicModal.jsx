import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  dynamicLoadData,
  getApiURL
} from "@/services/api";
import { alerte } from "@/utils/alerte";
import { describeApiError } from "@/utils/apiError";
import { useParams } from "react-router-dom";

import DynamicField from "@/components/modals/fields/DynamicField";
import { messageErreur } from "@/utils/alerteErreur";
import Fenetre from "@/components/ui/Fenetre";

export default function DynamicModal({
  config,
  onSubmit = () => { },
  onDelete = () => { },
  mode = "default",
  local = { id: null },
}) {
  const User = JSON.parse(localStorage.getItem("user"));
  const params = useParams();
  const apiURL = getApiURL();

  // Mode "add" : valeurs par défaut de la config (et paramètres user / url / local).
  // Mode "edit" : vide, puis rempli par le chargement ci-dessous.
  const defaultValues = () => {
    if (mode !== "add") return {};
    const initialValues = {};
    config.champs.forEach((champ) => {
      if (champ.param && champ.name === "user_id") {
        initialValues[champ.name] = User ? User.id : champ.defaultValue;
      } else if (champ.param && champ.description == "url" && champ.label == "id") {
        initialValues[champ.name] = params.id ? parseInt(params.id) : champ.defaultValue;
      } else if (champ.param && champ.description == "local" && champ.label == "id") {
        initialValues[champ.name] = local.id ? parseInt(local.id) : champ.defaultValue;
      } else {
        initialValues[champ.name] = champ.defaultValue;
      }
    });
    return initialValues;
  };
  const [formValues, setFormValues] = useState(defaultValues);
  // Modification : les champs n'apparaissent qu'une fois l'élément lu (sinon une saisie rapide partirait sans son
  // identifiant, ou serait écrasée par les données arrivées ensuite)
  const [charge, setCharge] = useState(mode !== "edit");
  const [erreur, setErreur] = useState(null);

  // Mode "edit" : chargement des données existantes
  useEffect(() => {
    if (mode !== "edit") return;
    let cancelled = false;

    const api = config.api.get;
    dynamicLoadData(api.url.replace("$id", params.id).replace("$local-id", local.id), api.method, localStorage.getItem("token"))
      .then((data) => {
        if (cancelled) return;
        setFormValues(data && data[config.dataKey] ? data[config.dataKey] : {});
        setCharge(true);
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) setErreur(`Lecture impossible : ${messageErreur(err)}`);
      });

    return () => {
      cancelled = true;
    };
  }, [config, mode, params.id, local.id]);

  const handleInputChange = (name, value) => {
    setFormValues((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const [occupe, setOccupe] = useState(false);
  const dialogId = config.id[mode].replace("$local-id", local.id);
  const fermer = () => document.getElementById(dialogId)?.close();

  // Une erreur s'affiche dans la fenêtre, qui reste ouverte ; un succès la ferme, puis l'annonce
  const saveData = async (e) => {
    e.preventDefault();
    if (mode == "default") return fermer();
    const token = localStorage.getItem("token");
    const api = mode === "add" ? config.api.create : config.api.update;
    setOccupe(true);
    setErreur(null);
    try {
      const response = await fetch(api.url.replace("$id", params.id).replace("$local-id", local.id).replace("$apiURL", apiURL), {
        method: api.method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(formValues),
      });
      if (!response.ok) {
        setErreur(`${config.error[mode]} ${await describeApiError(response, config.champs)}`);
        return;
      }
      const data = await response.json();
      fermer();
      alerte({ icon: "success", title: "Succès", text: config.success[mode] });
      onSubmit(data);
      // Ajout : formulaire vierge pour la prochaine ouverture.
      // Modification : valeurs enregistrées renvoyées par l'API.
      if (mode === "add") setFormValues(defaultValues());
      else if (data && data[config.dataKey]) setFormValues(data[config.dataKey]);
    } catch (error) {
      setErreur(messageErreur(error));
    } finally {
      setOccupe(false);
    }
  };

  const handleDelete = async () => {
    const token = localStorage.getItem("token");
    const api = config.api.delete;
    const apiUrl = api.url.replace("$id", params.id).replace("$local-id", local.id);
    // config.confirmDelete(valeurs) : confirmation propre au formulaire, qui renvoie la chaîne de requête à ajouter
    // (ex. "?supprimer_salon=false"), ou null pour renoncer. Elle s'ouvre au-dessus de la fenêtre (utils/couches.js).
    let query = "";
    if (config.confirmDelete) {
      query = await config.confirmDelete(formValues);
      if (query === null || query === undefined) return;
    }
    setOccupe(true);
    setErreur(null);
    try {
      const response = await fetch(apiUrl.replace("$apiURL", apiURL) + query, {
        method: api.method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      if (!response.ok) {
        setErreur(`Suppression impossible : ${await describeApiError(response, config.champs)}`);
        return;
      }
      const data = await response.json();
      fermer();
      alerte({ icon: "success", title: "Succès", text: data.text ? data.text : config.success.delete });
      onDelete();
    } catch (error) {
      setErreur(messageErreur(error));
    } finally {
      setOccupe(false);
    }
  };

  const supprimable = config.is_activate.delete && mode === "edit";

  return (
    <Fenetre
      id={dialogId}
      titre={config.title[mode]}
      erreur={erreur}
      onFermer={() => setErreur(null)}
      onSubmit={saveData}
      pied={(
        <>
          {supprimable ? (
            <button type="button" className="btn btn-error btn-outline fenetre-pied-gauche gap-2" disabled={occupe} onClick={() => handleDelete()}>
              <FontAwesomeIcon icon="fas fa-trash" />Supprimer
            </button>
          ) : null}
          <button type="button" className="btn btn-ghost" onClick={fermer}>Annuler</button>
          <button type="submit" className="btn btn-primary gap-2" disabled={occupe || !charge}>
            {occupe ? <span className="loading loading-spinner loading-sm"></span> : <FontAwesomeIcon icon="fas fa-check" />}
            {mode === "add" ? "Ajouter" : "Enregistrer"}
          </button>
        </>
      )}
    >
      {!charge ? <span className="loading loading-spinner loading-md self-center" aria-label="Chargement"></span> : null}
      {charge && config.champs.map((champ, index) => (
        // champ.modes : modes où le champ existe (ex. ["add"]) ; champ.visibleIf(valeurs) : affiché selon les autres champs
        (champ.modes && !champ.modes.includes(mode)) || (champ.visibleIf && !champ.visibleIf(formValues ?? {})) ? null : (
        <div
          key={index}
          className={`form-control flex flex-col gap-1 w-full ${champ.display ? "" : "hidden"}`}
        >
          <DynamicField
            champ={champ}
            config={config}
            params={params}
            value={formValues?.[champ.name] ?? champ.defaultValue}
            formValues={formValues}
            onChange={handleInputChange}
          />
        </div>
        )
      ))}
    </Fenetre>
  );
}
