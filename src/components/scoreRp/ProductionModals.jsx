import { useState } from "react";

import Modale from "@/components/scoreRp/Modale";
import { definirProduction, definirReceptions } from "@/services/api";
import { itemsProduits, itemsRecevables, labelItem } from "@/config/scoreRp";
import { messageErreur } from "@/utils/alerteErreur";

// ===== Système de production : ce qu'un bâtiment produit ou reçoit =====
// Tout passe par l'inventaire du réseau de villes reliées (getScoreVille : inventaire) : un bâtiment ne se relie plus à
// un autre, il choisit ce qu'il produit ou reçoit, et l'API refuse ce que l'inventaire ne permet pas (« il manque… »).
// ProductionModal : combien d'items un bâtiment à bonus produit (0 à son maximum), chacun prenant ses entrées.
// RepartitionModal : comment un pâturage de plusieurs espèces répartit ses places entre leurs items.
// ReceptionsModal : les items finis ou complexes qu'un bâtiment civil, militaire ou religieux reçoit (2 emplacements,
// le même item peut revenir). Montées seulement quand elles s'ouvrent ; onEnregistre(score de la ville recalculé).

// { item: libre } de l'inventaire du réseau
const libres = (inventaire) => Object.fromEntries((inventaire?.items ?? []).map((i) => [i.item, i.libre]));

function Compteur({ label, valeur, min = 0, max, onChange }) {
    return (
        <span className="join shrink-0">
            <button type="button" className="btn btn-sm join-item" disabled={valeur <= min} onClick={() => onChange(valeur - 1)} aria-label={`${label} : un de moins`}>−</button>
            <span className="btn btn-sm join-item pointer-events-none tabular-nums w-10" data-compteur={label}>{valeur}</span>
            <button type="button" className="btn btn-sm join-item" disabled={valeur >= max} onClick={() => onChange(valeur + 1)} aria-label={`${label} : un de plus`}>+</button>
        </span>
    );
}

function useEnvoi(onEnregistre) {
    const [occupe, setOccupe] = useState(false);
    const [erreur, setErreur] = useState(null);
    const envoyer = async (appel) => {
        setOccupe(true);
        setErreur(null);
        try {
            onEnregistre(await appel());
        } catch (error) {
            setErreur(messageErreur(error));
        } finally {
            setOccupe(false);
        }
    };
    return { occupe, erreur, envoyer };
}

export function ProductionModal({ ouverte, batiment, inventaire, catalogue, onFermer, onEnregistre }) {
    const [quantite, setQuantite] = useState(batiment.quantite ?? 0);
    const { occupe, erreur, envoyer } = useEnvoi(onEnregistre);
    const maximum = batiment.production_max ?? catalogue.constantes.production_max;
    const item = labelItem(catalogue, batiment.item);
    const fini = [...catalogue.items_finis, ...(catalogue.items_complexes ?? [])].find((i) => i.item === batiment.item);
    const entrees = Object.entries(batiment.entrees ?? {});
    const dispo = libres(inventaire);
    // Ce que le bâtiment prend déjà lui revient s'il change d'avis
    const disponible = (entree, n) => (dispo[entree] ?? 0) + n * (batiment.produits ?? 0);

    return (
        <Modale ouverte={ouverte} titre={`Production de « ${batiment.nom} »`} onFermer={onFermer} erreur={erreur}
            onValider={() => envoyer(() => definirProduction(batiment.id, { quantite }))} occupe={occupe}>
            <p className="text-sm opacity-80">
                {batiment.label} produit des <b>{item.toLowerCase()}</b>, {maximum} au plus. Chacun prend
                {" "}{entrees.map(([e, n]) => `${n} ${labelItem(catalogue, e).toLowerCase()}`).join(" et ")} dans l'inventaire, et rapporte
                {" "}+{fini?.points ?? catalogue.constantes.points_par_item} {fini?.unite} au bâtiment qui le reçoit.
            </p>
            <div className="flex items-center gap-3 rounded-xl px-3 py-2 bg-base-200">
                <span className="flex-1 font-semibold">{item}</span>
                <Compteur label={item} valeur={quantite} max={maximum} onChange={setQuantite} />
            </div>
            <ul className="text-sm flex flex-col gap-1">
                {entrees.map(([entree, n]) => {
                    const besoin = n * quantite;
                    const a = disponible(entree, n);
                    return (
                        <li key={entree} className={besoin > a ? "text-error" : "opacity-80"}>
                            {labelItem(catalogue, entree)} : {besoin} pris sur {a} disponible{a > 1 ? "s" : ""} dans l'inventaire
                        </li>
                    );
                })}
            </ul>
        </Modale>
    );
}

export function RepartitionModal({ ouverte, batiment, catalogue, onFermer, onEnregistre }) {
    const items = itemsProduits(batiment, catalogue);
    const places = Object.values(batiment.production ?? {}).reduce((total, n) => total + n, 0);
    const [repartition, setRepartition] = useState(() => Object.fromEntries(items.map((i) => [i, batiment.repartition?.[i] ?? 0])));
    const { occupe, erreur, envoyer } = useEnvoi(onEnregistre);
    const total = Object.values(repartition).reduce((t, n) => t + n, 0);

    return (
        <Modale ouverte={ouverte} titre={`Répartition de « ${batiment.nom} »`} onFermer={onFermer} erreur={erreur} desactive={total > places}
            onValider={() => envoyer(() => definirProduction(batiment.id, { repartition: Object.fromEntries(Object.entries(repartition).filter(([, n]) => n > 0)) }))}
            occupe={occupe}>
            <p className="text-sm opacity-80">
                Le pâturage produit {places} items en tout, à répartir entre ceux de ses espèces. Ce qui n'est pas réparti l'est à parts égales.
            </p>
            <ul className="flex flex-col gap-1">
                {items.map((item) => (
                    <li key={item} className="flex items-center gap-3 rounded-xl px-3 py-2 bg-base-200">
                        <span className="flex-1">{labelItem(catalogue, item)}</span>
                        <Compteur label={labelItem(catalogue, item)} valeur={repartition[item]} max={repartition[item] + places - total}
                            onChange={(v) => setRepartition((prev) => ({ ...prev, [item]: v }))} />
                    </li>
                ))}
            </ul>
            <p className="text-sm">{total} / {places} réparti{total > 1 ? "s" : ""}</p>
        </Modale>
    );
}

export function ReceptionsModal({ ouverte, batiment, inventaire, catalogue, onFermer, onEnregistre }) {
    const emplacements = batiment.emplacements ?? catalogue.constantes.emplacements_par_batiment;
    const recevables = itemsRecevables(catalogue, batiment.type);
    const actuels = (batiment.receptions ?? []).map((r) => r.item);
    const compte = (liste, item) => liste.filter((i) => i === item).length;
    const [choix, setChoix] = useState(actuels);
    const { occupe, erreur, envoyer } = useEnvoi(onEnregistre);
    const dispo = libres(inventaire);
    // Ce que le bâtiment reçoit déjà (servi) lui revient s'il change d'avis
    const servis = (item) => (batiment.receptions ?? []).filter((r) => r.item === item && (r.statut === "servie" || r.statut === "alerte")).length;

    const changer = (item, valeur) => setChoix((prev) => {
        const autres = prev.filter((i) => i !== item);
        return [...autres, ...Array(valeur).fill(item)];
    });

    return (
        <Modale ouverte={ouverte} titre={`Items reçus par « ${batiment.nom} »`} onFermer={onFermer} erreur={erreur}
            onValider={() => envoyer(() => definirReceptions(batiment.id, choix))} occupe={occupe}>
            <p className="text-sm opacity-80">
                {batiment.label} reçoit {emplacements} items au plus, pris dans l'inventaire : +{catalogue.constantes.points_par_item} par item
                fini, +{catalogue.constantes.points_par_item_complexe} par item complexe ou sans source. Le même item peut revenir.
            </p>
            {recevables.length === 0 ? (
                <p className="italic opacity-70">Aucun item ne renforce ce bâtiment.</p>
            ) : (
                <ul className="flex flex-col gap-1">
                    {recevables.map((item) => {
                        const valeur = compte(choix, item.item);
                        const disponibles = (dispo[item.item] ?? 0) + servis(item.item);
                        return (
                            <li key={item.item} className={`flex items-center gap-3 rounded-xl px-3 py-2 bg-base-200 ${!valeur && !disponibles ? "opacity-60" : ""}`}>
                                <span className="flex-1 min-w-0">
                                    {item.label} <span className="text-xs opacity-70">+{item.points} {item.unite}</span>
                                </span>
                                <span className={`text-xs shrink-0 ${valeur > disponibles ? "text-error" : "opacity-70"}`}>
                                    {disponibles} disponible{disponibles > 1 ? "s" : ""}
                                </span>
                                <Compteur label={item.label} valeur={valeur} max={valeur + emplacements - choix.length} onChange={(v) => changer(item.item, v)} />
                            </li>
                        );
                    })}
                </ul>
            )}
            <p className="text-sm">{choix.length} / {emplacements} emplacement{emplacements > 1 ? "s" : ""}</p>
        </Modale>
    );
}
