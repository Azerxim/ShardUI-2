// Influence d'une religion dans une ville ou un quartier, en % : curseur et nombre (au dixième)
export default function ChampInfluence({ value, onChange, aide = null }) {
  return (
    <fieldset className="fieldset">
      <legend className="fieldset-legend">Influence (%) *</legend>
      <div className="flex flex-row items-center gap-3">
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className="range range-primary flex-1"
          aria-label="Influence (curseur)"
        />
        <input
          type="number"
          name="influence"
          min={0}
          max={100}
          step={0.1}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
          className="input input-ghost bg-base-100 brightness-98 w-24"
          aria-label="Influence en pourcentage"
          required
        />
      </div>
      {aide ? <p className="label whitespace-normal">{aide}</p> : null}
    </fieldset>
  );
}
