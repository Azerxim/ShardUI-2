import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import { apparenceItem } from "@/config/itemsScore";

// Case d'un item, comme dans un coffre : son icône, un nombre en bas à droite, et son état.
// etat : null (servi), « manque » (gueules), « alerte » (or). Sans item : emplacement vide.
// label : lu par les lecteurs d'écran et au survol ; vide si le texte d'à côté le dit déjà.
export default function CaseItem({ item = null, nombre = null, etat = null, grande = false, label = null }) {
    const { icone, couleur } = apparenceItem(item);
    return (
        <span
            className={`case-item ${item ? "" : "case-vide"} ${etat ? `case-${etat}` : ""} ${grande ? "case-grande" : ""}`}
            style={item ? { "--case-couleur": couleur } : undefined}
            title={label ?? undefined}
            data-case={item ?? ""}
            data-etat={etat ?? undefined}
            {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
        >
            <FontAwesomeIcon icon={item ? icone : "fa-solid fa-plus"} />
            {nombre !== null ? <span className={`case-nombre ${nombre ? "" : "case-zero"}`}>{nombre < 0 ? `−${-nombre}` : nombre}</span> : null}
        </span>
    );
}
