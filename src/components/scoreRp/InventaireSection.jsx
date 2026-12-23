import { useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import TitleH2 from "@/components/ui/TitleH2";
import CaseItem from "@/components/scoreRp/CaseItem";
import { iconeBatiment, labelItem } from "@/config/scoreRp";
import { catalogueActif, pluriel, producteurs, sansAccents } from "@/utils/scoreVille";

// ===== Inventaire du réseau de la ville =====
// Une case par item, rangées par étage ; le nombre est ce qui reste libre, ou ce qui manque (en rouge). Un clic montre
// d'où vient l'item, où il va, et à qui le donner. Partagé par toutes les villes reliées ; réservé aux membres de la
// civilisation. ouvrages : useOuvrages ; onVoir(item) : met en avant ses bâtiments dans l'onglet Bâtiments.

const ETAGES = [
    { id: "brut", titre: "Items bruts" },
    { id: "fini", titre: "Items finis" },
    { id: "complexe", titre: "Items complexes" },
    { id: "sans_source", titre: "Items sans source" },
];
const etageDe = (i) => (i.sans_source ? "sans_source" : i.etage);
const FILTRES = [
    { id: "tous", label: "Tous", garde: () => true },
    { id: "libres", label: "Libres", garde: (i) => i.libre > 0 },
    { id: "manque", label: "En manque", garde: (i) => i.manque > 0 },
];

function Lignes({ titre, vide, children }) {
    return (
        <div>
            <h4 className="font-semibold pb-1.5">{titre}</h4>
            {children?.length ? <ul className="liste-detail">{children}</ul> : <p className="text-sm opacity-70">{vide}</p>}
        </div>
    );
}

function Bout({ bout, texteCession, parId, onOuvrir }) {
    const batiment = parId[bout.id];
    if (bout.genre === "cession") return <li><FontAwesomeIcon icon="fa-solid fa-handshake" className="opacity-70" fixedWidth /><span className="flex-1 min-w-0">{texteCession} {bout.nom}</span><b className="tabular-nums">{bout.nombre}</b></li>;
    return (
        <li>
            <FontAwesomeIcon icon={iconeBatiment(bout.type)} className="opacity-70" fixedWidth />
            <span className="flex-1 min-w-0 leading-snug">
                {onOuvrir && batiment ? <button type="button" className="link link-hover text-left break-words" onClick={() => onOuvrir(batiment)}>{bout.nom}</button> : <span className="break-words">{bout.nom}</span>}
                <span className="block text-sm opacity-70">{[bout.nom !== bout.label ? bout.label : null, bout.ville].filter(Boolean).join(", ")}</span>
            </span>
            <b className="tabular-nums">{bout.nombre}</b>
        </li>
    );
}

function Detail({ item, ouvrages, civilisationId, onVoir }) {
    const { donnees, catalogue, parId, peutModifier, occupe, declarer, donner, ouvrirBatiment } = ouvrages;
    const regle = [...catalogue.items_finis, ...(catalogue.items_complexes ?? [])].find((i) => i.item === item.item);
    const labelType = (type) => catalogue.batiments.find((t) => t.type === type)?.label.toLowerCase() ?? type;
    const total = item.produit + item.achete;
    const places = regle && regle.actif !== false ? donnees.batiments.filter((b) => regle.donne_a.includes(b.type) && b.actif && b.receptions && b.receptions.length < b.emplacements) : [];
    const demandeurs = donnees.batiments.flatMap((b) => (b.manque ?? [])
        .filter((m) => m.ingredient.split("|").includes(item.item)).map((m) => ({ batiment: b, nombre: m.nombre })));
    const sources = producteurs(catalogueActif(catalogue), item.item).filter((t) => t.limite !== "ville" || !donnees.batiments.some((b) => b.type === t.type));
    const onOuvrir = peutModifier ? ouvrirBatiment : null;
    const segments = [["pris", item.pris, "bg-secondary"], ["cédés", item.cede, "bg-base-content/60"], ["libres", item.libre, "bg-primary"]];
    return (
        <div className="detail-item" data-detail={item.item}>
            <div className="flex items-center gap-3">
                <CaseItem item={item.item} etat={item.manque ? "manque" : null} />
                <div className="min-w-0">
                    <h3 className="text-xl font-bold leading-tight">{item.label}</h3>
                    <p className="text-sm opacity-80">
                        {regle ? `+${regle.points} ${regle.unite} pour : ${regle.donne_a.map(labelType).join(", ")}` : "Item brut, pris par les ateliers"}
                    </p>
                </div>
            </div>
            {total > 0 ? (
                <div className="flex flex-col gap-1.5">
                    <span className="flex h-4 rounded overflow-hidden gap-0.5 bg-base-300" aria-hidden="true">
                        {segments.filter(([, n]) => n > 0).map(([nom, n, classe]) => <span key={nom} className={classe} style={{ flex: n }}></span>)}
                    </span>
                    <span className="flex flex-wrap gap-x-4 text-sm">
                        {segments.map(([nom, n, classe]) => <span key={nom} className="flex items-center gap-1.5"><span className={`w-3 h-3 rounded-sm ${classe}`} aria-hidden="true"></span>{n} {n > 1 || nom === "pris" ? nom : nom.slice(0, -1)}</span>)}
                    </span>
                </div>
            ) : null}
            {item.manque ? (
                <div className="flex flex-col gap-2">
                    <Lignes titre={`Il en manque ${item.manque}`} vide="Un bâtiment d'une ville reliée en a besoin.">
                        {demandeurs.map(({ batiment, nombre }) => <Bout key={batiment.id} bout={{ ...batiment, nombre }} parId={parId} onOuvrir={onOuvrir} />)}
                    </Lignes>
                    {peutModifier && sources.length ? (
                        <div className="flex flex-wrap gap-2">
                            {sources.slice(0, 3).map((t) => <button key={t.type} type="button" className="btn btn-sm" onClick={() => declarer({ type: t.type, item: item.item })}>Déclarer : {t.label.toLowerCase()}</button>)}
                        </div>
                    ) : null}
                </div>
            ) : null}
            <Lignes titre="Vient de" vide="Rien n'en produit.">
                {(item.de ?? []).map((b) => <Bout key={`${b.genre}-${b.id}`} bout={b} texteCession="Acheté à" parId={parId} onOuvrir={onOuvrir} />)}
            </Lignes>
            <Lignes titre="Va à" vide="Personne n'en prend.">
                {(item.vers ?? []).map((b) => <Bout key={`${b.genre}-${b.id}`} bout={b} texteCession="Cédé à" parId={parId} onOuvrir={onOuvrir} />)}
            </Lignes>
            {item.libre > 0 && places.length ? (
                <Lignes titre="Peut servir ici">
                    {places.slice(0, 6).map((b) => (
                        <li key={b.id}>
                            <FontAwesomeIcon icon={iconeBatiment(b.type, b.categorie)} className="opacity-70" fixedWidth />
                            <span className="flex-1 min-w-0 break-words leading-snug">{b.nom}<span className="block text-sm opacity-70">+{regle.points} {regle.unite}</span></span>
                            {peutModifier ? <button type="button" className="btn btn-sm" disabled={occupe} aria-label={`Donner à ${b.nom}`} onClick={() => donner(b.id, item.item)}>Donner</button> : null}
                        </li>
                    ))}
                </Lignes>
            ) : null}
            {item.libre > 0 ? (
                <p className="text-sm opacity-80">
                    {pluriel(item.libre, "item")} libre{item.libre > 1 ? "s" : ""} : à céder au <a href={`/civilisation/${civilisationId}#commerce`} className="link">commerce de la civilisation</a>.
                </p>
            ) : null}
            <button type="button" className="btn" onClick={() => onVoir(item.item)}><FontAwesomeIcon icon="fa-solid fa-eye" />Voir dans les bâtiments</button>
        </div>
    );
}

export default function InventaireSection({ ouvrages, onVoir }) {
    const { donnees, catalogue, erreur } = ouvrages;
    const [recherche, setRecherche] = useState("");
    const [filtre, setFiltre] = useState("tous");
    const [choisi, setChoisi] = useState(null);
    const detail = useRef(null);

    const items = (donnees?.inventaire?.items ?? []).filter((i) => i.produit || i.achete || i.manque)
        .sort((a, b) => a.label.localeCompare(b.label, "fr"));
    const cherche = sansAccents(recherche.trim());
    const visibles = items.filter((i) => FILTRES.find((f) => f.id === filtre).garde(i) && sansAccents(i.label).includes(cherche));
    const ouvert = items.find((i) => i.item === choisi) ?? items.find((i) => i.manque) ?? items.find((i) => i.libre) ?? items[0];
    const villes = donnees?.inventaire?.villes ?? [];

    const choisir = (item) => {
        setChoisi(item);
        // Place réduite : le détail s'affiche au-dessus de la grille, une fois un item choisi ; on y remonte s'il est hors de vue
        requestAnimationFrame(() => {
            if (detail.current?.getBoundingClientRect().top < 80) detail.current.scrollIntoView({ block: "start" });
        });
    };

    let contenu;
    if (erreur) contenu = <p role="alert">L'inventaire n'a pas pu être chargé. Rechargez la page pour réessayer.</p>;
    else if (!donnees || !catalogue) contenu = <div className="flex justify-center py-6 w-full"><span className="loading loading-spinner"></span></div>;
    else if (!donnees.details) contenu = <p>L'inventaire d'une ville est réservé aux membres de sa civilisation.</p>;
    else if (!items.length) contenu = <p>L'inventaire est vide : les sources et les bâtiments sans source le remplissent. <a href="/codex#production" className="link">Ce que produit chaque bâtiment</a></p>;
    else {
        contenu = (
            <>
                <p>
                    {villes.length > 1 ? `${villes.map((v) => v.title).join(", ")} : ces villes reliées partagent cet inventaire. ` : ""}
                    Le nombre sur chaque case est ce qui reste <b>libre</b>. <a href="/codex#production" className="link">Ce que produit chaque bâtiment</a>
                </p>
                <div className="flex flex-wrap items-center gap-2">
                    <label className="input w-full sm:w-80">
                        <FontAwesomeIcon icon="fa-solid fa-magnifying-glass" className="opacity-60" />
                        <input type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Chercher un item" aria-label="Chercher un item" />
                    </label>
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Items à montrer">
                        {FILTRES.map((f) => (
                            <button key={f.id} type="button" aria-pressed={filtre === f.id} onClick={() => setFiltre(f.id)} className={`btn rounded-full ${filtre === f.id ? "btn-neutral" : "btn-ghost bg-base-200"}`}>
                                {f.label} <span className="tabular-nums opacity-80">{items.filter(f.garde).length}</span>
                            </button>
                        ))}
                    </div>
                </div>
                <div className="inventaire-colonnes">
                    <div className="flex flex-col gap-6 min-w-0">
                        {visibles.length === 0 ? <p className="italic opacity-70">Aucun item ne correspond.</p> : null}
                        {ETAGES.map((etage) => ({ ...etage, liste: visibles.filter((i) => etageDe(i) === etage.id) })).filter((e) => e.liste.length).map((etage) => (
                            <div key={etage.id} className="flex flex-col gap-2.5">
                                <h3 className="text-lg font-bold">{etage.titre}</h3>
                                <div className="grille-items">
                                    {etage.liste.map((i) => (
                                        <button key={i.item} type="button" className="tuile-item" aria-pressed={ouvert?.item === i.item} onClick={() => choisir(i.item)}
                                            data-item={i.item} data-libre={i.libre} data-manque={i.manque}>
                                            <CaseItem item={i.item} grande nombre={i.manque ? -i.manque : i.libre} etat={i.manque ? "manque" : null} />
                                            <span className="font-semibold break-words w-full">{labelItem(catalogue, i.item)}</span>
                                            <span className={`text-sm ${i.manque ? "text-error font-semibold" : "opacity-70"}`}>
                                                {i.manque ? "En manque" : `${i.pris + i.cede} pris sur ${i.produit + i.achete}`}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                    <div ref={detail} className={`inventaire-detail scroll-mt-24 ${choisi ? "" : "inventaire-detail-defaut"}`}>
                        {ouvert ? <Detail item={ouvert} ouvrages={ouvrages} civilisationId={donnees.ville.civilisation_id} onVoir={onVoir} /> : null}
                    </div>
                </div>
            </>
        );
    }

    return (
        <section id="inventaire" className="flex flex-col gap-5 w-full scroll-mt-24">
            <TitleH2 text="Inventaire" icon="fas fa-boxes-stacked" aide="inventaire" />
            {contenu}
        </section>
    );
}
