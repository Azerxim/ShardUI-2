import { MONNAIE, decomposer, enPetits } from "@/config/monnaie";

// Montant en tetras et petits tetras ; value et onChange en petits tetras
export default function ChampTetras({ label, value, onChange }) {
    const { tetras, petits } = decomposer(value);
    const lire = (event) => Math.max(0, Math.floor(Number(event.target.value) || 0));
    return (
        <fieldset className="flex flex-col gap-1">
            <legend className="label-text">{label}</legend>
            <div className="grid grid-cols-2 gap-2">
                <label className="input input-bordered w-full">
                    <input type="number" min={0} value={tetras} aria-label={`${label} : tetras`} onChange={(e) => onChange(enPetits(lire(e), petits))} />
                    <span className="label">{MONNAIE.pluriel}</span>
                </label>
                <label className="input input-bordered w-full">
                    <input type="number" min={0} max={MONNAIE.petitsParTetra - 1} value={petits} aria-label={`${label} : petits tetras`} onChange={(e) => onChange(enPetits(tetras, lire(e)))} />
                    <span className="label">petits</span>
                </label>
            </div>
        </fieldset>
    );
}
