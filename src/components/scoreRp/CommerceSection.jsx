import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { alerte } from "@/utils/alerte";

import TitleH2 from "@/components/ui/TitleH2";
import EtatVide from "@/components/ui/EtatVide";
import Modale from "@/components/scoreRp/Modale";
import Choix from "@/components/ui/Choix";
import InputDateRp from "@/components/temps/InputDateRp";
import { annulerCession, cederScoreRp, getCommerceCivilisation, getScoreCatalogue, utiliserCession } from "@/services/api";
import { iconeBatiment } from "@/config/scoreRp";
import { alerteErreur } from "@/utils/alerteErreur";

// ===== Commerce d'une civilisation (score RP, lot 7) =====
// Réservé aux membres de la civilisation (l'API répond 403 aux autres : la section ne s'affiche pas).
// Deux civilisations reliées par une liaison commerciale (route avec caravanier, ou liaison maritime avec un bateau
// dans le port de celle qui cède) peuvent se céder des places libres de sources (items bruts) et des bonus inutilisés
// (items finis), jusqu'à une date RP fixée par celle qui cède. La cession réserve aussitôt ces places ou ces bonus ;
// celle qui les reçoit les branche sur ses propres bâtiments, et peut y renoncer à tout moment. À la date prévue, tout
// revient au cédant. Sans liaison commerciale ouverte, la cession court toujours mais rien ne passe.

const DUREES = [["1 mois", 1], ["6 mois", 6], ["1 an", 12], ["2 ans", 24]];
const JOURS_PAR_MOIS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const deux = (n) => String(n).padStart(2, "0");

// « 0010-12-26 » + 2 mois RP → « 0011-02-26 » (calendrier RP de 365 jours)
function ajouterMoisRp(iso, mois) {
    const [an, m, j] = iso.split("-").map(Number);
    const total = an * 12 + (m - 1) + mois;
    const nouveauMois = total % 12;
    const jour = Math.min(j, JOURS_PAR_MOIS[nouveauMois]);
    return `${String(Math.floor(total / 12)).padStart(4, "0")}-${deux(nouveauMois + 1)}-${deux(jour)}`;
}

const labelItem = (catalogue, item) => catalogue.items_bruts.find((i) => i.item === item)?.label
    ?? catalogue.items_finis.find((i) => i.item === item)?.label ?? item;

const quantite = (nature, n) => nature === "place" ? `${n} place${n > 1 ? "s" : ""}` : `${n} bonus`;

function Batiment({ batiment }) {
    if (!batiment) return <span className="italic">bâtiment supprimé</span>;
    return (
        <span className="inline-flex items-center gap-1 min-w-0">
            <FontAwesomeIcon icon={iconeBatiment(batiment.type, batiment.categorie)} className="opacity-70" />
            <span className="font-semibold">{batiment.nom}</span>
            <span className="text-xs opacity-60">
                {batiment.label} · {batiment.ville_id ? <a href={`/ville/${batiment.ville_id}#batiments`} className="link link-hover">{batiment.ville}</a> : batiment.ville}
            </span>
        </span>
    );
}

function EtatLien({ cession }) {
    if (cession.status !== "active") return null;
    if (!cession.valide) return <span className="badge badge-sm badge-error badge-soft">Règle enfreinte</span>;
    if (cession.lien === "occupee") return <span className="badge badge-sm badge-warning badge-soft" title="Chaque item ne rapporte que +1">Liaison occupée</span>;
    if (!cession.lien) return <span className="badge badge-sm badge-neutral badge-soft" title="Rien ne passe tant que la liaison commerciale est coupée ou absente">Pas de liaison</span>;
    return null;
}

function LigneCession({ cession, catalogue, actions }) {
    const donnee = cession.sens === "donnee";
    const autre = donnee ? cession.acheteur : cession.cedant;
    const items = cession.items.map((item) => labelItem(catalogue, item).toLowerCase()).join(" ou ");
    return (
        <li className="flex flex-col gap-1 ligne-fiche py-2" data-cession={cession.id}>
            <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="font-semibold">{quantite(cession.nature, cession.nombre)}</span>
                <span className="opacity-70">de</span>
                <Batiment batiment={cession.batiment} />
                <span className="text-xs opacity-70">({items})</span>
                <span className="flex-1" />
                <EtatLien cession={cession} />
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs opacity-80">
                <span>
                    <FontAwesomeIcon icon={donnee ? "fa-solid fa-arrow-right" : "fa-solid fa-arrow-left"} className="mr-1" />
                    {donnee ? "Cédé à " : "Reçu de "}
                    {autre ? <a href={`/civilisation/${autre.id}`} className="link link-hover">{autre.title}</a> : "une civilisation disparue"}
                </span>
                {cession.status === "active"
                    ? <span>jusqu'au {cession.fin_rp_texte}</span>
                    : <span>{cession.status === "terminee" ? "terminée" : "annulée"} (fin prévue le {cession.fin_rp_texte})</span>}
                {cession.status === "active" ? <span>{cession.servies} / {cession.nombre} utilisé{cession.nombre > 1 ? "s" : ""}</span> : null}
                {cession.usage.length ? (
                    <span>→ {cession.usage.map((u) => `${u.nombre > 1 ? `${u.nombre} × ` : ""}${u.nom}`).join(", ")}</span>
                ) : null}
            </div>
            {actions && cession.status === "active" && !donnee ? (
                <div className="flex gap-2">
                    <button type="button" className="btn btn-xs btn-primary" onClick={() => actions.brancher(cession)}>
                        <FontAwesomeIcon icon="fa-solid fa-plug" />Brancher
                    </button>
                    <button type="button" className="btn btn-xs btn-ghost text-error" onClick={() => actions.renoncer(cession)}>
                        <FontAwesomeIcon icon="fa-solid fa-xmark" />Renoncer
                    </button>
                </div>
            ) : null}
        </li>
    );
}

function CederModal({ ouverte, donnees, catalogue, onFermer, onEnregistre }) {
    const acheteurs = donnees.partenaires.filter((p) => p.vers);
    const [offre, setOffre] = useState(() => donnees.offres[0] ? `${donnees.offres[0].nature}-${donnees.offres[0].id}` : "");
    const [acheteur, setAcheteur] = useState(() => acheteurs[0]?.id ?? "");
    const [nombre, setNombre] = useState(1);
    const [fin, setFin] = useState(() => ajouterMoisRp(donnees.date_rp_du_jour, 12));
    const [occupe, setOccupe] = useState(false);
    const choisie = donnees.offres.find((o) => `${o.nature}-${o.id}` === offre);

    const enregistrer = async () => {
        setOccupe(true);
        try {
            onEnregistre(await cederScoreRp({ batiment_id: choisie.id, acheteur_id: Number(acheteur), nombre, fin_rp: fin }));
        } catch (error) {
            alerteErreur("Cession impossible", error);
        } finally {
            setOccupe(false);
        }
    };

    return (
        <Modale ouverte={ouverte} titre="Céder à une civilisation voisine" onFermer={onFermer} onValider={enregistrer} valider="Céder"
            occupe={occupe} desactive={!choisie || !acheteur || !fin || nombre < 1 || nombre > (choisie?.nombre ?? 0)}>
            <p className="text-sm opacity-80">
                Les places ou bonus cédés sont réservés jusqu'à la date choisie : vous ne pourrez ni les reprendre avant, ni supprimer
                le bâtiment. La civilisation qui les reçoit les branche sur ses propres bâtiments, et peut y renoncer.
            </p>
            <div className="flex flex-col gap-1">
                <span className="label-text">Ce que vous cédez</span>
                <Choix
                    label="Ce que vous cédez"
                    name="commerce-offre"
                    forme="liste"
                    options={donnees.offres.map((o) => ({
                        value: `${o.nature}-${o.id}`,
                        label: `${o.nom} (${o.label}, ${o.ville})`,
                        aide: o.items.map((item) => labelItem(catalogue, item).toLowerCase()).join(" ou "),
                        detail: o.nature === "place" ? `${o.nombre} place${o.nombre > 1 ? "s" : ""} libre${o.nombre > 1 ? "s" : ""}` : `${o.nombre} bonus inutilisé${o.nombre > 1 ? "s" : ""}`,
                    }))}
                    value={offre}
                    required
                    onChange={(v) => { setOffre(v); setNombre(1); }}
                />
            </div>
            <div className="flex flex-col gap-1">
                <span className="label-text">À</span>
                <Choix
                    label="À"
                    name="commerce-acheteur"
                    options={acheteurs.map((p) => ({ value: p.id, label: p.title, couleur: p.color || null, aide: p.vers === "occupee" ? "Liaison occupée" : null }))}
                    value={acheteur}
                    required
                    onChange={setAcheteur}
                />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="form-control">
                    <span className="label-text">Nombre</span>
                    <input type="number" className="input input-bordered w-full" min={1} max={choisie?.nombre ?? 1} value={nombre}
                        onChange={(e) => setNombre(Number(e.target.value))} />
                </label>
            </div>
            <label className="form-control">
                <span className="label-text">Jusqu'au (date RP, comprise)</span>
                <InputDateRp value={fin} min={donnees.date_rp_du_jour} className="input input-bordered w-full" onChange={(e) => setFin(e.target.value)} />
            </label>
            <div className="flex flex-wrap gap-2">
                {DUREES.map(([label, mois]) => (
                    <button key={label} type="button" className="btn btn-xs" onClick={() => setFin(ajouterMoisRp(donnees.date_rp_du_jour, mois))}>{label}</button>
                ))}
            </div>
        </Modale>
    );
}

function BrancherModal({ ouverte, cession, donnees, catalogue, onFermer, onEnregistre }) {
    const [nombres, setNombres] = useState(() => Object.fromEntries(cession.usage.map((u) => [u.id, u.nombre])));
    const [occupe, setOccupe] = useState(false);
    const place = cession.nature === "place";
    const item = catalogue.items_finis.find((i) => i.item === cession.items[0]);
    const maxSources = catalogue.constantes.items_bruts_max_par_bonus;
    const maxItems = catalogue.constantes.items_finis_max_par_batiment;
    const deja = Object.fromEntries(cession.usage.map((u) => [u.id, u.nombre]));
    const candidats = donnees.candidats.filter((c) => place
        ? c.categorie === "bonus" && c.accepte.some((a) => cession.items.includes(a))
        : item?.donne_a.includes(c.type));
    const utilises = Object.values(nombres).reduce((total, n) => total + (n || 0), 0);

    const changer = (id, valeur, maximum) => setNombres((prev) => ({ ...prev, [id]: Math.min(maximum, Math.max(0, valeur)) }));

    const enregistrer = async () => {
        setOccupe(true);
        try {
            const cibles = Object.entries(nombres).filter(([, n]) => n > 0).map(([id, n]) => ({ batiment_id: Number(id), nombre: n }));
            onEnregistre(await utiliserCession(cession.id, cibles));
        } catch (error) {
            alerteErreur("Répartition non enregistrée", error);
        } finally {
            setOccupe(false);
        }
    };

    return (
        <Modale ouverte={ouverte} titre={`Brancher : ${cession.batiment?.nom ?? "cession"}`} onFermer={onFermer} onValider={enregistrer}
            occupe={occupe} desactive={utilises > cession.nombre}>
            <p className="text-sm opacity-80">
                {place
                    ? `Chaque place alimente l'un de vos bâtiments à bonus (une seule par bâtiment, ${maxSources} sources au plus), qui produit alors un item fini de plus.`
                    : `Chaque bonus renforce l'un de vos bâtiments (${maxItems} items au plus par bâtiment) : +${catalogue.constantes.points_par_item} ${item?.unite ?? ""}.`}
            </p>
            {candidats.length === 0 ? (
                <p className="italic opacity-70">Aucun de vos bâtiments ne peut s'en servir. Déclarez-en un d'abord.</p>
            ) : (
                <ul className="flex flex-col gap-1">
                    {candidats.map((c) => {
                        const valeur = nombres[c.id] ?? 0;
                        if (place) {
                            const pris = c.sources - (deja[c.id] ?? 0);
                            const bloque = !valeur && (pris >= maxSources || utilises >= cession.nombre);
                            return (
                                <li key={c.id}>
                                    <label className={`flex items-center gap-3 rounded-xl px-3 py-2 bg-base-200 ${bloque ? "opacity-50" : "cursor-pointer hover:bg-base-300"}`}>
                                        <input type="checkbox" className="checkbox checkbox-sm" checked={valeur > 0} disabled={bloque} onChange={() => changer(c.id, valeur ? 0 : 1, 1)} />
                                        <span className="flex-1 min-w-0"><Batiment batiment={c} /></span>
                                        <span className="text-xs opacity-70 shrink-0">{pris} source{pris > 1 ? "s" : ""} sur {maxSources}</span>
                                    </label>
                                </li>
                            );
                        }
                        const autres = (c.items_recus ?? 0) - (deja[c.id] ?? 0);
                        const maximum = Math.max(0, maxItems - autres);
                        return (
                            <li key={c.id} className="flex items-center gap-3 rounded-xl px-3 py-2 bg-base-200">
                                <span className="flex-1 min-w-0"><Batiment batiment={c} /></span>
                                <span className="join shrink-0">
                                    <button type="button" className="btn btn-sm join-item" disabled={valeur <= 0} onClick={() => changer(c.id, valeur - 1, maximum)} aria-label={`Un bonus de moins pour ${c.nom}`}>−</button>
                                    <span className="btn btn-sm join-item pointer-events-none tabular-nums w-10">{valeur}</span>
                                    <button type="button" className="btn btn-sm join-item" disabled={valeur >= maximum || utilises >= cession.nombre} onClick={() => changer(c.id, valeur + 1, maximum)} aria-label={`Un bonus de plus pour ${c.nom}`}>+</button>
                                </span>
                            </li>
                        );
                    })}
                </ul>
            )}
            <p className={`text-sm ${utilises > cession.nombre ? "text-error" : ""}`}>{utilises} / {cession.nombre} branché{cession.nombre > 1 ? "s" : ""}</p>
        </Modale>
    );
}

export default function CommerceSection({ civilisationId }) {
    const [donnees, setDonnees] = useState(null);
    const [catalogue, setCatalogue] = useState(null);
    const [modale, setModale] = useState(null);

    useEffect(() => {
        let actif = true;
        getCommerceCivilisation(civilisationId)
            .then((data) => { if (actif) setDonnees(data); })
            .catch(() => { if (actif) setDonnees(null); });
        getScoreCatalogue().then((data) => { if (actif) setCatalogue(data); }).catch(() => {});
        return () => { actif = false; };
    }, [civilisationId]);

    if (!donnees || !catalogue) return null;
    const { partenaires, offres, recues, closes } = donnees;
    const donneesCedees = donnees.donnees;
    // Rien à montrer : ni liaison commerciale, ni rien à céder, ni cession
    if (!partenaires.length && !offres.length && !donneesCedees.length && !recues.length && !closes.length) return null;

    const peutCeder = donnees.peut_modifier && offres.length > 0 && partenaires.some((p) => p.vers);
    const enregistre = (data) => { setDonnees(data); setModale(null); };
    const ouvrir = (mode, cession = null) => setModale({ mode, cession, cle: Date.now() });

    const renoncer = async (cession) => {
        const reponse = await alerte({
            icon: "warning",
            title: "Renoncer à cette cession ?",
            text: "Ce que vous y aviez branché s'arrête aussitôt, et les places ou bonus reviennent à la civilisation qui les a cédés. Elle en est prévenue.",
            showCancelButton: true, confirmButtonText: "Renoncer", cancelButtonText: "Annuler",
        });
        if (!reponse.isConfirmed) return;
        try {
            setDonnees(await annulerCession(cession.id, civilisationId));
        } catch (error) {
            alerteErreur("Action impossible", error);
        }
    };
    const actions = donnees.peut_modifier ? { brancher: (cession) => ouvrir("brancher", cession), renoncer } : null;

    return (
        <section id="commerce" className="flex flex-col gap-3 w-full scroll-mt-24">
            <TitleH2 text="Commerce" icon="fas fa-scale-balanced" aide="commerce_score_rp" />
            {partenaires.length ? (
                <p className="text-sm flex flex-wrap items-center gap-1">
                    <span className="opacity-70 mr-1">Liaisons commerciales :</span>
                    {partenaires.map((p) => (
                        <a key={p.id} href={`/civilisation/${p.id}`} className="badge badge-sm badge-ghost hover:badge-neutral"
                            title={[p.vers ? "vous pouvez lui céder" : null, p.depuis ? "elle peut vous céder" : null].filter(Boolean).join(", ")}>
                            {p.title} · {p.vers && p.depuis ? "⇄" : p.vers ? "→" : "←"}{p.vers === "occupee" || p.depuis === "occupee" ? " (occupée)" : ""}
                        </a>
                    ))}
                </p>
            ) : (
                <EtatVide
                    icon="fa-solid fa-route"
                    texte="Aucune liaison commerciale."
                    aide="Pour céder des places de source ou des bonus inutilisés, reliez l'une de vos villes à une civilisation voisine par une route avec caravanier, ou par une liaison maritime avec un bateau dans votre port."
                />
            )}
            {peutCeder ? (
                <div>
                    <button type="button" className="btn btn-sm btn-primary" onClick={() => ouvrir("ceder")}>
                        <FontAwesomeIcon icon="fa-solid fa-handshake" />Céder
                    </button>
                </div>
            ) : null}
            {offres.length ? (
                <p className="text-sm opacity-80 flex items-start gap-2">
                    <FontAwesomeIcon icon="fa-solid fa-box-open" className="mt-0.5" />
                    <span>À céder : {offres.map((o) => `${quantite(o.nature, o.nombre)} de ${o.nom}`).join(", ")}.</span>
                </p>
            ) : null}
            {[["Reçues", recues], ["Cédées", donneesCedees]].map(([titre, liste]) => liste.length ? (
                <div key={titre} className="flex flex-col gap-1">
                    <h3 className="font-semibold">{titre}</h3>
                    <ul className="flex flex-col">
                        {liste.map((cession) => <LigneCession key={cession.id} cession={cession} catalogue={catalogue} actions={actions} />)}
                    </ul>
                </div>
            ) : null)}
            {closes.length ? (
                <details className="text-sm">
                    <summary className="cursor-pointer opacity-70">Cessions terminées ({closes.length})</summary>
                    <ul className="flex flex-col">
                        {closes.map((cession) => <LigneCession key={cession.id} cession={cession} catalogue={catalogue} actions={null} />)}
                    </ul>
                </details>
            ) : null}

            {modale?.mode === "ceder" ? (
                <CederModal key={modale.cle} ouverte donnees={donnees} catalogue={catalogue} onFermer={() => setModale(null)} onEnregistre={enregistre} />
            ) : null}
            {modale?.mode === "brancher" ? (
                <BrancherModal key={modale.cle} ouverte cession={modale.cession} donnees={donnees} catalogue={catalogue} onFermer={() => setModale(null)} onEnregistre={enregistre} />
            ) : null}
        </section>
    );
}
