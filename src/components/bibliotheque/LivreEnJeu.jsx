import { useMemo, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import Swal from 'sweetalert2';

import { apiRequest } from '@/services/api';
import { romain } from '@/utils/romain';
import { FORMATS, PAGES_MAX, TITRE_MAX, lireLivreMinecraft, livresEnJeu, pagesEnMarkdown } from '@/utils/livresMinecraft';

// ===== Livre en jeu (utils/livresMinecraft.js) =====
// « Donner en jeu » : le livre, ou un chapitre, en livre écrit Minecraft (commande /give, en tomes au-delà de 100 pages).
// « Importer depuis le jeu » (ceux qui modifient le livre) : un livre copié depuis le jeu devient un nouveau chapitre.
// onChapitre({ content }) : chapitre ajouté (même forme que la réponse de l'API).
export const LIVRE_EN_JEU_ID = 'livre-en-jeu-modal';

const FORMAT_CLE = 'format-livres-minecraft';
const lireFormat = () => {
    try {
        return FORMATS[localStorage.getItem(FORMAT_CLE)] ? localStorage.getItem(FORMAT_CLE) : 'recent';
    } catch {
        return 'recent';
    }
};

async function copier(texte) {
    try {
        await navigator.clipboard.writeText(texte);
        Swal.fire({ icon: 'success', title: 'Commande copiée', text: 'Collez-la dans un bloc de commande ou la console du serveur.', timer: 2200, showConfirmButton: false });
    } catch {
        Swal.fire({ icon: 'info', title: 'Copie impossible', text: 'Sélectionnez la commande et copiez-la vous-même (Ctrl+C).' });
    }
}

function Donner({ livre, chapitres }) {
    const [source, setSource] = useState('livre');
    const [format, setFormat] = useState(lireFormat);

    const livres = useMemo(() => {
        if (source === 'livre') {
            const texte = chapitres.map((chapitre) => `${chapitre.chapitre ? `${chapitre.chapitre}\n\n` : ''}${chapitre.content || ''}`).join('\n\n');
            return livresEnJeu({ titre: livre.title, auteur: livre.author, texte, format });
        }
        const chapitre = chapitres[Number(source)];
        return chapitre ? livresEnJeu({ titre: chapitre.chapitre || livre.title, auteur: livre.author, texte: chapitre.content, format }) : [];
    }, [source, format, livre, chapitres]);

    const choisirFormat = (valeur) => {
        setFormat(valeur);
        try { localStorage.setItem(FORMAT_CLE, valeur); } catch { /* préférence non gardée */ }
    };

    return (
        <div className="flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-sm">
                    <span className="font-semibold">Contenu</span>
                    <select className="select select-sm select-bordered w-full" value={source} onChange={(e) => setSource(e.target.value)} aria-label="Contenu du livre en jeu">
                        <option value="livre">Tout le livre</option>
                        {chapitres.map((chapitre, index) => <option key={chapitre.id} value={index}>Chapitre {romain(index + 1)} · {chapitre.chapitre}</option>)}
                    </select>
                </label>
                <label className="flex flex-col gap-1 text-sm">
                    <span className="font-semibold">Version du jeu</span>
                    <select className="select select-sm select-bordered w-full" value={format} onChange={(e) => choisirFormat(e.target.value)} aria-label="Version du jeu">
                        {Object.entries(FORMATS).map(([cle, config]) => <option key={cle} value={cle}>{config.label}</option>)}
                    </select>
                </label>
            </div>

            {livres.length === 0 ? (
                <p className="text-sm opacity-70">Rien à écrire : ce contenu est vide.</p>
            ) : (
                <>
                    <p className="text-sm opacity-80">
                        {livres.length > 1
                            ? `Trop long pour un seul livre (${PAGES_MAX} pages au plus) : ${livres.length} tomes.`
                            : `Un livre de ${livres[0].pages.length} page${livres[0].pages.length > 1 ? 's' : ''}.`}
                        {' '}La commande dépasse la limite du tchat : lancez-la depuis un bloc de commande ou la console du serveur.
                    </p>
                    {livres.map((tome, index) => (
                        <div key={index} className="flex flex-col gap-1 bg-base-200 rounded-2xl p-3" data-testid="tome-minecraft">
                            <div className="flex flex-wrap items-center gap-2">
                                <FontAwesomeIcon icon="fa-solid fa-book" />
                                <strong className="break-words">{tome.titre}</strong>
                                <span className="text-xs opacity-70">{tome.pages.length} page{tome.pages.length > 1 ? 's' : ''}</span>
                                <button type="button" className="btn btn-xs btn-primary ml-auto" onClick={() => copier(tome.commande)}>
                                    <FontAwesomeIcon icon="fa-solid fa-copy" />
                                    Copier la commande
                                </button>
                            </div>
                            <textarea className="textarea textarea-bordered font-mono text-xs h-24 w-full" readOnly value={tome.commande} aria-label={`Commande de ${tome.titre}`} onFocus={(e) => e.target.select()} />
                            <details className="text-sm">
                                <summary className="cursor-pointer opacity-80">Aperçu de la première page</summary>
                                <p className="whitespace-pre-line font-serif bg-[#f3e9d2] text-[#2b2118] rounded-lg p-3 mt-1 max-w-[18rem]">{tome.pages[0]}</p>
                            </details>
                        </div>
                    ))}
                </>
            )}
        </div>
    );
}

function Importer({ livre, onChapitre }) {
    const [collage, setCollage] = useState('');
    const [lu, setLu] = useState(null);
    const [titre, setTitre] = useState('');
    const [envoi, setEnvoi] = useState(false);

    const lire = () => {
        try {
            const resultat = lireLivreMinecraft(collage);
            setLu(resultat);
            setTitre(resultat.titre || 'Livre écrit en jeu');
        } catch (e) {
            setLu(null);
            Swal.fire({ icon: 'error', title: 'Lecture impossible', text: e.message });
        }
    };

    const ajouter = async () => {
        setEnvoi(true);
        try {
            const data = await apiRequest('POST', '/bibliotheque/livres/content/create', { livre_id: livre.id, chapitre: titre.trim() || 'Livre écrit en jeu', content: pagesEnMarkdown(lu.pages) });
            onChapitre(data);
            setCollage('');
            setLu(null);
            document.getElementById(LIVRE_EN_JEU_ID)?.close();
            Swal.fire({ icon: 'success', title: 'Chapitre ajouté', text: `${lu.pages.length} page${lu.pages.length > 1 ? 's' : ''} du jeu sont devenues un chapitre.`, timer: 2500, showConfirmButton: false });
        } catch (e) {
            Swal.fire({ icon: 'error', title: 'Ajout impossible', text: e.message });
        } finally {
            setEnvoi(false);
        }
    };

    return (
        <div className="flex flex-col gap-3">
            <div className="text-sm opacity-80 flex flex-col gap-1">
                <p>Livre en main dans le jeu, copiez son contenu de l'une de ces façons, puis collez-le ici :</p>
                <ul className="list-disc pl-5">
                    <li>la sortie de <code className="bg-base-200 rounded px-1">/data get entity @s SelectedItem</code> (opérateurs) ;</li>
                    <li>une commande <code className="bg-base-200 rounded px-1">/give</code> d'un livre écrit ;</li>
                    <li>le texte des pages, recopié page par page, chaque page séparée par une ligne <code className="bg-base-200 rounded px-1">---</code>.</li>
                </ul>
            </div>
            <textarea className="textarea textarea-bordered font-mono text-xs h-32 w-full" value={collage} onChange={(e) => { setCollage(e.target.value); setLu(null); }} aria-label="Livre copié depuis le jeu" placeholder='{count: 1, id: "minecraft:written_book", components: {…}}' />
            <button type="button" className="btn btn-sm btn-ghost bg-base-200 self-start" onClick={lire} disabled={!collage.trim()}>
                <FontAwesomeIcon icon="fa-solid fa-magnifying-glass" />
                Lire le livre
            </button>
            {lu ? (
                <div className="flex flex-col gap-2 bg-base-200 rounded-2xl p-3" data-testid="import-minecraft">
                    <p className="text-sm">
                        <strong>{lu.pages.length} page{lu.pages.length > 1 ? 's' : ''}</strong>
                        {lu.titre ? <> · « {lu.titre} »</> : null}
                        {lu.auteur ? <> · par {lu.auteur}</> : null}
                    </p>
                    <p className="whitespace-pre-line font-serif bg-[#f3e9d2] text-[#2b2118] rounded-lg p-3 max-w-[18rem] text-sm">{lu.pages[0]}</p>
                    <label className="flex flex-col gap-1 text-sm">
                        <span className="font-semibold">Titre du chapitre</span>
                        <input className="input input-sm input-bordered w-full" name="titre-chapitre-jeu" value={titre} maxLength={200} onChange={(e) => setTitre(e.target.value)} />
                    </label>
                    <button type="button" className="btn btn-sm btn-primary self-end" onClick={ajouter} disabled={envoi}>
                        <FontAwesomeIcon icon="fa-solid fa-plus" />
                        Ajouter comme chapitre
                    </button>
                </div>
            ) : null}
        </div>
    );
}

export default function LivreEnJeu({ livre, chapitres, gestion = false, onChapitre = () => { } }) {
    const [onglet, setOnglet] = useState('donner');
    return (
        <dialog id={LIVRE_EN_JEU_ID} className="modal">
            <div className="modal-box max-w-2xl flex flex-col gap-3">
                <form method="dialog">
                    <button className="btn btn-sm btn-circle btn-ghost absolute right-2 top-2" aria-label="Fermer">✕</button>
                </form>
                <h3 className="font-bold text-lg flex items-center gap-2">
                    <FontAwesomeIcon icon="fa-solid fa-cube" />
                    Livre en jeu
                </h3>
                {gestion ? (
                    <div role="tablist" className="tabs tabs-box tabs-sm">
                        <button type="button" role="tab" aria-selected={onglet === 'donner'} className={`tab ${onglet === 'donner' ? 'tab-active' : ''}`} onClick={() => setOnglet('donner')}>Donner en jeu</button>
                        <button type="button" role="tab" aria-selected={onglet === 'importer'} className={`tab ${onglet === 'importer' ? 'tab-active' : ''}`} onClick={() => setOnglet('importer')}>Importer depuis le jeu</button>
                    </div>
                ) : null}
                {onglet === 'importer' && gestion
                    ? <Importer livre={livre} onChapitre={onChapitre} />
                    : <Donner livre={livre} chapitres={chapitres} />}
                <p className="text-xs opacity-60">Titres de {TITRE_MAX} caractères au plus dans le jeu : les plus longs sont raccourcis.</p>
            </div>
            <form method="dialog" className="modal-backdrop">
                <button>Fermer</button>
            </form>
        </dialog>
    );
}
