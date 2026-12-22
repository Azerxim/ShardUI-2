import { useState } from "react";

import Modale from "@/components/scoreRp/Modale";
import { definirProduction, definirReceptions } from "@/services/api";
import Choix from "@/components/ui/Choix";
import { itemsRecevables } from "@/config/scoreRp";
import { messageErreur } from "@/utils/alerteErreur";

// ===== Système de production : ce qu'un bâtiment produit ou reçoit =====
// Tout passe par l'inventaire du réseau de villes reliées (getScoreVille : inventaire) : un bâtiment ne se relie plus à
// un autre, il choisit ce qu'il produit ou reçoit, et l'API refuse ce que l'inventaire ne permet pas (« il manque… »).
// ProductionModal : combien un atelier produit de chacune de ses recettes (son maximum en tout), chaque item prenant
// ses ingrédients (« coton ou laine » : l'un ou l'autre).
// ChoixSourceModal : le type d'item brut qu'une source produit (un pâturage : parmi ceux de ses espèces).
// ReceptionsModal : les items finis ou complexes qu'un bâtiment civil, militaire ou religieux reçoit (ses
// emplacements, le même item peut revenir). Montées seulement quand elles s'ouvrent ; onEnregistre(score recalculé).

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
    const recettes = batiment.recettes ?? [];
    const [quantites, setQuantites] = useState(() => Object.fromEntries(recettes.map((r) => [r.item, r.quantite ?? 0])));
    const { occupe, erreur, envoyer } = useEnvoi(onEnregistre);
    const maximum = batiment.production_max ?? catalogue.constantes.production_max;
    const total = Object.values(quantites).reduce((t, n) => t + n, 0);
    const dispo = libres(inventaire);

    // Par ingrédient (« coton|laine » : l'un ou l'autre) : ce que les quantités choisies prennent, et ce qui est
    // disponible (l'inventaire libre, plus ce que l'atelier prend déjà : il lui revient s'il change d'avis)
    const ingredients = {};
    for (const recette of recettes) {
        for (const entree of recette.entrees) {
            const ligne = ingredients[entree.ingredient] ??= { label: entree.label, besoin: 0, deja: 0 };
            ligne.besoin += entree.nombre * (quantites[recette.item] ?? 0);
            ligne.deja += entree.nombre * (recette.produits ?? 0);
        }
    }
    const disponible = (cle) => cle.split("|").reduce((t, item) => t + (dispo[item] ?? 0), 0) + ingredients[cle].deja;

    return (
        <Modale ouverte={ouverte} titre={`Production de « ${batiment.nom} »`} onFermer={onFermer} erreur={erreur} desactive={total > maximum}
            onValider={() => envoyer(() => definirProduction(batiment.id, { productions: Object.fromEntries(Object.entries(quantites).filter(([, n]) => n > 0)) }))}
            occupe={occupe}>
            <p className="text-sm opacity-80">
                {batiment.label} produit {maximum} items au plus, toutes recettes confondues. Chaque item prend ses ingrédients dans
                l'inventaire et rapporte ses points au bâtiment qui le reçoit : +{catalogue.constantes.points_par_item} pour un item
                fini, +{catalogue.constantes.points_par_item_complexe} pour un item complexe.
            </p>
            <ul className="flex flex-col gap-1">
                {recettes.map((recette) => (
                    <li key={recette.item} className="flex items-center gap-3 rounded-xl px-3 py-2 bg-base-200" data-recette={recette.item}>
                        <span className="flex flex-col flex-1 min-w-0">
                            <span className="font-semibold">
                                {recette.label} <span className="text-xs font-normal opacity-70">+{recette.points} {recette.unite}{recette.complexe ? " · complexe" : ""}</span>
                            </span>
                            <span className="text-xs opacity-70">{recette.entrees.map((e) => `${e.nombre} ${e.label.toLowerCase()}`).join(" + ")}</span>
                        </span>
                        <Compteur label={recette.label} valeur={quantites[recette.item] ?? 0} max={(quantites[recette.item] ?? 0) + maximum - total}
                            onChange={(v) => setQuantites((prev) => ({ ...prev, [recette.item]: v }))} />
                    </li>
                ))}
            </ul>
            <p className="text-sm">{total} / {maximum} item{maximum > 1 ? "s" : ""}</p>
            <ul className="text-sm flex flex-col gap-1">
                {Object.entries(ingredients).filter(([, l]) => l.besoin > 0).map(([cle, ligne]) => {
                    const a = disponible(cle);
                    return (
                        <li key={cle} className={ligne.besoin > a ? "text-error" : "opacity-80"}>
                            {ligne.label} : {ligne.besoin} pris sur {a} disponible{a > 1 ? "s" : ""} dans l'inventaire
                        </li>
                    );
                })}
            </ul>
        </Modale>
    );
}

export function ChoixSourceModal({ ouverte, batiment, catalogue, onFermer, onEnregistre }) {
    const possibles = batiment.produits_possibles ?? [];
    const actuel = Object.keys(batiment.production ?? {})[0] ?? "";
    const [item, setItem] = useState(actuel);
    const { occupe, erreur, envoyer } = useEnvoi(onEnregistre);
    const places = Object.values(batiment.production ?? {})[0] ?? catalogue.constantes.places_par_source;

    return (
        <Modale ouverte={ouverte} titre={`Production de « ${batiment.nom} »`} onFermer={onFermer} erreur={erreur} desactive={!item}
            onValider={() => envoyer(() => definirProduction(batiment.id, { item }))} occupe={occupe}>
            <p className="text-sm opacity-80">
                {batiment.label} produit {places} items d'un seul type dans l'inventaire.
                {batiment.type === "paturage" ? " Un pâturage produit ce que donnent ses espèces." : ""}
            </p>
            <Choix label="Ce qu'elle produit" name={`produit-${batiment.id}`} champ="produit" required value={item} onChange={setItem}
                options={possibles.map((p) => ({ value: p.item, label: p.label }))} />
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
                {batiment.label} reçoit {emplacements} item{emplacements > 1 ? "s" : ""} au plus, pris dans l'inventaire : +{catalogue.constantes.points_par_item} par item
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
