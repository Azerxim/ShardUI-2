import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { alerte } from "@/utils/alerte";

import TitleH2 from "@/components/ui/TitleH2";
import Modale from "@/components/scoreRp/Modale";
import Choix from "@/components/ui/Choix";
import { iconeBatiment } from "@/config/scoreRp";
import { actionOccupation, declarerOccupation, getCiblesOccupation, getOccupationsGuerre } from "@/services/api";
import { alerteErreur } from "@/utils/alerteErreur";

// ===== Occupations d'une guerre (score RP, lot 8) =====
// Une civilisation engagée déclare l'occupation d'un bâtiment ou d'une connexion d'une civilisation du camp d'en face :
// il ne rapporte plus que la moitié de ses points, ses items ne valent que +1. Un bâtiment à l'intérieur des remparts
// ne s'occupe qu'une fois les remparts de sa ville occupés. La civilisation occupée déclare la reprise (jouée en RP) ;
// l'occupant peut contester une reprise, une fois, et un modérateur RP tranche depuis son tableau de bord. L'occupant
// peut aussi lever l'occupation. La fin de la guerre lève tout. Publique avec la guerre ; chaque étape s'inscrit dans
// la chronologie.

const STATUTS = {
    active: { texte: "Occupé", classe: "badge-warning" },
    contestee: { texte: "Reprise contestée", classe: "badge-error" },
    reprise: { texte: "Repris", classe: "badge-success" },
    levee: { texte: "Levée", classe: "badge-ghost" },
};

const dateHeure = (date) => (date ? new Date(date).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" }) : "");

function Cible({ cible }) {
    if (cible.type === "connexion") {
        return (
            <span className="inline-flex flex-wrap items-center gap-1">
                <FontAwesomeIcon icon="fa-solid fa-route" className="opacity-70" />
                <span className="font-semibold">{cible.label ?? "Connexion"}{cible.nom ? ` « ${cible.nom} »` : ""}</span>
                {cible.villes ? <span className="opacity-70">{cible.villes.map((v) => v.title).join(" – ")}</span> : null}
            </span>
        );
    }
    return (
        <span className="inline-flex flex-wrap items-center gap-1">
            <FontAwesomeIcon icon={iconeBatiment(cible.batiment_type, cible.categorie)} className="opacity-70" />
            <span className="font-semibold">{cible.nom ?? "Bâtiment disparu"}</span>
            {cible.label ? <span className="text-xs opacity-70">{cible.label}</span> : null}
            {cible.ville ? (
                <span className="text-xs opacity-70">· {cible.ville.id ? <a href={`/ville/${cible.ville.id}#batiments`} className="link link-hover">{cible.ville.title}</a> : cible.ville.title}</span>
            ) : null}
        </span>
    );
}

function LigneOccupation({ occupation: o, actions }) {
    const statut = STATUTS[o.status] ?? { texte: o.status, classe: "badge-ghost" };
    const boutons = [
        o.peut_reprendre ? { cle: "reprendre", texte: "Déclarer repris", icon: "fa-solid fa-flag-checkered", classe: "btn-success" } : null,
        o.peut_contester ? { cle: "contester", texte: "Contester la reprise", icon: "fa-solid fa-gavel", classe: "btn-warning" } : null,
        o.peut_lever ? { cle: "lever", texte: "Lever l'occupation", icon: "fa-solid fa-person-walking-arrow-right", classe: "btn-ghost" } : null,
    ].filter(Boolean);
    return (
        <li className="flex flex-col gap-1 ligne-fiche py-2" data-occupation={o.id}>
            <div className="flex flex-wrap items-center gap-2 min-w-0">
                <Cible cible={o.cible} />
                <span className="flex-1" />
                <span className={`badge badge-sm ${statut.classe}`}>{statut.texte}</span>
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs opacity-80">
                <span>
                    Occupé par {o.occupant ? <a href={`/civilisation/${o.occupant.id}`} className="link link-hover">{o.occupant.title}</a> : "?"}
                    {" "}sur {o.proprietaire ? <a href={`/civilisation/${o.proprietaire.id}`} className="link link-hover">{o.proprietaire.title}</a> : "?"}
                </span>
                {o.date_rp_texte ? <span>le {o.date_rp_texte}</span> : null}
                {o.status === "levee" && o.levee_raison ? <span>{o.levee_raison}</span> : null}
                {o.decision ? <span>Décision de la modération : {o.decision === "occupant" ? "l'occupation tient" : "la reprise est confirmée"}{o.decision_note ? ` (${o.decision_note})` : ""}</span> : null}
            </div>
            {o.contestation ? <p className="text-xs opacity-80 italic">Contestation : {o.contestation}{o.contestee_at ? ` (${dateHeure(o.contestee_at)})` : ""}</p> : null}
            {o.status === "contestee" ? <p className="text-xs opacity-70">Un modérateur RP va trancher.</p> : null}
            {boutons.length ? (
                <div className="flex flex-wrap gap-2">
                    {boutons.map((b) => (
                        <button key={b.cle} type="button" className={`btn btn-xs ${b.classe}`} onClick={() => actions[b.cle](o)}>
                            <FontAwesomeIcon icon={b.icon} />{b.texte}
                        </button>
                    ))}
                </div>
            ) : null}
        </li>
    );
}

function DeclarerModal({ ouverte, guerre, occupants, onFermer, onEnregistre }) {
    const [occupant, setOccupant] = useState(occupants[0]?.id ?? null);
    const [cibles, setCibles] = useState(null);
    const [choix, setChoix] = useState("");
    const [occupe, setOccupe] = useState(false);

    useEffect(() => {
        if (!occupant) return;
        let actif = true;
        getCiblesOccupation(guerre.id, occupant)
            .then((data) => { if (actif) setCibles(data); })
            .catch((error) => { if (actif) { setCibles({ adversaires: [] }); alerteErreur("Cibles introuvables", error); } });
        return () => { actif = false; };
    }, [guerre.id, occupant]);

    const enregistrer = async () => {
        const [type, id] = choix.split("-");
        setOccupe(true);
        try {
            onEnregistre(await declarerOccupation({ guerre_id: guerre.id, occupant_id: occupant, [type === "b" ? "batiment_id" : "connexion_id"]: Number(id) }));
        } catch (error) {
            alerteErreur("Occupation impossible", error);
        } finally {
            setOccupe(false);
        }
    };

    const options = (cibles?.adversaires ?? []).flatMap(({ civilisation, villes }) => villes.map((ville) => ({
        label: `${ville.title} (${civilisation?.title ?? "?"})${ville.remparts ? " · remparts debout" : ""}`,
        elements: [
            ...ville.batiments.map((b) => ({ valeur: `b-${b.id}`, texte: `${b.nom} · ${b.label}`, impossible: b.impossible })),
            ...ville.connexions.map((c) => ({ valeur: `c-${c.id}`, texte: `${c.label}${c.nom ? ` « ${c.nom} »` : ""} vers ${c.autre}`, impossible: c.impossible })),
        ],
    }))).filter((groupe) => groupe.elements.length);

    return (
        <Modale ouverte={ouverte} titre="Déclarer une occupation" onFermer={onFermer} onValider={enregistrer} valider="Occuper" occupe={occupe} desactive={!choix}>
            <p className="text-sm opacity-80">
                Déclarez ce que vos troupes tiennent en RP. Le bâtiment ou la connexion ne rapporte plus que la moitié de ses points à son
                propriétaire, qui sera prévenu. Un bâtiment à l'intérieur des remparts ne s'occupe qu'une fois les remparts de sa ville occupés.
            </p>
            {occupants.length > 1 ? (
                <div className="flex flex-col gap-1">
                    <span className="label-text">Au nom de</span>
                    <Choix
                        label="Au nom de"
                        name="occupation-occupant"
                        options={occupants.map((o) => ({ value: o.id, label: o.title, couleur: o.color || null, icone: "fa-solid fa-flag" }))}
                        value={occupant ?? ""}
                        required
                        onChange={(v) => { setCibles(null); setChoix(""); setOccupant(Number(v)); }}
                    />
                </div>
            ) : null}
            {cibles === null ? (
                <span className="loading loading-spinner loading-sm"></span>
            ) : options.length === 0 ? (
                <p className="italic opacity-70">Aucun bâtiment ni connexion déclaré dans les villes du camp d'en face.</p>
            ) : (
                <div className="flex flex-col gap-1">
                    <span className="label-text">Cible</span>
                    <Choix
                        label="Cible de l'occupation"
                        name="occupation-cible"
                        forme="liste"
                        options={options.flatMap((groupe) => groupe.elements.map((e) => ({
                            value: e.valeur,
                            label: e.texte,
                            aide: e.impossible ? `${groupe.label} · ${e.impossible}` : groupe.label,
                            disabled: Boolean(e.impossible),
                        })))}
                        value={choix}
                        required
                        onChange={setChoix}
                    />
                </div>
            )}
        </Modale>
    );
}

export default function OccupationsSection({ guerre, reloadKey, onChange }) {
    const [donnees, setDonnees] = useState(null);
    const [modale, setModale] = useState(null);

    useEffect(() => {
        let actif = true;
        getOccupationsGuerre(guerre.id)
            .then((data) => { if (actif) setDonnees(data); })
            .catch(() => { if (actif) setDonnees(null); });
        return () => { actif = false; };
    }, [guerre.id, reloadKey]);

    if (!donnees) return null;
    const { occupations, occupants } = donnees;
    if (!occupations.length && !occupants.length) return null;

    const appliquer = (data) => {
        setDonnees(data);
        setModale(null);
        onChange?.();
    };

    const agir = async (occupation, action, corps) => {
        try {
            appliquer(await actionOccupation(occupation.id, action, corps));
        } catch (error) {
            alerteErreur("Action impossible", error);
        }
    };

    const actions = {
        reprendre: async (o) => {
            const r = await alerte({
                icon: "question", title: "Déclarer la reprise ?",
                text: "À déclarer une fois la reprise jouée en RP. L'occupation tombe aussitôt ; l'occupant peut contester, un modérateur RP tranchera.",
                showCancelButton: true, confirmButtonText: "Repris", cancelButtonText: "Annuler",
            });
            if (r.isConfirmed) agir(o, "reprendre");
        },
        lever: async (o) => {
            const r = await alerte({
                icon: "warning", title: "Lever l'occupation ?", text: "Le bâtiment ou la connexion rapporte de nouveau tous ses points à son propriétaire.",
                showCancelButton: true, confirmButtonText: "Lever", cancelButtonText: "Annuler",
            });
            if (r.isConfirmed) agir(o, "lever");
        },
        contester: async (o) => {
            const r = await alerte({
                icon: "warning", title: "Contester la reprise ?",
                text: "Une seule contestation par occupation : expliquez pourquoi la reprise n'a pas eu lieu en RP. Un modérateur RP tranchera.",
                input: "textarea", inputPlaceholder: "Ex. nos troupes tenaient toujours la place lors de la session du 12",
                inputValidator: (valeur) => (valeur?.trim() ? undefined : "Le motif est obligatoire"),
                showCancelButton: true, confirmButtonText: "Contester", cancelButtonText: "Annuler",
            });
            if (r.isConfirmed) agir(o, "contester", { motif: r.value });
        },
    };

    const enCours = occupations.filter((o) => o.status === "active" || o.status === "contestee");
    const closes = occupations.filter((o) => o.status !== "active" && o.status !== "contestee");

    return (
        <section id="occupations" className="flex flex-col gap-2 w-full scroll-mt-24">
            <TitleH2 text="Occupations" icon="fas fa-flag" aide="occupation" />
            {occupants.length ? (
                <div>
                    <button type="button" className="btn btn-sm btn-primary" onClick={() => setModale({ cle: Date.now() })}>
                        <FontAwesomeIcon icon="fa-solid fa-flag" />Déclarer une occupation
                    </button>
                </div>
            ) : null}
            {enCours.length ? (
                <ul className="flex flex-col">{enCours.map((o) => <LigneOccupation key={o.id} occupation={o} actions={actions} />)}</ul>
            ) : (
                <p className="text-sm italic opacity-70">Aucun bâtiment ni aucune connexion n'est occupé.</p>
            )}
            {closes.length ? (
                <details className="text-sm">
                    <summary className="cursor-pointer opacity-70">Occupations terminées ({closes.length})</summary>
                    <ul className="flex flex-col">{closes.map((o) => <LigneOccupation key={o.id} occupation={o} actions={actions} />)}</ul>
                </details>
            ) : null}
            {modale ? (
                <DeclarerModal key={modale.cle} ouverte guerre={guerre} occupants={occupants} onFermer={() => setModale(null)} onEnregistre={appliquer} />
            ) : null}
        </section>
    );
}
