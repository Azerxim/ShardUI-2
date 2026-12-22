import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import '@/components/layout/ImageHero.css'

// Bannière type GrimoireHero mais avec une image de fond floutée au lieu du ciel étoilé.
// image : chemin sans extension, décliné en -960 et -1920, .avif et .webp (original dans ressources/). Une vraie balise
// <img>, et non un fond CSS : le navigateur choisit le format et la taille, et la charge en priorité.
const LARGEURS = [960, 1920];
const sources = (image, format) => LARGEURS.map((largeur) => `${image}-${largeur}.${format} ${largeur}w`).join(', ');

export default function ImageHero({
    image,
    blur = 12,
    icon = 'fa-solid fa-scroll',
    iconColor = 'text-warning',
    title,
    description,
    children,
    topRight,
    className = 'mb-1 py-20 w-full',
}) {
    return (
        <section
            className={`image-hero rounded-3xl px-4 ${className}`}
            style={{
                '--image-hero-blur': `${blur}px`,
            }}
        >
            {image && (
                <picture>
                    <source type="image/avif" srcSet={sources(image, 'avif')} sizes="100vw" />
                    <img
                        className="image-hero-bg"
                        src={`${image}-1920.webp`}
                        srcSet={sources(image, 'webp')}
                        sizes="100vw"
                        alt=""
                        fetchPriority="high"
                    />
                </picture>
            )}
            <div className="image-hero-overlay"></div>
            {topRight && (
                <div className="absolute top-4 right-4 z-10">
                    {topRight}
                </div>
            )}
            <div className="relative max-w-2xl mx-auto text-center flex flex-col items-center gap-5 text-neutral-content">
                {icon && <FontAwesomeIcon icon={icon} size="3x" className={iconColor} />}
                {title && <h1 className="text-4xl md:text-5xl font-bold">{title}</h1>}
                {description && <p className="text-lg opacity-90">{description}</p>}
                {children}
            </div>
        </section>
    );
}
