import { alerte } from "@/utils/alerte";
import { aller } from "@/services/navigation";
import { getSessionUser } from "@/services/session";

// Lance l'action si l'utilisateur est connecté ; sinon explique pourquoi et propose connexion ou inscription.
// actionLabel complète « Connectez-vous pour … » (ex. "fonder une civilisation").
export function requireLogin(action, actionLabel = "effectuer cette action") {
  if (getSessionUser()) {
    action();
    return;
  }
  alerte({
    icon: "info",
    title: "Connexion requise",
    text: `Connectez-vous pour ${actionLabel}. Pas encore de compte ? L'inscription ne prend que quelques secondes.`,
    showDenyButton: true,
    showCancelButton: true,
    confirmButtonText: "Se connecter",
    denyButtonText: "Créer un compte",
    cancelButtonText: "Annuler",
  }).then((result) => {
    if (result.isConfirmed) aller("/login");
    else if (result.isDenied) aller("/register");
  });
}
