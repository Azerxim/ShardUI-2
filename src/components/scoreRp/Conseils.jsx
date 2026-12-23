import CaseItem from "@/components/scoreRp/CaseItem";
import { STATUTS_DEMANDE } from "@/config/scoreRp";

// « À régler » : ce qui manque aux bâtiments de la ville et ce qui l'améliorerait (Shard-API score_rp/conseils.py), puis
// les demandes non servies dont aucun conseil ne parle. Vu par ceux qui voient l'inventaire ; le bouton, réservé aux
// dirigeants, ouvre la bonne fenêtre déjà remplie, ou donne l'item libre.
const BOUTONS = { declarer: "Déclarer", production: "Choisir la production", donner: "Donner", ouvrir: "Ouvrir" };

export default function Conseils({ conseils = [], alertes = [], catalogue, onAction, occupe = false }) {
    const parles = new Set(conseils.filter((c) => c.cle.startsWith("manque-")).map((c) => Number(c.cle.slice(7))));
    const parBatiment = new Map();
    for (const a of alertes) {
        if (parles.has(a.batiment_id)) continue;
        if (!parBatiment.has(a.batiment_id)) parBatiment.set(a.batiment_id, []);
        parBatiment.get(a.batiment_id).push(a);
    }
    const lignes = [
        ...[...parBatiment].map(([id, liste]) => ({
            cle: `alerte-${id}`,
            texte: `« ${liste[0].nom} » : ${[...new Set(liste.map((a) => `${a.label.toLowerCase()}, ${STATUTS_DEMANDE[a.statut]?.texte.toLowerCase() ?? a.statut}`))].join(" ; ")}.`,
            item: liste[0].item,
            etat: liste[0].statut === "alerte" ? "alerte" : "manque",
            action: { genre: "ouvrir", batiment_id: id },
        })),
        ...conseils.map((c) => ({ ...c, etat: c.cle.startsWith("manque-") ? "manque" : null })),
    ];
    if (!lignes.length) return null;
    const bouton = ({ genre, type }) => {
        const label = genre === "declarer" ? catalogue.batiments.find((t) => t.type === type)?.label : null;
        return label ? `${BOUTONS[genre]} : ${label.toLowerCase()}` : BOUTONS[genre];
    };
    return (
        <div id="conseils" className="flex flex-col gap-2 scroll-mt-24">
            <h3 className="text-lg font-bold">À régler</h3>
            <ul className="liste-regler">
                {lignes.map((ligne) => (
                    <li key={ligne.cle} data-conseil={ligne.cle}>
                        {ligne.item ? <CaseItem item={ligne.item} etat={ligne.etat} /> : null}
                        <span className="flex-1 min-w-0 basis-56 break-words">{ligne.texte}</span>
                        {ligne.lien ? (
                            <a href={ligne.lien} className="btn btn-sm">Petites annonces</a>
                        ) : onAction && ligne.action ? (
                            <button type="button" className="btn btn-sm" disabled={occupe} onClick={() => onAction(ligne.action)}>{bouton(ligne.action)}</button>
                        ) : null}
                    </li>
                ))}
            </ul>
        </div>
    );
}
