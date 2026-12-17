import IconPicker from "@/components/ui/IconPicker";
import ColorPicker from "@/components/ui/ColorPicker";
import FieldWrapper from "@/components/modals/fields/FieldWrapper";
import { selectValue } from "@/components/modals/fields/selectValue";
import InputDateRp from "@/components/temps/InputDateRp";
import { getSessionUser } from "@/services/session";

// Champs sans état propre de DynamicModal.
// Props communes : champ (config du champ), value, onChange(name, value)

export function ToggleField({ champ, value, onChange }) {
  return (
    <FieldWrapper champ={champ}>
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
    </FieldWrapper>
  );
}

export function CheckboxField({ champ, value, onChange }) {
  return (
    <FieldWrapper champ={champ}>
      <div className="flex gap-2">
        <input
          type="checkbox"
          name={champ.name}
          checked={value}
          onChange={(e) => onChange(champ.name, e.target.checked)}
          className="checkbox checkbox-primary"
          required={champ.required}
        />
        <label className="label">
          <span className="label-text text-base-content">
            {champ.option[0].label}
          </span>
        </label>
      </div>
    </FieldWrapper>
  );
}

export function RadioField({ champ, value, onChange }) {
  return (
    <FieldWrapper champ={champ}>
      <div className="flex flex-row gap-2">
        {champ.option.map((opt, index) => (
          <div key={index} className="flex gap-2">
            <input
              type="radio"
              name={champ.name}
              value={opt.value}
              checked={String(value) === String(opt.value)}
              onChange={(e) => onChange(champ.name, e.target.value)}
              className="radio radio-primary"
              required={champ.required}
            />
            <label className="label">
              <span className="label-text text-base-content">
                {opt.label}
              </span>
            </label>
          </div>
        ))}
      </div>
    </FieldWrapper>
  );
}

// Option adminOnly : proposée aux seuls administrateurs du site, ou déjà choisie (elle reste alors affichée)
export function SelectField({ champ, value, onChange }) {
  const admin = Boolean(getSessionUser()?.is_admin);
  const options = champ.option.filter((opt) => !opt.adminOnly || admin || String(opt.value) === String(value));
  return (
    <FieldWrapper champ={champ}>
      <select
        value={selectValue(value, options.map((opt) => opt.value))}
        className="select select-ghost bg-base-100 brightness-98 w-full"
        onChange={(e) => onChange(champ.name, e.target.value)}
        required={champ.required}
      >
        <option key="placeholder" value="" disabled={true}>
          {champ.placeholder}
        </option>
        {options.map((opt, index) => (
          <option key={index} value={String(opt.value)}>
            {opt.label}
          </option>
        ))}
      </select>
    </FieldWrapper>
  );
}

export function TextareaField({ champ, value, onChange }) {
  return (
    <FieldWrapper champ={champ}>
      <textarea
        name={champ.name}
        placeholder={champ.placeholder}
        className="textarea textarea-ghost bg-base-100 brightness-98 w-full"
        required={champ.required}
        maxLength={champ.maxLength ?? undefined}
        value={value}
        onChange={(e) => onChange(champ.name, e.target.value)}
      ></textarea>
    </FieldWrapper>
  );
}

// Couleur : palette de la charte, code et sélecteur du navigateur (ColorPicker) ; facultative, elle peut rester vide
export function ColorField({ champ, value, onChange }) {
  return (
    <FieldWrapper champ={champ}>
      <ColorPicker
        value={value ?? ""}
        name={champ.name}
        label={champ.label}
        required={champ.required}
        allowEmpty={!champ.required}
        onChange={(couleur) => onChange(champ.name, couleur)}
      />
    </FieldWrapper>
  );
}

// Valeur au format FontAwesome : "fa-solid fa-cross", "fa-brands fa-discord"...
export function IconField({ champ, value, onChange }) {
  return (
    <FieldWrapper champ={champ}>
      <IconPicker
        value={value ?? ""}
        placeholder={champ.placeholder}
        onChange={(icon) => onChange(champ.name, icon)}
      />
    </FieldWrapper>
  );
}

// Date RP (toutes les dates des modales dynamiques le sont) : vide par défaut, calendrier ouvert sur la date du jour RP
export function DateField({ champ, value, onChange }) {
  return (
    <FieldWrapper champ={champ}>
      <InputDateRp
        name={champ.name}
        placeholder={champ.placeholder}
        value={value}
        onChange={(e) => onChange(champ.name, e.target.value)}
        style={{ cursor: "pointer" }}
        className="input input-ghost bg-base-100 brightness-98 w-full"
        required={champ.required}
      />
    </FieldWrapper>
  );
}

// Champ par défaut : input HTML du type indiqué (text, number, url...)
export function InputField({ champ, value, onChange }) {
  return (
    <FieldWrapper champ={champ}>
      <input
        type={champ.type}
        name={champ.name}
        placeholder={champ.placeholder}
        value={value}
        onChange={(e) => onChange(champ.name, e.target.value)}
        className="input input-ghost bg-base-100 brightness-98 w-full"
        required={champ.required}
      />
    </FieldWrapper>
  );
}

// Rendu fourni par la config : champ.render({ config, params }, value, onChange)
export function CustomField({ champ, config, params, value, onChange }) {
  if (!champ.render) return "Invalid custom render function";
  return champ.render({ config, params }, value, onChange);
}
