import { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import CaseItem from "@/components/scoreRp/CaseItem";
import { STATUTS_DEMANDE, iconeBatiment, labelItem, nombreScore, pointsListe } from "@/config/scoreRp";
import { concerne } from "@/utils/scoreVille";

// ===== Carte d'un bâtiment =====
// Son nom, ce qu'il rapporte et ses cases : ce qu'il produit ou reçoit, les places vides, et en rouge ce qui n'est pas
// servi. Toute la carte ouvre sa fenêtre (onOuvrir, pour les dirigeants). Un visiteur ne voit ni cases ni production :
// l'API ne les lui donne pas.
// GroupeLogements : des logements identiques en une seule carte, que l'on déplie pour en ouvrir un.

const SERVIS = new Set(["servie", "alerte"]);

function Points({ points, actif = true, chacun = false }) {
    if (!actif) return <span className="badge badge-sm badge-error badge-soft shrink-0">Ne compte pas</span>;
    const liste = pointsListe(points);
    if (!liste.length) return null;
    return (
        <span className="flex flex-col items-end shrink-0 tabular-nums font-semibold leading-tight">
            {liste.map(({ unite, valeur }) => (
                <span key={unite} className={valeur < 0 ? "opacity-70" : ""} title={valeur < 0 ? "Les habitants qui y travaillent" : undefined}>
                    {valeur < 0 ? "−" : "+"}{nombreScore(Math.abs(valeur))} {unite}
                </span>
            ))}
            {chacun ? <span className="text-xs font-normal opacity-70">au total</span> : null}
        </span>
    );
}

// Les cases d'un bâtiment : [{ item, nombre?, etat, label }]
function casesDe(batiment) {
    const cases = [];
    for (const [item, n] of Object.entries(batiment.production ?? {})) if (n > 0) cases.push({ item, nombre: n });
    if (batiment.categorie === "bonus") {
        for (const r of batiment.recettes ?? []) {
            for (let i = 0; i < r.quantite; i++) {
                cases.push({ item: r.item, etat: i >= r.produits ? "manque" : r.statut === "alerte" ? "alerte" : null });
            }
        }
        while (cases.length < (batiment.production_max ?? 0)) cases.push({ item: null });
    } else if (batiment.item) {
        cases.push({ item: batiment.item, nombre: 1 });
    }
    if (batiment.receptions) {
        for (const r of batiment.receptions) cases.push({ item: r.item, etat: !SERVIS.has(r.statut) ? "manque" : r.statut === "alerte" ? "alerte" : null });
        for (let i = batiment.receptions.length; i < batiment.emplacements; i++) cases.push({ item: null });
    }
    return cases;
}

const texteCase = (catalogue, { item, nombre, etat }) => (item === null ? "Emplacement vide"
    : `${nombre ? `${nombre} × ` : ""}${labelItem(catalogue, item)}${etat === "manque" ? ", en manque" : etat === "alerte" ? ", en alerte" : ""}`);

function Cases({ batiment, catalogue, libres }) {
    const cases = casesDe(batiment);
    const produit = Object.keys(batiment.production ?? {})[0] ?? batiment.item;
    const manque = (batiment.manque ?? []).map((m) => `${m.nombre} × ${m.label.toLowerCase()}`).join(", ");
    // L'état le plus utile à dire quand rien ne manque dans l'inventaire (connexion coupée, liaison absente…)
    const statuts = [...(batiment.receptions ?? []), ...(batiment.recettes ?? []).filter((r) => r.quantite > 0)].map((r) => r.statut);
    const statut = ["sans_liaison", "suspendue", "alerte"].find((s) => statuts.includes(s));
    if (!cases.length && !(batiment.anomalies ?? []).length) return null;
    return (
        <div className="flex flex-col gap-1.5" data-production={batiment.id}>
            <span className="flex flex-wrap items-center gap-1.5">
                {cases.map((c, index) => <CaseItem key={index} item={c.item} nombre={c.nombre ?? null} etat={c.etat ?? null} label={texteCase(catalogue, c)} />)}
                {produit ? <span className="text-sm opacity-70 ml-1" title="Reste dans l'inventaire">{libres[produit] ?? 0} libre{(libres[produit] ?? 0) > 1 ? "s" : ""}</span> : null}
            </span>
            {manque ? <span className="text-sm font-semibold text-error">Manque {manque}</span> : null}
            {statut ? <span className={`badge badge-sm badge-soft ${STATUTS_DEMANDE[statut].classe}`} title={STATUTS_DEMANDE[statut].aide}>{STATUTS_DEMANDE[statut].texte}</span> : null}
            {(batiment.anomalies ?? []).map((message) => (
                <span key={message} className="text-sm text-error flex items-start gap-1.5"><FontAwesomeIcon icon="fa-solid fa-triangle-exclamation" className="mt-1" />{message}</span>
            ))}
        </div>
    );
}

export function CarteBatiment({ batiment, catalogue, libres, misEnAvant = null, onOuvrir = null }) {
    const type = catalogue.batiments.find((t) => t.type === batiment.type);
    const enManque = casesDe(batiment).some((c) => c.etat === "manque") || (batiment.anomalies ?? []).length > 0;
    const infos = [
        batiment.nom !== batiment.label ? batiment.label : null,
        batiment.religion?.title,
        batiment.animaux ? Object.entries(batiment.animaux).map(([e, n]) => `${n} ${catalogue.especes.find((x) => x.espece === e)?.label.toLowerCase() ?? e}`).join(", ") : null,
        batiment.interieur_remparts ? "dans les remparts" : null,
        type?.effet && !pointsListe(batiment.points).length ? type.effet : null,
    ].filter(Boolean);
    return (
        <li
            className={`carte-batiment ${enManque ? "carte-manque" : ""} ${misEnAvant && !concerne(batiment, misEnAvant) ? "carte-pale" : ""} ${onOuvrir ? "carte-active" : ""}`}
            data-batiment={batiment.id}
        >
            <div className="flex items-start gap-2.5 min-w-0">
                <FontAwesomeIcon icon={iconeBatiment(batiment.type, batiment.categorie)} className="mt-1 opacity-70 shrink-0" fixedWidth />
                <div className="flex-1 min-w-0 leading-snug">
                    {onOuvrir
                        ? <button type="button" className="carte-lien font-semibold break-words text-left" onClick={() => onOuvrir(batiment)}>{batiment.nom}</button>
                        : <span className="font-semibold break-words">{batiment.nom}</span>}
                    {infos.length ? <p className="text-sm opacity-70 break-words">{infos.join(" · ")}</p> : null}
                    {batiment.commerce ? <p className="text-sm opacity-80">Exploité par <a href={`/commerce/${batiment.commerce.id}#sources`} className="link relative z-1">{batiment.commerce.title}</a></p> : null}
                    {batiment.occupe ? <span className="badge badge-sm badge-warning mt-1" title="Ne rapporte plus que la moitié de ses points ; ses items ne valent que la moitié">Occupé{batiment.occupe_par ? ` par ${batiment.occupe_par.title}` : ""}</span> : null}
                </div>
                <Points points={batiment.points} actif={batiment.actif} />
            </div>
            <Cases batiment={batiment} catalogue={catalogue} libres={libres} />
        </li>
    );
}

export function GroupeLogements({ batiments, catalogue, libres, misEnAvant = null, onOuvrir = null }) {
    const [deplie, setDeplie] = useState(false);
    const modele = batiments[0];
    const total = Object.fromEntries(["UC", "UM", "UR_total"].map((u) => [u, batiments.reduce((t, b) => t + (b.points?.[u] ?? 0), 0)]));
    // Les noms donnés, pour retrouver un logement que l'on vient de déclarer
    const noms = batiments.filter((b) => b.nom !== b.label).map((b) => b.nom);
    const enManque = casesDe(modele).some((c) => c.etat === "manque");
    const carte = (
        <li
            className={`carte-batiment carte-active carte-groupe ${enManque ? "carte-manque" : ""} ${misEnAvant && !concerne(modele, misEnAvant) ? "carte-pale" : ""}`}
            data-groupe={modele.type}
        >
            <div className="flex items-start gap-2.5 min-w-0">
                <FontAwesomeIcon icon={iconeBatiment(modele.type, modele.categorie)} className="mt-1 opacity-70 shrink-0" fixedWidth />
                <div className="flex-1 min-w-0 leading-snug">
                    <button type="button" className="carte-lien font-semibold text-left" aria-expanded={deplie} onClick={() => setDeplie(!deplie)}>
                        {batiments.length} × {modele.label}
                    </button>
                    {noms.length ? <p className="text-sm opacity-70 break-words">{noms.slice(0, 3).join(", ")}{noms.length > 3 ? ` et ${noms.length - 3} autre${noms.length > 4 ? "s" : ""}` : ""}</p> : null}
                    {modele.interieur_remparts ? <p className="text-sm opacity-70">Dans les remparts</p> : null}
                </div>
                <Points points={total} chacun />
            </div>
            <div className="flex items-end justify-between gap-2">
                {/* Le manque se compte bâtiment par bâtiment : il se lit en dépliant */}
                <Cases batiment={{ ...modele, id: `groupe-${modele.id}`, manque: [] }} catalogue={catalogue} libres={libres} />
                <span className="text-sm opacity-80 flex items-center gap-1.5 ml-auto whitespace-nowrap" aria-hidden="true">
                    {deplie ? "Regrouper" : "Voir chacun"}<FontAwesomeIcon icon={deplie ? "fa-solid fa-chevron-up" : "fa-solid fa-chevron-down"} size="sm" />
                </span>
            </div>
        </li>
    );
    return (
        <>
            {carte}
            {deplie ? batiments.map((b) => <CarteBatiment key={b.id} batiment={b} catalogue={catalogue} libres={libres} misEnAvant={misEnAvant} onOuvrir={onOuvrir} />) : null}
        </>
    );
}
