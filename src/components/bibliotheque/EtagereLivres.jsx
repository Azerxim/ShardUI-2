import DynamicIcon from '@/components/ui/DynamicIcon';
import '@/components/bibliotheque/EtagereLivres.css';
import { getContrastTextColor } from '@/utils/contrastColor';
import { VISIBILITES_ECRITS, visibiliteEcrit } from '@/config/ecrits';
import { dateRp } from '@/config/chroniques';

// Mention sur la couverture : à paraître (date RP à venir, vu par ceux qui gèrent le livre), réservé ou privé
const mention = (book) => {
    if (book.acces?.a_paraitre) return { icon: 'fa-solid fa-hourglass-half', texte: book.acces.parution_rp ? `Paraîtra le ${dateRp(String(book.acces.parution_rp).slice(0, 10))}` : 'À paraître' };
    const visibilite = visibiliteEcrit(book);
    return visibilite === 'public' ? null : { icon: VISIBILITES_ECRITS[visibilite].icon, texte: VISIBILITES_ECRITS[visibilite].label };
};

const COULEUR_DEFAUT = '#cd9f5a';
// Marge gardée entre la couverture tournée et les bords de l'écran (px)
const MARGE_ECRAN = 8;

// Au survol ou au focus : la couverture se présente centrée sur la place du livre, mais reste dans l'écran (premier
// ou dernier livre d'une rangée). --decalage : bord gauche de la couverture, par rapport au dos (EtagereLivres.css)
const cadrer = (event) => {
    const scene = event.currentTarget;
    const rect = scene.getBoundingClientRect();
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const couverture = parseFloat(scene.style.getPropertyValue('--couverture')) * rem;
    const voulu = rect.left + (rect.width - couverture) / 2;
    const largeur = document.documentElement.clientWidth;
    const gauche = Math.min(Math.max(voulu, MARGE_ECRAN), Math.max(MARGE_ECRAN, largeur - couverture - MARGE_ECRAN));
    scene.style.setProperty('--decalage', `${gauche - rect.left}px`);
};
// Proportions d'une couverture : largeur = 70 % de la hauteur
const RATIO_COUVERTURE = 0.7;

// Étagère de livres. Debout (vertical), chaque livre est un volume en 3D : on voit son dos ; au survol (ou au focus
// clavier), il sort de l'étagère et tourne pour montrer sa couverture (EtagereLivres.css). Couché (horizontal) : le dos
// seulement.
export default function EtagereLivres({ books, height = 12, width = 4, orientation = 'vertical' }) {
    return (
        <>
            {/* Etagere avec des livres cliquable */}
            <div className='flex w-full my-2 gap-3 flex-wrap items-end'>
                {books.map((book) => {
                    const couleur = book.cover_color || COULEUR_DEFAUT;
                    const textColor = getContrastTextColor(couleur);
                    const infobulle = (
                        // Infobulle au survol : absente sur écran tactile, largeur limitée pour ne pas sortir de l'écran ;
                        // livre debout : centrée sur la couverture tournée (EtagereLivres.css)
                        <div className="livre-infobulle hidden sm:block absolute bottom-full mb-3 left-1/2 -translate-x-1/2 z-20 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none w-max max-w-[min(20rem,90vw)] text-center bg-encre text-os px-3 py-1 rounded-2xl text-xs">
                            {book.description || 'Pas de description disponible.'}
                        </div>
                    );

                    if (orientation !== 'vertical') {
                        return (
                            <div key={book.id} className="book-container relative group">
                                <a
                                    href={book.link}
                                    className="book-spine book-spine-horizontal cursor-pointer shadow-md transition-shadow duration-300 group-hover:shadow-xl group-hover:z-10 flex border-0 rounded-l-sm rounded-r-md flex-row items-center gap-2"
                                    style={{ backgroundColor: couleur, width: `${width}rem`, height: `${height}rem` }}
                                >
                                    <div className="pl-2 flex items-center">
                                        <DynamicIcon icon={book.cover_icon} fallback="fa-solid fa-book" className="text-lg" style={{ color: textColor }} />
                                    </div>
                                    <div className="flex-1 flex items-center p-2 font-bold text-sm text-center overflow-hidden" style={{ color: textColor }}>
                                        <span className="line-clamp-1 truncate">{book.title}</span>
                                    </div>
                                    <div className="book-pages-side" />
                                </a>
                                {infobulle}
                            </div>
                        );
                    }

                    return (
                        <div
                            key={book.id}
                            className="book-container livre-3d-scene relative group"
                            onMouseEnter={cadrer}
                            onFocus={cadrer}
                            style={{
                                '--epaisseur': `${width}rem`,
                                '--hauteur': `${height}rem`,
                                '--couverture': `${height * RATIO_COUVERTURE}rem`,
                            }}
                        >
                            <span className="livre-3d" aria-hidden="true">
                                {/* Dos, face visible sur l'étagère */}
                                <span className="livre-face livre-dos book-spine book-spine-vertical rounded-t-sm rounded-b-md flex flex-col" style={{ backgroundColor: couleur }}>
                                    <span className="book-pages-top" />
                                    <span className="flex-1 flex items-center p-2 font-bold text-sm text-center overflow-hidden writing-mode-vertical-upward" style={{ color: textColor }}>
                                        <span className="line-clamp-1 truncate">{book.title}</span>
                                    </span>
                                    <span className="pb-2 pt-1 flex justify-center">
                                        <DynamicIcon icon={book.cover_icon} fallback="fa-solid fa-book" className="text-lg" style={{ color: textColor }} />
                                    </span>
                                </span>
                                {/* Couverture, à angle droit derrière le dos : elle se tourne vers le lecteur au survol */}
                                <span className="livre-face livre-couverture rounded-r-md rounded-l-sm flex flex-col justify-between p-3" style={{ backgroundColor: couleur, color: textColor }} aria-hidden="true">
                                    <span className="flex items-start justify-between gap-1">
                                        {mention(book) ? (
                                            <span className="flex items-center gap-1 rounded-full bg-black/35 text-white px-1.5 py-0.5 text-[0.6rem] leading-tight">
                                                <DynamicIcon icon={mention(book).icon} fallback="fa-solid fa-lock" />
                                                {mention(book).texte}
                                            </span>
                                        ) : <span />}
                                        <DynamicIcon icon={book.cover_icon} fallback="fa-solid fa-book" className="text-xl opacity-90" />
                                    </span>
                                    <span className="font-serif font-bold text-sm leading-tight line-clamp-5 break-words">{book.title}</span>
                                    <span className="text-xs opacity-80 truncate">{book.author}</span>
                                </span>
                            </span>
                            {/* Le lien est une zone à plat, posée sur le livre puis sur la couverture tournée : les navigateurs ne
                                reçoivent pas les clics sur des faces tournées en 3D */}
                            <a href={book.link} className="livre-3d-lien cursor-pointer" aria-label={book.author ? `${book.title}, par ${book.author}` : book.title} />
                            {infobulle}
                        </div>
                    );
                })}
            </div>
        </>
    );
}
