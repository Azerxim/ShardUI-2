import { useEffect, useState } from "react";
import { getDimensions } from "@/services/api";
import MapEmbedLocalisation from "@/components/carte/MapEmbedLocalisation";
import Choix from "@/components/ui/Choix";

// Dimension + coordonnées X/Z, avec carte de localisation (écrit dimension_id, x et z)
export default function LocalisationField({ champ, formValues, onChange }) {
  const [dimensions, setDimensions] = useState([]);
  const [mapZoom, setMapZoom] = useState(0);

  useEffect(() => {
    getDimensions()
      .then(setDimensions)
      .catch((error) => console.error("Error fetching dimensions:", error));
  }, []);

  return (
    <fieldset className="fieldset">
      <legend className="fieldset-legend">{champ.label}</legend>

      <div className="flex flex-col gap-1 w-full bg-base-200 rounded-3xl pr-4 pl-4 pt-1 pb-4">
        <legend className="fieldset-legend">Dimension</legend>
        <Choix
          champ={"dimension_id"}
          label="Dimension"
          options={dimensions.map((dimension) => ({ value: dimension.id, label: dimension.title, icone: "fa-solid fa-earth-europe" }))}
          value={formValues?.dimension_id}
          required={champ.required}
          vide={champ.vide || "Aucune"}
          onChange={(v) => onChange("dimension_id", v)}
        />
      <div className="flex flex-row gap-2 w-full">
        <div className="flex-1">
          <legend className="fieldset-legend">Coordonnées X</legend>

          <input
            type="number"
            name="x"
            placeholder={champ.placeholderX ?? "Coordonnée X"}
            value={formValues?.x ?? 0}
            onChange={(e) => onChange("x", e.target.value)}
            className="input input-ghost bg-base-100 brightness-98 w-full"
            required={champ.required}
          />
        </div>
        <div className="flex-1">
          <legend className="fieldset-legend">Coordonnées Z</legend>

          <input
            type="number"
            name="z"
            placeholder={champ.placeholderZ ?? "Coordonnée Z"}
            value={formValues?.z ?? 0}
            onChange={(e) => onChange("z", e.target.value)}
            className="input input-ghost bg-base-100 brightness-98 w-full"
            required={champ.required}
          />
        </div>
      </div>
      </div>

      <div className="hidden lg:flex">
        {formValues?.dimension_id !== undefined ? (
          <MapEmbedLocalisation
            dimension={dimensions.find((dim) => dim.id === parseInt(formValues.dimension_id))}
            width={450}
            height={200}
            embed="civilisations"
            x={formValues?.x}
            z={formValues?.z}
            zoom={mapZoom}
            onMove={({ x, z, zoom }) => {
              setMapZoom(zoom);
              onChange("x", x);
              onChange("z", z);
            }}
          />
        ) : null}
      </div>

      {champ.description && (
        <p className="label">{champ.description}</p>
      )}
      {!champ.required && <span className="label">Optional</span>}
    </fieldset>
  );
}
