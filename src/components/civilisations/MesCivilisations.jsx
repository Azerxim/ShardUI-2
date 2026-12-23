import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import DynamicIcon from "@/components/ui/DynamicIcon";
import TitleH2 from "@/components/ui/TitleH2";
import { couleurFiche, encreSur } from "@/utils/couleurFiche";
import { useMesCivilisations } from "@/utils/mesCivilisations";
import { plural } from "@/utils/plural";
import { DEFAULT_CIVILISATION_ICON, civilisationIcon } from "@/utils/useCouleurCivilisation";

// Civilisations du joueur en tête de la liste : la sienne sans avoir à la chercher. Rien sans session ni civilisation.
export default function MesCivilisations() {
    const { miennes } = useMesCivilisations();
    if (!miennes.length) return null;
    return (
        <section id="mes-civilisations" className="flex flex-col gap-3 w-full">
            <TitleH2 text={miennes.length > 1 ? "Mes civilisations" : "Ma civilisation"} icon="fa-solid fa-crown" />
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {miennes.map(({ civilisation, role, villes }) => {
                    const couleur = couleurFiche(civilisation.color, civilisation.id);
                    return (
                        <li key={civilisation.id}>
                            <a href={`/civilisation/${civilisation.id}`} className="flex items-center gap-3 h-full bg-base-200 hover:bg-base-300 transition-colors rounded-2xl p-3">
                                <span className="shrink-0 grid place-items-center size-11 rounded-xl" style={{ backgroundColor: couleur, color: encreSur(couleur) }}>
                                    <DynamicIcon icon={civilisationIcon(civilisation)} fallback={DEFAULT_CIVILISATION_ICON} />
                                </span>
                                <span className="flex flex-col flex-1 min-w-0">
                                    <span className="font-semibold break-words">{civilisation.title}</span>
                                    <span className="text-sm opacity-70">{role} · {plural(villes.length, "ville")}</span>
                                </span>
                                <FontAwesomeIcon icon="fa-solid fa-chevron-right" className="opacity-50" />
                            </a>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
