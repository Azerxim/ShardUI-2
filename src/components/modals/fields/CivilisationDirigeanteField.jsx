import { useEffect, useState } from "react";
import { getCivilisations } from "@/services/api";
import FieldWrapper from "@/components/modals/fields/FieldWrapper";
import Choix from "@/components/ui/Choix";

// Interrupteur "civilisation dirigeante" ; sinon, choix de la civilisation dirigeante
// (écrit dirigeante_civilisation_id)
export default function CivilisationDirigeanteField({ champ, value, formValues, onChange }) {
  const [civilisationList, setCivilisationList] = useState([]);

  useEffect(() => {
    getCivilisations()
      .then(setCivilisationList)
      .catch((error) => console.error("Error fetching civilisations:", error));
  }, []);

  return (
    <FieldWrapper champ={champ} showOptional={false}>
      <div className="flex gap-2">
        <input
          type="checkbox"
          name={champ.name}
          checked={value}
          onChange={(e) => onChange(champ.name, e.target.checked)}
          className="toggle toggle-primary"
          required={champ.required}
        />
        <label className="label">
          <span className="label-text text-base-content">
            {champ.option[0].label}
          </span>
        </label>
      </div>

      {civilisationList.length > 0 && value == false && (
        <Choix
          champ={"dirigeante_civilisation_id"}
          label={champ.placeholder || "Civilisation dirigeante"}
          options={civilisationList.map((item) => ({ value: item.civilisation.id, label: item.civilisation.title ? item.civilisation.title : String(item.civilisation.id), couleur: item.civilisation.color || null }))}
          value={formValues?.dirigeante_civilisation_id}
          required
          onChange={(v) => onChange("dirigeante_civilisation_id", v)}
        />
      )}
    </FieldWrapper>
  );
}
