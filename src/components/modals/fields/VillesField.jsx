import { useEffect, useState } from "react";
import { getVilles } from "@/services/api";
import FieldWrapper from "@/components/modals/fields/FieldWrapper";
import Choix from "@/components/ui/Choix";

// Liste déroulante des villes ("Aucune ville" possible si le champ est facultatif)
export default function VillesField({ champ, value, onChange }) {
  const [villes, setVilles] = useState([]);

  useEffect(() => {
    getVilles()
      .then((data) => setVilles([...data].sort((a, b) => a.title.localeCompare(b.title))))
      .catch((error) => console.error("Error fetching villes:", error));
  }, []);

  return (
    <FieldWrapper champ={champ}>
      <Choix
        champ={champ.name}
        label={champ.label}
        options={villes.map((ville) => ({ value: ville.id, label: ville.title, icone: "fa-solid fa-city" }))}
        value={value}
        required={champ.required}
        vide="Aucune ville"
        onChange={(v) => onChange(champ.name, v)}
      />
    </FieldWrapper>
  );
}
