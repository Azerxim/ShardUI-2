import { useEffect, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import Modale from "@/components/scoreRp/Modale";
import { declarerConnexion, getDestinationsConnexion, modifierConnexion } from "@/services/api";
import { alerteErreur } from "@/utils/alerteErreur";

// ===== Déclarer ou modifier une connexion =====
// Route ou liaison maritime entre cette ville et une autre : une ville de la même civilisation (ouverte aussitôt, leurs
// points s'additionnent) ou une ville publique d'une autre civilisation (proposée : ses dirigeants devront l'accepter).
// La longueur est préremplie avec la distance à vol d'oiseau entre les deux villes, à corriger selon le tracé réel.
// L'API vérifie les règles (cartographe au-delà de 500 blocs entre deux relais, ports, phares, bateaux) et son message
// s'affiche tel quel. En modification, le type et la destination ne changent pas. onEnregistre(score de la ville).

const TYPES = [
    { type: "route", label: "Route", icon: "fa-solid fa-route" },
    { type: "maritime", label: "Liaison maritime", icon: "fa-solid fa-anchor" },
];

export default function ConnexionFormModal({ ouverte, connexion = null, villeId, villeTitre, catalogue, onFermer, onEnregistre }) {
    const edition = Boolean(connexion);
    const [valeurs, setValeurs] = useState(() => connexion ? {
        type: connexion.type,
        autre: connexion.autre.id ?? "",
        nom: connexion.nom ?? "",
        longueur: connexion.longueur ?? "",
        relais: connexion.relais ?? 0,
        caravanier: connexion.caravanier,
        bateau_ici: connexion.bateau_ici,
        bateau_la: connexion.bateau_la,
    } : { type: "route", autre: "", nom: "", longueur: "", relais: 0, caravanier: false, bateau_ici: true, bateau_la: false });
    const [destinations, setDestinations] = useState(null);
    const [occupe, setOccupe] = useState(false);
    const constantes = catalogue?.constantes ?? {};
    const maximum = constantes.distance_sans_cartographe ?? 500;

    useEffect(() => {
        if (edition) return;
        let actif = true;
        getDestinationsConnexion(villeId)
            .then((reponse) => { if (actif) setDestinations(reponse.villes); })
            .catch((error) => { if (actif) { setDestinations([]); alerteErreur("Villes indisponibles", error); } });
        return () => { actif = false; };
    }, [edition, villeId]);

    const choisie = useMemo(() => (destinations ?? []).find((v) => String(v.id) === String(valeurs.autre)) ?? null, [destinations, valeurs.autre]);
    const entreCivilisations = edition ? connexion.entre_civilisations : Boolean(choisie && !choisie.meme_civilisation);
    const maritime = valeurs.type === "maritime";
    const longueur = Number(valeurs.longueur) || 0;
    const parTroncon = maritime ? longueur : longueur / ((Number(valeurs.relais) || 0) + 1);
    const nomAutre = edition ? connexion.autre.title : choisie?.title ?? "l'autre ville";

    const changer = (cle, valeur) => setValeurs((v) => ({ ...v, [cle]: valeur }));
    const choisirVille = (id) => {
        const ville = (destinations ?? []).find((v) => String(v.id) === String(id));
        // La distance à vol d'oiseau sert de point de départ, tant que le joueur n'a rien saisi d'autre
        setValeurs((v) => ({ ...v, autre: id, longueur: ville?.distance ?? v.longueur }));
    };

    const valider = async () => {
        const corps = {
            nom: valeurs.nom.trim() || null,
            longueur: Number(valeurs.longueur),
            relais: maritime ? 0 : Number(valeurs.relais) || 0,
            caravanier: !maritime && valeurs.caravanier,
        };
        // bateau_a est celui de la ville qui a déclaré la connexion : en modification, on part du sens enregistré
        const iciA = edition ? connexion.ici_a : true;
        corps.bateau_a = maritime && (iciA ? valeurs.bateau_ici : valeurs.bateau_la);
        corps.bateau_b = maritime && (iciA ? valeurs.bateau_la : valeurs.bateau_ici);
        setOccupe(true);
        try {
            const score = edition
                ? await modifierConnexion(connexion.id, { ...corps, depuis: villeId })
                : await declarerConnexion({ ...corps, ville_id: villeId, autre_ville_id: Number(valeurs.autre), type: valeurs.type });
            onEnregistre(score);
        } catch (error) {
            alerteErreur(edition ? "Modification impossible" : "Connexion impossible", error);
        } finally {
            setOccupe(false);
        }
    };

    const memes = (destinations ?? []).filter((v) => v.meme_civilisation);
    const autres = (destinations ?? []).filter((v) => !v.meme_civilisation);
    const libelleVille = (v) => `${v.title}${v.meme_civilisation ? "" : ` (${v.civilisation.title})`}${v.distance != null ? ` · ${v.distance} blocs` : ""}`;
    const incomplet = !longueur || longueur < 1 || (!edition && !valeurs.autre) || (maritime && !valeurs.bateau_ici && !valeurs.bateau_la);

    return (
        <Modale
            ouverte={ouverte}
            titre={edition ? `Modifier : ${connexion.label} vers ${connexion.autre.title}` : `Relier ${villeTitre}`}
            onFermer={onFermer}
            onValider={valider}
            valider={edition ? "Enregistrer" : entreCivilisations ? "Proposer" : "Relier"}
            occupe={occupe}
            desactive={incomplet}
        >
            {!edition ? (
                <div className="join w-full" role="radiogroup" aria-label="Type de connexion">
                    {TYPES.map((t) => (
                        <button
                            key={t.type}
                            type="button"
                            role="radio"
                            aria-checked={valeurs.type === t.type}
                            className={`btn join-item flex-1 ${valeurs.type === t.type ? "btn-primary" : "btn-ghost bg-base-200"}`}
                            onClick={() => changer("type", t.type)}
                        >
                            <FontAwesomeIcon icon={t.icon} />{t.label}
                        </button>
                    ))}
                </div>
            ) : null}

            {!edition ? (
                <label className="flex flex-col gap-1">
                    <span className="text-sm font-semibold">Vers</span>
                    {destinations === null ? (
                        <span className="loading loading-spinner loading-sm"></span>
                    ) : (
                        <select className="select w-full" value={valeurs.autre} onChange={(e) => choisirVille(e.target.value)} required>
                            <option value="">Choisir une ville</option>
                            {memes.length ? (
                                <optgroup label="Votre civilisation">
                                    {memes.map((v) => <option key={v.id} value={v.id}>{libelleVille(v)}</option>)}
                                </optgroup>
                            ) : null}
                            {autres.length ? (
                                <optgroup label="Autres civilisations">
                                    {autres.map((v) => <option key={v.id} value={v.id}>{libelleVille(v)}</option>)}
                                </optgroup>
                            ) : null}
                        </select>
                    )}
                </label>
            ) : null}

            <label className="flex flex-col gap-1">
                <span className="text-sm font-semibold">Nom <span className="font-normal opacity-60">(facultatif)</span></span>
                <input className="input w-full" maxLength={100} value={valeurs.nom} onChange={(e) => changer("nom", e.target.value)} placeholder={maritime ? "Ligne des Îles" : "Route du sel"} />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                    <span className="text-sm font-semibold">Longueur (blocs)</span>
                    <input className="input w-full" type="number" min={1} max={100000} value={valeurs.longueur} onChange={(e) => changer("longueur", e.target.value)} required />
                    {choisie?.distance != null ? <span className="text-xs opacity-60">À vol d'oiseau : {choisie.distance} blocs</span> : null}
                </label>
                {!maritime ? (
                    <label className="flex flex-col gap-1">
                        <span className="text-sm font-semibold">Relais sur la route</span>
                        <input className="input w-full" type="number" min={0} max={1000} value={valeurs.relais} onChange={(e) => changer("relais", e.target.value)} />
                        <span className="text-xs opacity-60">La distance repart de zéro à chaque relais.</span>
                    </label>
                ) : null}
            </div>

            {maritime ? (
                <fieldset className="flex flex-col gap-2">
                    <legend className="text-sm font-semibold mb-1">Bateaux à quai</legend>
                    <label className="flex items-center gap-2">
                        <input type="checkbox" className="checkbox checkbox-sm" checked={valeurs.bateau_ici} onChange={(e) => changer("bateau_ici", e.target.checked)} />
                        Au port de {villeTitre} <span className="text-xs opacity-60">(envoie vers {nomAutre})</span>
                    </label>
                    <label className="flex items-center gap-2">
                        <input type="checkbox" className="checkbox checkbox-sm" checked={valeurs.bateau_la} onChange={(e) => changer("bateau_la", e.target.checked)} />
                        Au port de {nomAutre} <span className="text-xs opacity-60">(envoie vers {villeTitre})</span>
                    </label>
                </fieldset>
            ) : (
                <label className="flex items-center gap-2">
                    <input type="checkbox" className="checkbox checkbox-sm" checked={valeurs.caravanier} onChange={(e) => changer("caravanier", e.target.checked)} />
                    Un caravanier la parcourt <span className="text-xs opacity-60">(route commerciale)</span>
                </label>
            )}

            <div className="flex flex-col gap-1 bg-base-200 rounded-2xl p-3 text-sm">
                {parTroncon > maximum ? (
                    <span className="flex items-start gap-2">
                        <FontAwesomeIcon icon="fa-solid fa-compass" className="mt-0.5 opacity-70" />
                        {maritime
                            ? `Plus de ${maximum} blocs : il faut un cartographe dans l'une des deux villes.`
                            : `Plus de ${maximum} blocs entre deux relais : il faut un cartographe dans l'une des deux villes, ou davantage de relais.`}
                    </span>
                ) : null}
                {maritime ? (
                    <span className="flex items-start gap-2">
                        <FontAwesomeIcon icon="fa-solid fa-anchor" className="mt-0.5 opacity-70" />
                        Il faut un port dans les deux villes. Un port se relie à un seul autre port, {constantes.liaisons_par_phare ?? 2} de plus avec un phare. Un bateau envoie, il ne reçoit pas.
                    </span>
                ) : null}
                {entreCivilisations ? (
                    <span className="flex items-start gap-2">
                        <FontAwesomeIcon icon="fa-solid fa-handshake" className="mt-0.5 opacity-70" />
                        {edition
                            ? "Connexion avec une autre civilisation : elle sert au commerce, les points ne s'additionnent pas."
                            : `Les dirigeants de ${choisie?.civilisation.title ?? "l'autre civilisation"} devront accepter. La connexion servira au commerce ; les points ne s'additionnent pas.`}
                    </span>
                ) : (
                    <span className="flex items-start gap-2">
                        <FontAwesomeIcon icon="fa-solid fa-link" className="mt-0.5 opacity-70" />
                        Entre deux villes de la civilisation, les points s'additionnent et les chaînes passent par la connexion.
                    </span>
                )}
            </div>
        </Modale>
    );
}
