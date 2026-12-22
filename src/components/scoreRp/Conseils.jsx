import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

// Conseils pour la ville, tirés de son inventaire et de ses alertes (Shard-API score_rp/conseils.py) : vus par ceux qui
// voient l'inventaire. Le bouton ouvre la bonne fenêtre, déjà remplie ; rien n'est déclaré à la place des dirigeants.
const BOUTONS = { declarer: "Déclarer", production: "Choisir la production", receptions: "Choisir les items" };

export default function Conseils({ conseils, onAction }) {
    if (!conseils?.length) return null;
    return (
        <div id="conseils" className="flex flex-col gap-2 bg-base-200 rounded-2xl p-3 scroll-mt-24">
            <h3 className="flex items-center gap-2 font-semibold">
                <FontAwesomeIcon icon="fa-solid fa-lightbulb" className="text-warning" />Conseils pour la ville
            </h3>
            <ul className="flex flex-col gap-2">
                {conseils.map((conseil) => (
                    <li key={conseil.cle} data-conseil={conseil.cle} className="flex flex-col sm:flex-row sm:items-center gap-2 text-sm">
                        <span className="flex-1 min-w-0 break-words">{conseil.texte}</span>
                        {conseil.lien ? (
                            <a href={conseil.lien} className="btn btn-xs self-start sm:self-auto">Petites annonces</a>
                        ) : onAction && conseil.action ? (
                            <button type="button" className="btn btn-xs self-start sm:self-auto" onClick={() => onAction(conseil.action)}>{BOUTONS[conseil.action.genre]}</button>
                        ) : null}
                    </li>
                ))}
            </ul>
        </div>
    );
}
