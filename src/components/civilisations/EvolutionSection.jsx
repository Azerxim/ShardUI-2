import { useEffect, useRef, useState } from "react";

import TitleH2 from "@/components/ui/TitleH2";
import { getEvolutionCivilisation } from "@/services/api";

// ===== Évolution d'une civilisation =====
// Un relevé par jour réel (Shard-API releves.py) : trois courbes côte à côte, chacune sur sa propre échelle, une seule
// couleur. Le survol (ou les flèches du clavier) montre le même jour sur les trois. Les mêmes chiffres sont dans un
// tableau, sous les courbes.
const MESURES = [["habitants", "Habitants"], ["soldats", "Soldats"], ["batiments", "Bâtiments"]];
const HAUTEUR = 120;
const MARGE = { haut: 10, bas: 22, gauche: 34, droite: 10 };
const nombre = (n) => n.toLocaleString("fr-FR");
const anRp = (iso) => `an ${Number(iso.split("-")[0])}`;
const jourReel = (iso) => new Date(`${iso}T00:00:00Z`).getTime();

// Plus petit plafond « rond » et pair au-dessus du maximum : sa moitié est aussi une graduation entière
function plafond(max) {
    if (max <= 4) return 4;
    const base = 10 ** Math.floor(Math.log10(max));
    return [1.2, 1.6, 2, 3, 4, 5, 6, 8, 10].map((m) => Math.round(m * base)).find((v) => v >= max && v % 2 === 0) ?? 10 * base;
}

function Courbe({ releves, mesure, titre, survol, setSurvol }) {
    const boite = useRef(null);
    const [largeur, setLargeur] = useState(280);
    useEffect(() => {
        const observateur = new ResizeObserver(([entree]) => setLargeur(Math.max(180, entree.contentRect.width)));
        observateur.observe(boite.current);
        return () => observateur.disconnect();
    }, []);

    const debut = jourReel(releves[0].jour);
    const duree = jourReel(releves.at(-1).jour) - debut;
    const haut = plafond(Math.max(...releves.map((r) => r[mesure])));
    const x = (r) => MARGE.gauche + ((jourReel(r.jour) - debut) / duree) * (largeur - MARGE.gauche - MARGE.droite);
    const y = (v) => MARGE.haut + (1 - v / haut) * (HAUTEUR - MARGE.haut - MARGE.bas);
    const index = survol ?? releves.length - 1;
    const vise = releves[index];

    const viser = (event) => {
        const position = event.clientX - boite.current.getBoundingClientRect().left;
        let proche = 0;
        releves.forEach((r, i) => { if (Math.abs(x(r) - position) < Math.abs(x(releves[proche]) - position)) proche = i; });
        setSurvol(proche);
    };
    const auClavier = (event) => {
        const pas = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
        if (!pas) return;
        event.preventDefault();
        setSurvol(Math.min(releves.length - 1, Math.max(0, index + pas)));
    };

    return (
        <figure className="flex flex-col gap-1 min-w-0 m-0" data-mesure={mesure}>
            <figcaption className="flex items-baseline justify-between gap-2">
                <span className="font-semibold text-sm">{titre}</span>
                <span className="text-xl font-bold tabular-nums">{nombre(vise[mesure])}</span>
            </figcaption>
            <div ref={boite} className="w-full">
                <svg
                    width={largeur} height={HAUTEUR} className="block max-w-full touch-pan-y rounded-lg focus-visible:outline-2 focus-visible:outline-primary"
                    role="img" tabIndex={0}
                    aria-label={`${titre} : ${nombre(releves[0][mesure])} le ${releves[0].date_rp_texte}, ${nombre(releves.at(-1)[mesure])} le ${releves.at(-1).date_rp_texte}`}
                    onPointerMove={viser} onPointerDown={viser} onPointerLeave={() => setSurvol(null)} onKeyDown={auClavier} onBlur={() => setSurvol(null)}
                >
                    {[0, haut / 2, haut].map((v) => (
                        <g key={v}>
                            <line x1={MARGE.gauche} x2={largeur - MARGE.droite} y1={y(v)} y2={y(v)} stroke="var(--color-base-300)" strokeWidth="1" />
                            <text x={MARGE.gauche - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="currentColor" opacity="0.7">{nombre(v)}</text>
                        </g>
                    ))}
                    <text x={MARGE.gauche} y={HAUTEUR - 5} fontSize="11" fill="currentColor" opacity="0.7">{anRp(releves[0].date_rp)}</text>
                    {anRp(releves[0].date_rp) !== anRp(releves.at(-1).date_rp) ? (
                        <text x={largeur - MARGE.droite} y={HAUTEUR - 5} textAnchor="end" fontSize="11" fill="currentColor" opacity="0.7">{anRp(releves.at(-1).date_rp)}</text>
                    ) : null}
                    <polyline points={releves.map((r) => `${x(r)},${y(r[mesure])}`).join(" ")} fill="none" stroke="var(--color-secondary)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                    {survol !== null ? <line x1={x(vise)} x2={x(vise)} y1={MARGE.haut} y2={HAUTEUR - MARGE.bas} stroke="currentColor" opacity="0.4" /> : null}
                    <circle cx={x(vise)} cy={y(vise[mesure])} r="4" fill="var(--color-secondary)" stroke="var(--color-base-100)" strokeWidth="2" />
                </svg>
            </div>
        </figure>
    );
}

export default function EvolutionSection({ civilisationId }) {
    const [releves, setReleves] = useState(null);
    const [survol, setSurvol] = useState(null);

    useEffect(() => {
        let annule = false;
        getEvolutionCivilisation(civilisationId)
            .then((data) => { if (!annule) setReleves(data); })
            .catch(() => { });
        return () => { annule = true; };
    }, [civilisationId]);

    if (!releves) return null;
    const vise = releves[survol ?? releves.length - 1];

    return (
        <section id="evolution" className="flex flex-col gap-3 w-full scroll-mt-24">
            <TitleH2 text="Évolution" icon="fas fa-chart-line" />
            {releves.length < 2 ? (
                <p className="text-sm opacity-80">Les chiffres de la civilisation sont relevés chaque jour. Les courbes apparaîtront dès le deuxième relevé.</p>
            ) : (
                <>
                    <p className="text-sm opacity-80" aria-live="polite">{survol === null ? "Dernier relevé" : "Relevé"} : {vise.date_rp_texte}</p>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {MESURES.map(([mesure, titre]) => <Courbe key={mesure} releves={releves} mesure={mesure} titre={titre} survol={survol} setSurvol={setSurvol} />)}
                    </div>
                    <details className="text-sm">
                        <summary className="cursor-pointer opacity-80">Voir les chiffres en tableau</summary>
                        <div className="overflow-auto max-h-72 mt-2">
                            <table className="table table-sm">
                                <thead><tr><th>Date RP</th>{MESURES.map(([mesure, titre]) => <th key={mesure} className="text-right">{titre}</th>)}</tr></thead>
                                <tbody>
                                    {[...releves].reverse().map((r) => (
                                        <tr key={r.jour}><td>{r.date_rp_texte}</td>{MESURES.map(([mesure]) => <td key={mesure} className="text-right tabular-nums">{nombre(r[mesure])}</td>)}</tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </details>
                </>
            )}
        </section>
    );
}
