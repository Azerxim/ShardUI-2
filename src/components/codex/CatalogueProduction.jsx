import { useEffect, useState } from "react";

import TitleH1 from "@/components/ui/TitleH1";
import { getScoreCatalogue } from "@/services/api";
import { labelItem, pointsTexte } from "@/config/scoreRp";

// ===== Annexe du Codex : ce que produisent les bâtiments =====
// Générée depuis le catalogue du score RP (getScoreCatalogue, Shard-API score_rp/catalogue.py), réglages et bâtiments
// ajoutés par les administrateurs compris : sources (items bruts), ateliers (items finis ou complexes, ce qu'ils
// prennent), bâtiments sans source, recettes des items complexes. Rien ne s'affiche si le catalogue ne répond pas.

function Tableau({ titre, entetes, lignes }) {
    if (!lignes.length) return null;
    return (
        <div className="flex flex-col gap-2">
            <h3 className="font-semibold">{titre}</h3>
            <div className="overflow-x-auto bg-base-200 rounded-2xl">
                <table className="table table-sm">
                    <thead><tr>{entetes.map((e) => <th key={e}>{e}</th>)}</tr></thead>
                    <tbody>
                        {lignes.map((ligne) => (
                            <tr key={ligne[0]}>{ligne.slice(1).map((cellule, i) => <td key={i}>{cellule}</td>)}</tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

export default function CatalogueProduction({ id }) {
    const [catalogue, setCatalogue] = useState(null);

    useEffect(() => {
        let actif = true;
        getScoreCatalogue().then((data) => { if (actif) setCatalogue(data); }).catch(() => {});
        return () => { actif = false; };
    }, []);

    if (!catalogue) return null;
    const c = catalogue.constantes;
    const label = (type) => catalogue.batiments.find((b) => b.type === type)?.label ?? type;
    const items = (liste) => liste.map((i) => labelItem(catalogue, i)).join(", ");
    const tous = [...catalogue.items_finis, ...(catalogue.items_complexes ?? [])];
    const item = (cle) => tous.find((i) => i.item === cle);
    const parLabel = (a, b) => a.label.localeCompare(b.label, "fr");
    const sources = catalogue.batiments.filter((b) => b.categorie === "source").sort(parLabel);
    const ateliers = catalogue.batiments.filter((b) => b.categorie === "bonus").sort(parLabel);
    const sansSource = catalogue.batiments.filter((b) => b.sans_source && b.item).sort(parLabel);
    const recette = (r) => Object.entries(r).map(([i, n]) => `${n} × ${labelItem(catalogue, i)}`).join(" + ");

    return (
        <section id={id} className="mb-16 scroll-mt-24 flex flex-col gap-4">
            <TitleH1 text="Production" icon="fa-solid fa-boxes-stacked" />
            <p className="opacity-80 max-w-3xl">
                Ce que chaque bâtiment met dans l'inventaire des villes reliées, ou y prend. Un atelier produit {c.production_max} items
                au plus ; un bâtiment civil, militaire ou religieux en reçoit {c.emplacements_par_batiment} au plus : +{c.points_par_item} par
                item fini, +{c.points_par_item_complexe} par item complexe ou sans source. Une connexion coupée ou occupée laisse passer
                les items {c.alerte_jours_rp} jours RP ({c.alerte_entrepot_jours_rp} avec un entrepôt), puis ils s'arrêtent.
            </p>
            <Tableau
                titre="Sources"
                entetes={["Bâtiment", "Met dans l'inventaire"]}
                lignes={sources.map((b) => [b.type, b.label,
                    b.type === "paturage" ? `${b.places ?? c.places_par_source} items selon ses animaux (${c.places_paturage_mixte} s'il en a de plusieurs espèces)` : `${b.places ?? c.places_par_source} × ${items(b.produit)}`])}
            />
            <Tableau
                titre="Ateliers"
                entetes={["Bâtiment", "Prend, pour chaque item", "Produit", "Pour"]}
                lignes={ateliers.map((b) => [b.type, b.label, recette(b.entrees ?? {}),
                    `${labelItem(catalogue, b.item)} (${b.production_max ?? c.production_max} au plus, +${item(b.item)?.points ?? c.points_par_item} ${item(b.item)?.unite ?? ""})`,
                    b.renforce.map(label).join(", ")])}
            />
            <Tableau
                titre="Bâtiments qui produisent sans source"
                entetes={["Bâtiment", "Produit", "Pour", "Rapporte aussi"]}
                lignes={sansSource.map((b) => [b.type, b.label, `1 × ${labelItem(catalogue, b.item)} (+${item(b.item)?.points ?? c.points_par_item_sans_source} ${item(b.item)?.unite ?? ""})`,
                    b.renforce.map(label).join(", "), pointsTexte(b.points)])}
            />
            {(catalogue.items_complexes ?? []).length ? (
                <Tableau
                    titre="Recettes des items complexes"
                    entetes={["Item", "Recette", "Reçu par"]}
                    lignes={[...catalogue.items_complexes].sort(parLabel).map((i) => [i.item, i.label, recette(i.recette), `${i.donne_a.map(label).join(", ")} (+${i.points} ${i.unite})`])}
                />
            ) : <p className="text-sm italic opacity-70">Aucun item complexe pour l'instant : leurs recettes paraîtront ici.</p>}
        </section>
    );
}
