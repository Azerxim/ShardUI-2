import { useEffect, useState } from "react";

import TitleH1 from "@/components/ui/TitleH1";
import { getScoreCatalogue } from "@/services/api";
import { labelItem, pointsTexte } from "@/config/scoreRp";
import { catalogueActif } from "@/utils/scoreVille";

// ===== Annexe du Codex : ce que produisent les bâtiments =====
// Générée depuis le catalogue du score RP (getScoreCatalogue, Shard-API score_rp/catalogue.py), réglages et bâtiments
// ajoutés par les administrateurs compris : sources (items bruts au choix), ateliers et leurs recettes (items finis
// ou complexes), bâtiments sans source, bâtiments qui reçoivent les items. Rien ne s'affiche si le catalogue ne répond pas.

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
    const ouvert = catalogueActif(catalogue);   // sans ce qui est désactivé ; les libellés viennent du catalogue entier
    const label = (type) => catalogue.batiments.find((b) => b.type === type)?.label ?? type;
    const items = (liste) => liste.map((i) => labelItem(catalogue, i)).join(", ");
    const tous = [...ouvert.items_finis, ...ouvert.items_complexes];
    const item = (cle) => tous.find((i) => i.item === cle);
    const parLabel = (a, b) => a.label.localeCompare(b.label, "fr");
    const sources = ouvert.batiments.filter((b) => b.categorie === "source").sort(parLabel);
    const ateliers = ouvert.batiments.filter((b) => b.categorie === "bonus").sort(parLabel);
    const sansSource = ouvert.batiments.filter((b) => b.sans_source && item(b.item)).sort(parLabel);
    const receveurs = ouvert.batiments.filter((b) => ["civil", "militaire", "religieux"].includes(b.categorie)).sort(parLabel);
    const recette = (r) => Object.entries(r).map(([i, n]) => `${n} × ${labelItem(catalogue, i)}`).join(" + ");
    const recevables = (type) => tous.filter((i) => i.donne_a.includes(type) && !i.sans_source).map((i) => i.label).join(", ");
    const lignesAteliers = ateliers.flatMap((b) => b.recettes.map((r, n) => [`${b.type}-${r.item}`, n === 0 ? b.label : "",
        `${labelItem(catalogue, r.item)}${r.complexe ? " (complexe)" : ""}`, recette(r.entrees),
        `+${item(r.item)?.points ?? c.points_par_item} ${item(r.item)?.unite ?? ""}`, (item(r.item)?.donne_a ?? []).map(label).join(", ")]));

    return (
        <section id={id} className="mb-16 scroll-mt-24 flex flex-col gap-4">
            <TitleH1 text="Production" icon="fa-solid fa-boxes-stacked" />
            <p className="opacity-80 max-w-3xl">
                Ce que chaque bâtiment met dans l'inventaire des villes reliées, ou y prend. Une source produit {c.places_par_source} items
                bruts d'un type choisi ; un atelier produit {c.production_max} items au plus, toutes recettes confondues. Chaque source et
                chaque atelier emploie {c.cout_civil} habitant{c.cout_civil > 1 ? "s" : ""} (−{c.cout_civil} UC). Un bâtiment civil,
                militaire ou religieux reçoit autant d'items que ses emplacements : +{c.points_par_item} par item fini,
                +{c.points_par_item_complexe} par item complexe ou sans source. Un ingrédient « a ou b » se prend au choix. Une connexion coupée ou occupée laisse passer
                les items {c.alerte_jours_rp} jours RP ({c.alerte_entrepot_jours_rp} avec un entrepôt), puis ils s'arrêtent.
            </p>
            <Tableau
                titre="Sources"
                entetes={["Bâtiment", "Met dans l'inventaire (un type au choix)"]}
                lignes={sources.map((b) => [b.type, b.label,
                    b.type === "paturage"
                        ? `${b.places ?? c.places_par_source} × un item de ses animaux (${ouvert.especes.filter((e) => e.items.length).map((e) => `${e.label.toLowerCase()} : ${items(e.items)}`).join(" ; ")})`
                        : `${b.places ?? c.places_par_source} × ${b.produit.map((i) => labelItem(catalogue, i)).join(" ou ")}`])}
            />
            <Tableau
                titre="Ateliers"
                entetes={["Atelier", "Produit", "Prend, pour chaque item", "Rapporte", "Pour"]}
                lignes={lignesAteliers}
            />
            <Tableau
                titre="Bâtiments qui produisent sans source"
                entetes={["Bâtiment", "Produit", "Pour", "Rapporte aussi"]}
                lignes={sansSource.map((b) => [b.type, b.label, `1 × ${labelItem(catalogue, b.item)} (+${item(b.item)?.points ?? c.points_par_item_sans_source} ${item(b.item)?.unite ?? ""})`,
                    b.renforce.map(label).join(", "), pointsTexte(b.points)])}
            />
            <Tableau
                titre="Bâtiments qui reçoivent les items"
                entetes={["Bâtiment", "Rapporte", "Emplacements", "Items reçus"]}
                lignes={receveurs.map((b) => [b.type, b.label, pointsTexte(b.points), b.emplacements ?? c.emplacements_par_batiment, recevables(b.type)])}
            />
        </section>
    );
}
