import { useEffect, useState } from "react";

import { getCivilisationById, getZonesOfCivilisation } from "@/services/api";
import { couleurFiche, couleurValide } from "@/utils/couleurFiche";
import { parseIcon } from "@/utils/fontawesomeFull";

// Formes qui colorent un territoire : les textes et marqueurs ont la couleur de leur libellé ou de leur épingle
const ZONES = new Set(["Polygon", "Rectangle", "Circle"]);

// Icône du blason d'une civilisation (champ `icon`, choisi parmi toutes les icônes comme pour les religions), sinon le
// drapeau : à afficher avec DynamicIcon (ou Blason) et DEFAULT_CIVILISATION_ICON en repli (icône introuvable)
export const DEFAULT_CIVILISATION_ICON = "fa-solid fa-flag";

export function civilisationIcon(civilisation) {
  const icon = parseIcon(civilisation?.icon);
  return icon ? `${icon.prefix} fa-${icon.iconName}` : DEFAULT_CIVILISATION_ICON;
}

// Couleur d'une civilisation pour l'en-tête de sa fiche (et de ses villes, de ses guerres, ses blasons) :
//  1. sa couleur, choisie sur sa fiche (couleurConnue si la page l'a déjà, sinon lue dans l'API) ;
//  2. sinon celle de ses frontières sur la carte (anciennes civilisations sans couleur) ;
//  3. sinon un émail dérivé de son identifiant.
// La même couleur colore par défaut ses marqueurs, villes et quartiers sur la carte (Shard-Maps, CivilisationColor).
// id null : null (pas de civilisation).
export function useCouleurCivilisation(id, couleurConnue = undefined) {
  // Couleurs lues dans l'API, avec la civilisation à laquelle elles appartiennent (ignorées quand id change)
  const [lu, setLu] = useState({ id: null, propre: null, carte: null });

  useEffect(() => {
    if (!id) return undefined;
    let annule = false;
    Promise.all([
      getCivilisationById(id).then((data) => couleurValide(data?.civilisation?.color)).catch(() => null),
      getZonesOfCivilisation(id)
        .then((zones) => (Array.isArray(zones) ? zones : []).filter((zone) => ZONES.has(zone.shape_type)).map((zone) => couleurValide(zone.color)).find(Boolean) ?? null)
        .catch(() => null),
    ]).then(([propre, carte]) => {
      if (!annule) setLu({ id, propre, carte });
    });
    return () => {
      annule = true;
    };
  }, [id]);

  if (!id) return null;
  // Couleur passée par la page (à jour dès sa modification), même vide : null = la civilisation n'en a pas
  const propre = couleurConnue !== undefined ? couleurValide(couleurConnue) : lu.id === id ? lu.propre : null;
  return couleurFiche(propre ?? (lu.id === id ? lu.carte : null), id);
}
