import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { alerte } from "@/utils/alerte";

import TitleH2 from "@/components/ui/TitleH2";
import EtatVide from "@/components/ui/EtatVide";
import Modale from "@/components/scoreRp/Modale";
import Choix from "@/components/ui/Choix";
import InputDateRp from "@/components/temps/InputDateRp";
import { annulerCession, cederScoreRp, getCommerceCivilisation } from "@/services/api";
import { STATUTS_DEMANDE } from "@/config/scoreRp";
import { alerteErreur, messageErreur } from "@/utils/alerteErreur";

// ===== Commerce d'une civilisation (système de production) =====
// Réservé aux membres de la civilisation (l'API répond 403 aux autres : la section ne s'affiche pas).
// Deux civilisations reliées par une liaison commerciale (route avec caravanier, ou liaison maritime avec un bateau
// dans le port de celle qui cède) peuvent se céder des items libres de leur inventaire, jusqu'à une date RP fixée par
// celle qui cède. Les items quittent aussitôt l'inventaire du réseau du cédant et arrivent dans celui de la ville
// choisie chez l'acheteur, où ses bâtiments s'en servent comme des siens. L'acheteur peut y renoncer à tout moment ; à
// la date prévue, tout revient au cédant. Sans liaison commerciale ouverte, la cession court toujours mais rien ne passe.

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

function EtatCession({ cession }) {
    if (cession.status !== "active") return null;
    if (cession.lien === "occupee") return <span className="badge badge-sm badge-warning badge-soft" title="Chaque item ne rapporte que la moitié de ses points">Liaison occupée</span>;
    const info = STATUTS_DEMANDE[cession.statut];
    if (!info || cession.statut === "servie") return null;
    return <span className={`badge badge-sm badge-soft ${info.classe}`} title={info.aide}>{info.texte}</span>;
}

const lienVille = (ville) => ville?.id ? <a href={`/ville/${ville.id}#inventaire`} className="link link-hover">{ville.title}</a> : (ville?.title ?? "ville disparue");

function LigneCession({ cession, actions }) {
    const donnee = cession.sens === "donnee";
    const autre = donnee ? cession.acheteur : cession.cedant;
    return (
        <li className="flex flex-col gap-1 ligne-fiche py-2" data-cession={cession.id}>
            <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="font-semibold">{cession.nombre} × {cession.label}</span>
                <span className="text-xs opacity-70">{lienVille(cession.cedant_ville)} → {lienVille(cession.acheteur_ville)}</span>
                <span className="flex-1" />
                <EtatCession cession={cession} />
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
                {cession.status === "active" ? <span>{cession.servies} / {cession.nombre} livré{cession.nombre > 1 ? "s" : ""}</span> : null}
            </div>
            {actions && cession.status === "active" && !donnee ? (
                <div className="flex gap-2">
                    <button type="button" className="btn btn-xs btn-ghost text-error" onClick={() => actions.renoncer(cession)}>
                        <FontAwesomeIcon icon="fa-solid fa-xmark" />Renoncer
                    </button>
                </div>
            ) : null}
        </li>
    );
}

// Arrivée depuis une petite annonce (pages/annonces) : ?cession=<annonce>&item=&nombre=&acheteur=#commerce
function lireAnnonce() {
    const params = new URLSearchParams(window.location.search);
    const annonce = Number(params.get("cession"));
    return annonce ? { annonce, item: params.get("item"), nombre: Number(params.get("nombre")) || 1, acheteur: Number(params.get("acheteur")) } : null;
}

// Ce qui empêche de préparer la cession demandée, ou null
function obstacleAnnonce(donnees, demande) {
    if (!donnees.peut_modifier) return "Seuls les dirigeants de cette civilisation peuvent céder ses items.";
    if (!donnees.partenaires.some((p) => p.id === demande.acheteur && p.vers)) return "Il manque une liaison commerciale vers cette civilisation : reliez vos villes par une route avec caravanier, ou par une liaison maritime avec un bateau dans votre port.";
    if (!donnees.offres.some((o) => o.items.some((i) => i.item === demande.item))) return "Cet item n'est pas libre dans votre inventaire.";
    return null;
}

function CederModal({ ouverte, donnees, demande = null, onFermer, onEnregistre }) {
    const acheteurs = donnees.partenaires.filter((p) => p.vers);
    const [reseau, setReseau] = useState(() => String((demande && donnees.offres.find((o) => o.items.some((i) => i.item === demande.item)))?.reseau ?? donnees.offres[0]?.reseau ?? ""));
    const offre = donnees.offres.find((o) => String(o.reseau) === reseau);
    const [item, setItem] = useState(() => demande?.item ?? donnees.offres[0]?.items[0]?.item ?? "");
    const [acheteur, setAcheteur] = useState(() => String(demande?.acheteur ?? acheteurs[0]?.id ?? ""));
    const partenaire = acheteurs.find((p) => String(p.id) === acheteur);
    const [arrivee, setArrivee] = useState("");
    const [nombre, setNombre] = useState(() => Math.max(1, Math.min(demande?.nombre ?? 1, offre?.items.find((i) => i.item === item)?.libre ?? 1)));
    const [fin, setFin] = useState(() => ajouterMoisRp(donnees.date_rp_du_jour, 12));
    const [occupe, setOccupe] = useState(false);
    const [erreur, setErreur] = useState(null);
    const choisi = offre?.items.find((i) => i.item === item);
    // Ville d'arrivée : par défaut, la première au bout d'une liaison commerciale
    const villeArrivee = arrivee || String(partenaire?.villes?.[0]?.id ?? "");

    const enregistrer = async () => {
        setOccupe(true);
        setErreur(null);
        try {
            onEnregistre(await cederScoreRp({
                ville_id: offre.villes[0].id, acheteur_id: Number(acheteur), acheteur_ville_id: villeArrivee ? Number(villeArrivee) : null,
                item, nombre, fin_rp: fin, annonce_id: demande?.annonce ?? null,
            }));
        } catch (error) {
            setErreur(messageErreur(error));
        } finally {
            setOccupe(false);
        }
    };

    return (
        <Modale ouverte={ouverte} titre="Céder à une civilisation voisine" onFermer={onFermer} onValider={enregistrer} valider="Céder" erreur={erreur}
            occupe={occupe} desactive={!choisi || !acheteur || !fin || nombre < 1 || nombre > (choisi?.libre ?? 0)}>
            <p className="text-sm opacity-80">
                Les items cédés quittent votre inventaire jusqu'à la date choisie : vous ne pourrez ni les reprendre avant, ni cesser de
                les produire. Ils arrivent dans l'inventaire de la ville choisie, et la civilisation qui les reçoit peut y renoncer.
            </p>
            {donnees.offres.length > 1 ? (
                <Choix
                    label="Depuis"
                    name="commerce-reseau"
                    options={donnees.offres.map((o) => ({ value: String(o.reseau), label: o.villes.map((v) => v.title).join(", ") }))}
                    value={reseau}
                    required
                    onChange={(v) => { setReseau(v); setItem(donnees.offres.find((o) => String(o.reseau) === v)?.items[0]?.item ?? ""); setNombre(1); }}
                />
            ) : null}
            <div className="flex flex-col gap-1">
                <span className="label-text">Ce que vous cédez</span>
                <Choix
                    label="Ce que vous cédez"
                    name="commerce-item"
                    forme="liste"
                    options={(offre?.items ?? []).map((i) => ({ value: i.item, label: i.label, detail: `${i.libre} libre${i.libre > 1 ? "s" : ""}` }))}
                    value={item}
                    required
                    onChange={(v) => { setItem(v); setNombre(1); }}
                />
            </div>
            <div className="flex flex-col gap-1">
                <span className="label-text">À</span>
                <Choix
                    label="À"
                    name="commerce-acheteur"
                    options={acheteurs.map((p) => ({ value: String(p.id), label: p.title, couleur: p.color || null, aide: p.vers === "occupee" ? "Liaison occupée" : null }))}
                    value={acheteur}
                    required
                    onChange={(v) => { setAcheteur(v); setArrivee(""); }}
                />
            </div>
            {(partenaire?.villes ?? []).length > 1 ? (
                <div className="flex flex-col gap-1">
                    <span className="label-text">Où arrivent les items</span>
                    <Choix
                        label="Où arrivent les items"
                        name="commerce-arrivee"
                        options={partenaire.villes.map((v) => ({ value: String(v.id), label: v.title, aide: v.reliee ? "Au bout d'une liaison commerciale" : null }))}
                        value={villeArrivee}
                        required
                        onChange={setArrivee}
                    />
                </div>
            ) : null}
            <label className="form-control">
                <span className="label-text">Nombre</span>
                <input type="number" className="input input-bordered w-full" min={1} max={choisi?.libre ?? 1} value={nombre}
                    onChange={(e) => setNombre(Number(e.target.value))} />
            </label>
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

export default function CommerceSection({ civilisationId }) {
    const [donnees, setDonnees] = useState(null);
    const [modale, setModale] = useState(null);
    const [demande] = useState(lireAnnonce);

    useEffect(() => {
        let actif = true;
        getCommerceCivilisation(civilisationId)
            .then((data) => {
                if (!actif) return;
                setDonnees(data);
                if (demande && !obstacleAnnonce(data, demande)) setModale({ mode: "ceder", demande, cle: Date.now() });
            })
            .catch(() => { if (actif) setDonnees(null); });
        return () => { actif = false; };
    }, [civilisationId, demande]);

    if (!donnees) return null;
    const { partenaires, offres, recues, closes } = donnees;
    const donneesCedees = donnees.donnees;
    // Rien à montrer : ni liaison commerciale, ni rien à céder, ni cession
    if (!demande && !partenaires.length && !offres.length && !donneesCedees.length && !recues.length && !closes.length) return null;

    const peutCeder = donnees.peut_modifier && offres.length > 0 && partenaires.some((p) => p.vers);
    const enregistre = (data) => {
        setDonnees(data);
        // Annonce conclue : recharger la page ne rouvre pas la cession
        if (modale?.demande) window.history.replaceState(null, "", `${window.location.pathname}#commerce`);
        setModale(null);
    };
    const ouvrir = (mode, cession = null) => setModale({ mode, cession, cle: Date.now() });

    const renoncer = async (cession) => {
        const reponse = await alerte({
            icon: "warning",
            title: "Renoncer à cette cession ?",
            text: "Les items quittent aussitôt votre inventaire et reviennent à la civilisation qui les a cédés : ce que vos bâtiments en faisaient passe en manque. Elle en est prévenue.",
            showCancelButton: true, confirmButtonText: "Renoncer", cancelButtonText: "Annuler",
        });
        if (!reponse.isConfirmed) return;
        try {
            setDonnees(await annulerCession(cession.id, civilisationId));
        } catch (error) {
            alerteErreur("Action impossible", error);
        }
    };
    const actions = donnees.peut_modifier ? { renoncer } : null;

    return (
        <section id="commerce" className="flex flex-col gap-3 w-full scroll-mt-24">
            <TitleH2 text="Commerce" icon="fas fa-scale-balanced" aide="commerce_score_rp" />
            {demande && obstacleAnnonce(donnees, demande) ? (
                <p role="status" className="alert alert-warning text-sm">Cession demandée par une petite annonce : {obstacleAnnonce(donnees, demande)}</p>
            ) : null}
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
                    aide="Pour céder des items de votre inventaire, reliez l'une de vos villes à une civilisation voisine par une route avec caravanier, ou par une liaison maritime avec un bateau dans votre port."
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
                    <span>Libres : {offres.map((o) => `${o.items.map((i) => `${i.libre} × ${i.label}`).join(", ")}${offres.length > 1 ? ` (${o.villes.map((v) => v.title).join(", ")})` : ""}`).join(" ; ")}.</span>
                </p>
            ) : null}
            {[["Reçues", recues], ["Cédées", donneesCedees]].map(([titre, liste]) => liste.length ? (
                <div key={titre} className="flex flex-col gap-1">
                    <h3 className="font-semibold">{titre}</h3>
                    <ul className="flex flex-col">
                        {liste.map((cession) => <LigneCession key={cession.id} cession={cession} actions={actions} />)}
                    </ul>
                </div>
            ) : null)}
            {closes.length ? (
                <details className="text-sm">
                    <summary className="cursor-pointer opacity-70">Cessions terminées ({closes.length})</summary>
                    <ul className="flex flex-col">
                        {closes.map((cession) => <LigneCession key={cession.id} cession={cession} actions={null} />)}
                    </ul>
                </details>
            ) : null}

            {modale?.mode === "ceder" ? (
                <CederModal key={modale.cle} ouverte donnees={donnees} demande={modale.demande} onFermer={() => setModale(null)} onEnregistre={enregistre} />
            ) : null}
        </section>
    );
}
