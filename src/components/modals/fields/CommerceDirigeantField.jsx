import { useEffect, useState } from "react";
import { getCommerces } from "@/services/api";
import FieldWrapper from "@/components/modals/fields/FieldWrapper";
import Choix from "@/components/ui/Choix";

// Interrupteur "commerce dirigeant" ; sinon, choix du commerce dirigeant (écrit dirigeant_commerce_id).
// Seuls les commerces dirigeants, autres que celui édité, peuvent être choisis.
export default function CommerceDirigeantField({ champ, value, formValues, onChange }) {
  const [commerceList, setCommerceList] = useState([]);

  useEffect(() => {
    getCommerces()
      .then(setCommerceList)
      .catch((error) => console.error("Error fetching commerces:", error));
  }, []);

  const choices = commerceList
    .map((item) => item.commerce)
    .filter((commerce) => commerce.is_commerce_dirigeant !== false && commerce.id !== formValues?.id)
    .sort((a, b) => a.title.localeCompare(b.title));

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

      {value == false && (
        choices.length > 0 ? (
          <Choix
            champ={"dirigeant_commerce_id"}
            label={champ.placeholder || "Commerce dirigeant"}
            options={choices.map((commerce) => ({ value: commerce.id, label: commerce.title }))}
            value={formValues?.dirigeant_commerce_id}
            required
            onChange={(v) => onChange("dirigeant_commerce_id", v)}
          />
        ) : (
          <span className="label">Aucun commerce dirigeant disponible.</span>
        )
      )}
    </FieldWrapper>
  );
}
