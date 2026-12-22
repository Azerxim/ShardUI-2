import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import TitleH2 from "@/components/ui/TitleH2";
import EtatVide from "@/components/ui/EtatVide";
import ChampTetras from "@/components/ui/ChampTetras";
import Modale from "@/components/scoreRp/Modale";
import InputDateRp from "@/components/temps/InputDateRp";
import { getRegistreVentes, noterVente, supprimerVente } from "@/services/api";
import { montantTexte } from "@/config/monnaie";
import { alerte } from "@/utils/alerte";
import { alerteErreur, messageErreur } from "@/utils/alerteErreur";

// ===== Registre des ventes d'un commerce =====
// Tenu par ses dirigeants, et vu d'eux seuls (Shard-API crud_ventes.py) : chaque vente faite en jeu, et le bilan par mois
// RP de l'année choisie. Le site n'encaisse rien.
const VIDE = { article: "", quantite: 1, prix: 0, acheteur: "", note: "" };

function VenteModal({ commerceId, date, onFermer, onEnregistre }) {
    const [vente, setVente] = useState({ ...VIDE, date_rp: date });
    const [occupe, setOccupe] = useState(false);
    const [erreur, setErreur] = useState(null);
    const set = (champ) => (event) => setVente((v) => ({ ...v, [champ]: event.target.value }));

    const enregistrer = async () => {
        setOccupe(true);
        setErreur(null);
        try {
            const { prix, quantite, ...reste } = vente;
            onEnregistre(await noterVente({ ...reste, commerce_id: commerceId, quantite: Number(quantite), prix_petits: prix }));
        } catch (error) {
            setErreur(messageErreur(error));
        } finally {
            setOccupe(false);
        }
    };

    return (
        <Modale ouverte titre="Noter une vente" valider="Noter" onFermer={onFermer} onValider={enregistrer} erreur={erreur} occupe={occupe}
            desactive={!vente.article.trim() || Number(vente.quantite) < 1}>
            <label className="form-control">
                <span className="label-text">Article vendu</span>
                <input type="text" className="input input-bordered w-full" maxLength={120} required value={vente.article} onChange={set("article")} />
            </label>
            <label className="form-control">
                <span className="label-text">Quantité</span>
                <input type="number" className="input input-bordered w-full" min={1} value={vente.quantite} onChange={set("quantite")} />
            </label>
            <ChampTetras label="Prix total" value={vente.prix} onChange={(prix) => setVente((v) => ({ ...v, prix }))} />
            <label className="form-control">
                <span className="label-text">Acheteur (facultatif)</span>
                <input type="text" className="input input-bordered w-full" maxLength={100} value={vente.acheteur} onChange={set("acheteur")} />
            </label>
            <label className="form-control">
                <span className="label-text">Date RP de la vente</span>
                <InputDateRp value={vente.date_rp} className="input input-bordered w-full" onChange={set("date_rp")} />
            </label>
            <label className="form-control">
                <span className="label-text">Note (facultative)</span>
                <input type="text" className="input input-bordered w-full" maxLength={300} value={vente.note} onChange={set("note")} />
            </label>
        </Modale>
    );
}

export default function RegistreVentes({ commerceId }) {
    const [registre, setRegistre] = useState(null);
    const [saisie, setSaisie] = useState(null);

    useEffect(() => {
        let annule = false;
        getRegistreVentes(commerceId)
            .then((data) => { if (!annule) setRegistre(data); })
            .catch((error) => console.error("Error fetching ventes:", error));
        return () => { annule = true; };
    }, [commerceId]);

    if (!registre) return null;

    const changerAn = (an) => getRegistreVentes(commerceId, an).then(setRegistre).catch((error) => alerteErreur("Lecture impossible", error));
    const supprimer = async (vente) => {
        const reponse = await alerte({
            icon: "warning", title: "Supprimer cette vente ?", text: `${vente.quantite} × ${vente.article}, ${montantTexte(vente.prix_petits)}.`,
            showCancelButton: true, confirmButtonText: "Supprimer", cancelButtonText: "Annuler",
        });
        if (!reponse.isConfirmed) return;
        try {
            setRegistre(await supprimerVente(vente.id));
        } catch (error) {
            alerteErreur("Suppression impossible", error);
        }
    };

    return (
        <section id="ventes" className="flex flex-col gap-3 w-full scroll-mt-24">
            <TitleH2 text="Registre des ventes" icon="fas fa-receipt" fonctions={[{ id: 1, title: "Noter", icon: "fas fa-plus", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: true, function: () => setSaisie(Date.now()) }]} />
            <p className="text-sm opacity-70">Visible des seuls dirigeants du commerce.</p>
            {registre.nombre === 0 ? (
                <EtatVide icon="fa-solid fa-receipt" texte="Aucune vente notée." aide="Notez vos ventes faites en jeu : le registre en tire le bilan de chaque mois RP."
                    action={{ label: "Noter une vente", icon: "fa-solid fa-plus", onClick: () => setSaisie(Date.now()) }} />
            ) : (
                <>
                    {registre.ans.length > 1 ? (
                        <div className="flex flex-wrap gap-1" role="group" aria-label="Année RP">
                            {registre.ans.map((an) => (
                                <button key={an} type="button" aria-pressed={an === registre.an} className={`btn btn-sm ${an === registre.an ? "btn-neutral" : "btn-ghost bg-base-200"}`} onClick={() => changerAn(an)}>An {an}</button>
                            ))}
                        </div>
                    ) : null}
                    <div className="overflow-x-auto">
                        <table className="table table-sm" aria-label={`Bilan de l'an ${registre.an}`}>
                            <thead><tr><th>Mois de l'an {registre.an}</th><th className="text-right">Ventes</th><th className="text-right">Recette</th></tr></thead>
                            <tbody>
                                {registre.bilan.map((mois) => (
                                    <tr key={mois.mois}><td className="capitalize">{mois.label}</td><td className="text-right tabular-nums">{mois.ventes}</td><td className="text-right">{montantTexte(mois.total)}</td></tr>
                                ))}
                            </tbody>
                            <tfoot><tr><th>Année</th><th className="text-right tabular-nums">{registre.nombre_an}</th><th className="text-right">{montantTexte(registre.total_an)}</th></tr></tfoot>
                        </table>
                    </div>
                    <ul className="flex flex-col" aria-label="Ventes">
                        {registre.ventes.map((vente) => (
                            <li key={vente.id} className="flex items-center gap-3 ligne-fiche py-2">
                                <span className="flex flex-col flex-1 min-w-0">
                                    <span className="break-words"><span className="font-semibold">{vente.quantite} × {vente.article}</span>{vente.acheteur ? ` à ${vente.acheteur}` : ""}</span>
                                    <span className="text-sm opacity-70 break-words">{vente.date_rp_texte}{vente.note ? ` · ${vente.note}` : ""}</span>
                                </span>
                                <span className="text-sm text-right">{montantTexte(vente.prix_petits)}</span>
                                <button type="button" className="btn btn-sm btn-ghost btn-circle" aria-label={`Supprimer la vente de ${vente.article}`} onClick={() => supprimer(vente)}>
                                    <FontAwesomeIcon icon="fa-solid fa-trash" />
                                </button>
                            </li>
                        ))}
                    </ul>
                </>
            )}
            {saisie ? (
                <VenteModal key={saisie} commerceId={commerceId} date={registre.date_rp_du_jour} onFermer={() => setSaisie(null)}
                    onEnregistre={(data) => { setRegistre(data); setSaisie(null); }} />
            ) : null}
        </section>
    );
}
