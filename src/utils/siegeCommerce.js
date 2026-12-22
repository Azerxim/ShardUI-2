import { creerMagasin } from "@/services/api";
import { alerte } from "@/utils/alerte";
import { alerteErreur } from "@/utils/alerteErreur";

// Commerce créé depuis une fiche (ville, civilisation) : son premier magasin, le siège, est placé aux coordonnées de la
// ville. Renvoie le magasin, ou null si le commerce est créé sans lui (l'erreur est affichée).
export async function placerSiege(commerce, ville) {
    try {
        const { magasin } = await creerMagasin({
            commerce_id: commerce.id, title: commerce.title, ville_id: ville.id, dimension_id: ville.dimension_id, x: ville.x, z: ville.z,
            founded_date: commerce.date_founded, is_siege: true, is_public: commerce.is_public,
        });
        // Public, il apparaît sur la fiche de la ville ; privé, il faut dire où le retrouver
        if (!commerce.is_public) alerte({ icon: "info", title: "Commerce privé", text: `« ${commerce.title} » n'apparaît pas sur la fiche de la ville : retrouvez-le dans vos commerces.` });
        return magasin;
    } catch (error) {
        alerteErreur("Le commerce est créé, mais son siège n'a pas pu être placé : ajoutez-le depuis sa fiche", error);
        return null;
    }
}
