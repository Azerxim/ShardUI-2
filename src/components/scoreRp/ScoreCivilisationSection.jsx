import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import TitleH2 from "@/components/ui/TitleH2";
import EtatVide from "@/components/ui/EtatVide";
import { getScoreCivilisation } from "@/services/api";
import { UNITES, nombreScore } from "@/config/scoreRp";

// ===== Score RP d'une civilisation =====
// Total de la civilisation (toutes ses villes, privées comprises) et tableau par ville visible : bâtiments déclarés,
// UC, UM retenues (plafonnées à 75 % des UC des villes reliées) et UR. Les bâtiments se déclarent sur la fiche de chaque
// ville. Pas de classement entre civilisations. Tant qu'aucune ville n'a de bâtiment, un état vide le dit (la section
// ouvre l'onglet « Économie » de la fiche).

export default function ScoreCivilisationSection({ civilisationId }) {
    const [donnees, setDonnees] = useState(null);

    useEffect(() => {
        let actif = true;
        getScoreCivilisation(civilisationId)
            .then((data) => { if (actif) setDonnees(data); })
            .catch(() => { if (actif) setDonnees(null); });
        return () => { actif = false; };
    }, [civilisationId]);

    if (!donnees) return null;
    if (!donnees.villes.some((ville) => ville.batiments > 0)) {
        return (
            <section id="score-rp" className="flex flex-col gap-3 w-full scroll-mt-24">
                <TitleH2 text="Ouvrages Tempérance" icon="fas fa-chess-rook" aide="score_rp" />
                <EtatVide
                    icon="fa-solid fa-chess-rook"
                    texte="Aucun bâtiment n'est encore déclaré dans ses villes."
                    aide={donnees.villes.length
                        ? "Les dirigeants déclarent les bâtiments sur la fiche de chaque ville : habitants, armée et religions en découlent."
                        : "Il lui faut d'abord une ville, où ses dirigeants déclareront ses bâtiments."}
                />
            </section>
        );
    }
    const { total } = donnees;

    return (
        <section id="score-rp" className="flex flex-col gap-3 w-full scroll-mt-24">
            <TitleH2 text="Ouvrages Tempérance" icon="fas fa-chess-rook" aide="score_rp" />
            <div className="grid grid-cols-3 gap-2">
                {[["UC", total.UC], ["UM", total.UM], ["UR", total.UR_total]].map(([unite, valeur]) => (
                    <div key={unite} className="flex flex-col bg-base-200 rounded-2xl p-3 min-w-0" title={UNITES[unite].aide}>
                        <span className="flex items-center gap-2 text-sm opacity-70 truncate"><FontAwesomeIcon icon={UNITES[unite].icon} />{UNITES[unite].label}</span>
                        <span className="text-2xl font-bold tabular-nums">{nombreScore(valeur)} <span className="text-sm font-normal opacity-60">{unite}</span></span>
                    </div>
                ))}
            </div>
            {total.religions.length ? (
                <p className="text-sm flex flex-wrap items-center gap-1">
                    <span className="opacity-70 mr-1">Religions :</span>
                    {total.religions.map(({ religion, UR }) => (
                        <a key={religion.id} href={`/religion/${religion.id}`} className="badge badge-sm badge-ghost hover:badge-neutral">{religion.title} · {nombreScore(UR)} UR</a>
                    ))}
                </p>
            ) : null}
            <div className="overflow-x-auto">
                <table className="table table-sm">
                    <thead>
                        <tr>
                            <th>Ville</th>
                            <th className="text-right">Bâtiments</th>
                            <th className="text-right">UC</th>
                            <th className="text-right">UM</th>
                            <th className="text-right">UR</th>
                        </tr>
                    </thead>
                    <tbody>
                        {donnees.villes.map((ville) => (
                            <tr key={ville.id}>
                                <td>
                                    <a href={`/civilisation/${civilisationId}/ville/${ville.id}#batiments`} className="link link-hover">{ville.title}</a>
                                    {ville.is_capital ? <span className="badge badge-xs badge-primary ml-2">Capitale</span> : null}
                                </td>
                                <td className="text-right tabular-nums">{ville.batiments}</td>
                                <td className="text-right tabular-nums">{nombreScore(ville.UC)}</td>
                                <td className="text-right tabular-nums" title={ville.UM_retenues < ville.UM ? `${nombreScore(ville.UM)} déclarées, plafonnées à 75 % des UC` : undefined}>
                                    {nombreScore(ville.UM_retenues)}{ville.UM_retenues < ville.UM ? <span className="opacity-60"> / {nombreScore(ville.UM)}</span> : null}
                                </td>
                                <td className="text-right tabular-nums">{nombreScore(ville.UR_total)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </section>
    );
}
