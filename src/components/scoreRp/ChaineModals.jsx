import { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import Modale from "@/components/scoreRp/Modale";
import { definirItems, definirSources } from "@/services/api";
import { iconeBatiment, itemsProduits } from "@/config/scoreRp";
import { alerteErreur } from "@/utils/alerteErreur";

// ===== Chaînes de production =====
// SourcesModal : choisir les sources (4 au plus par défaut) qui alimentent un bâtiment à bonus, parmi celles de la ville et des
// villes reliées qui produisent l'item brut qu'il transforme et ont encore une place. Une même source peut être
// choisie plusieurs fois : chaque fois prend une de ses places.
// ItemsModal : répartir les items finis d'un producteur (bâtiment à bonus ou spécial sans source) entre les bâtiments
// qu'il renforce, 3 items au plus par bâtiment ; ce qui n'est donné à personne reste un bonus inutilisé.
// `tous` : les bâtiments de la ville et ceux des autres villes du groupe (getScoreVille). onEnregistre(score recalculé).
// Montées seulement quand elles s'ouvrent : leurs valeurs de départ viennent du bâtiment.

const typeDe = (catalogue, type) => catalogue?.batiments.find((t) => t.type === type);

function NomBatiment({ batiment, villeId }) {
    return (
        <span className="flex items-center gap-2 min-w-0">
            <FontAwesomeIcon icon={iconeBatiment(batiment.type, batiment.categorie)} className="opacity-70 shrink-0" />
            <span className="truncate">{batiment.nom}</span>
            <span className="text-xs opacity-60 shrink-0">{batiment.label}{batiment.ville_id !== villeId ? ` · ${batiment.ville}` : ""}</span>
        </span>
    );
}

export function SourcesModal({ ouverte, bonus, tous, villeId, catalogue, onFermer, onEnregistre }) {
    const [choix, setChoix] = useState(() => bonus.sources ?? []);
    const [occupe, setOccupe] = useState(false);
    // Les places de source achetées (commerce de la civilisation) comptent parmi les 3
    const type = typeDe(catalogue, bonus.type);
    const maximum = Math.max(0, (type?.sources_max ?? catalogue?.constantes.items_bruts_max_par_bonus ?? 4) - (bonus.sources_achetees ?? 0));
    const item = type?.accepte[0];
    const brut = catalogue?.items_bruts.find((i) => i.item === item)?.label ?? item;
    const candidats = tous.filter((b) => b.categorie === "source" && b.actif && itemsProduits(b, catalogue).includes(item));

    const compter = (liste, id) => liste.filter((s) => s === id).length;
    const ajouter = (id) => setChoix((prev) => [...prev, id]);
    const retirer = (id) => setChoix((prev) => {
        const index = prev.lastIndexOf(id);
        return index < 0 ? prev : [...prev.slice(0, index), ...prev.slice(index + 1)];
    });

    const enregistrer = async () => {
        setOccupe(true);
        try {
            onEnregistre(await definirSources(bonus.id, choix));
        } catch (error) {
            alerteErreur("Sources non enregistrées", error);
        } finally {
            setOccupe(false);
        }
    };

    return (
        <Modale ouverte={ouverte} titre={`Sources de « ${bonus.nom} »`} onFermer={onFermer} onValider={enregistrer} occupe={occupe}>
            <p className="text-sm opacity-80">
                {type?.label} transforme le <b>{brut.toLowerCase()}</b> : chaque place de source lui en donne un, {maximum} au plus.
                Une même source peut en donner plusieurs. Retirer une place la libère, et le bâtiment perd le dernier item qu'il donnait.
            </p>
            {candidats.length === 0 ? (
                <p className="italic opacity-70">Aucune source de {brut.toLowerCase()} dans la ville ni dans les villes reliées. Déclarez-en une d'abord.</p>
            ) : (
                <ul className="flex flex-col gap-1">
                    {candidats.map((source) => {
                        const pris = compter(choix, source.id);
                        // Places libres hors ce bâtiment : celles qu'il occupe déjà lui reviennent
                        const libres = (source.places_libres ?? 0) + compter(bonus.sources ?? [], source.id);
                        const plus = pris < libres && choix.length < maximum;
                        return (
                            <li key={source.id} className={`flex items-center gap-3 rounded-xl px-3 py-2 bg-base-200 ${!pris && !plus ? "opacity-50" : ""}`}>
                                <span className="flex-1 min-w-0"><NomBatiment batiment={source} villeId={villeId} /></span>
                                <span className="text-xs opacity-70 shrink-0">{libres - pris} place{libres - pris > 1 ? "s" : ""} libre{libres - pris > 1 ? "s" : ""} sur {source.places}</span>
                                <span className="join shrink-0">
                                    <button type="button" className="btn btn-sm join-item" disabled={pris <= 0} onClick={() => retirer(source.id)} aria-label={`Une place de moins de ${source.nom}`}>−</button>
                                    <span className="btn btn-sm join-item pointer-events-none tabular-nums w-10">{pris}</span>
                                    <button type="button" className="btn btn-sm join-item" disabled={!plus} onClick={() => ajouter(source.id)} aria-label={`Une place de plus de ${source.nom}`}>+</button>
                                </span>
                            </li>
                        );
                    })}
                </ul>
            )}
            <p className="text-sm">{choix.length} / {maximum} source{maximum > 1 ? "s" : ""}</p>
        </Modale>
    );
}

export function ItemsModal({ ouverte, producteur, tous, villeId, catalogue, onFermer, onEnregistre }) {
    const [nombres, setNombres] = useState(() => Object.fromEntries((producteur.items ?? []).map((i) => [i.receveur_id, i.nombre])));
    const [occupe, setOccupe] = useState(false);
    const maxParBatiment = catalogue?.constantes.items_finis_max_par_batiment ?? 3;

    const type = typeDe(catalogue, producteur.type);
    const item = catalogue?.items_finis.find((i) => i.item === producteur.item);
    // Production : un item par source (propre ou achetée), moins les bonus cédés à une autre civilisation
    const capacite = Math.max(0, (type?.sans_source ? 1 : (producteur.sources ?? []).length + (producteur.sources_achetees ?? 0)) - (producteur.bonus_cedes ?? 0));
    const donnes = Object.values(nombres).reduce((total, n) => total + (n || 0), 0);
    const receveurs = tous.filter((b) => item?.donne_a.includes(b.type) && b.actif);
    const deja = Object.fromEntries((producteur.items ?? []).map((i) => [i.receveur_id, i.nombre]));

    const changer = (id, valeur, maximum) => setNombres((prev) => ({ ...prev, [id]: Math.min(maximum, Math.max(0, valeur)) }));

    const enregistrer = async () => {
        setOccupe(true);
        try {
            const repartition = Object.entries(nombres).filter(([, n]) => n > 0).map(([id, n]) => ({ receveur_id: Number(id), nombre: n }));
            onEnregistre(await definirItems(producteur.id, repartition));
        } catch (error) {
            alerteErreur("Répartition non enregistrée", error);
        } finally {
            setOccupe(false);
        }
    };

    return (
        <Modale ouverte={ouverte} titre={`Items de « ${producteur.nom} »`} onFermer={onFermer} onValider={enregistrer} occupe={occupe} desactive={donnes > capacite}>
            <p className="text-sm opacity-80">
                {type?.label} produit <b>{capacite} {(item?.label ?? "").toLowerCase()}</b>
                {type?.sans_source ? " sans source" : ` (un par source)`}. Chacun rapporte +{item?.points ?? catalogue?.constantes.points_par_item} {item?.unite} au
                bâtiment qui le reçoit, {maxParBatiment} items au plus par bâtiment. Un item donné à personne est un bonus inutilisé, qui pourra se céder.
            </p>
            {capacite === 0 ? (
                <p className="italic opacity-70">Aucune source n'alimente ce bâtiment : il ne produit rien pour l'instant.</p>
            ) : receveurs.length === 0 ? (
                <p className="italic opacity-70">Aucun bâtiment de la ville ne peut recevoir cet item.</p>
            ) : (
                <ul className="flex flex-col gap-1">
                    {receveurs.map((receveur) => {
                        const autres = (receveur.items_recus ?? 0) - (deja[receveur.id] ?? 0);
                        const maximum = Math.max(0, maxParBatiment - autres);
                        const valeur = nombres[receveur.id] ?? 0;
                        return (
                            <li key={receveur.id} className="flex items-center gap-3 rounded-xl px-3 py-2 bg-base-200">
                                <span className="flex-1 min-w-0"><NomBatiment batiment={receveur} villeId={villeId} /></span>
                                {autres > 0 ? <span className="text-xs opacity-60 shrink-0">{autres} reçu{autres > 1 ? "s" : ""} d'ailleurs</span> : null}
                                <span className="join shrink-0">
                                    <button type="button" className="btn btn-sm join-item" disabled={valeur <= 0} onClick={() => changer(receveur.id, valeur - 1, maximum)} aria-label={`Un item de moins pour ${receveur.nom}`}>−</button>
                                    <span className="btn btn-sm join-item pointer-events-none tabular-nums w-10">{valeur}</span>
                                    <button type="button" className="btn btn-sm join-item" disabled={valeur >= maximum || donnes >= capacite} onClick={() => changer(receveur.id, valeur + 1, maximum)} aria-label={`Un item de plus pour ${receveur.nom}`}>+</button>
                                </span>
                            </li>
                        );
                    })}
                </ul>
            )}
            <p className={`text-sm ${donnes > capacite ? "text-error" : ""}`}>
                {donnes} / {capacite} donné{donnes > 1 ? "s" : ""}{capacite - donnes > 0 ? ` · ${capacite - donnes} bonus inutilisé${capacite - donnes > 1 ? "s" : ""}` : ""}
            </p>
        </Modale>
    );
}
