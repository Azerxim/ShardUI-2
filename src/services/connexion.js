// Connexion par adresse e-mail et mot de passe, partagée par la page /login et la connexion rapide du menu latéral.
// Deux appels : POST /users/login vérifie les identifiants et renvoie le profil, puis POST /users/token donne le jeton.
// Le profil n'est enregistré qu'une fois le jeton obtenu, pour ne jamais laisser une session à moitié ouverte.
import { getApiURL } from "@/services/api";
import { getUserToken } from "@/utils/getAuthToken";
import { setSessionUser } from "@/services/session";
import { lancementAVenir } from "@/config/saison";

// Page ouverte après une connexion ou une inscription : « Mon royaume », ou le profil avant le lancement de la saison
export const pageApresConnexion = () => (lancementAVenir() ? "/profil" : "/");

// Durées de validité proposées (heures)
export const DUREES_SESSION = [
  { heures: 1, texte: "1 heure" },
  { heures: 6, texte: "6 heures" },
  { heures: 24, texte: "24 heures (par défaut)" },
  { heures: 72, texte: "3 jours" },
  { heures: 168, texte: "7 jours" },
  { heures: 720, texte: "30 jours" },
];

// Erreur dont le message peut être montré tel quel ; titre : en-tête de l'alerte
export class ErreurConnexion extends Error {
  constructor(titre, message) {
    super(message);
    this.titre = titre;
  }
}

const INTERDITS = ["'", '"', ";", "--"];

// Renvoie le profil de l'utilisateur connecté ; lève ErreurConnexion (refus) ou l'erreur réseau d'origine
export async function seConnecter(email, password, expiryHours = 24) {
  if (INTERDITS.some((motif) => email.includes(motif) || password.includes(motif))) {
    throw new ErreurConnexion(
      "Caractères non autorisés",
      "Les guillemets, points-virgules et doubles tirets ne sont pas acceptés dans l'adresse e-mail ni dans le mot de passe.",
    );
  }

  const reponse = await fetch(`${getApiURL()}/users/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await reponse.json().catch(() => ({}));
  if (data.code !== 200 || !data.user) {
    throw new ErreurConnexion("Connexion refusée", data.text || "Adresse e-mail ou mot de passe incorrect.");
  }

  const token = await getUserToken(data.user.username, password, expiryHours);
  localStorage.setItem("token", token);
  setSessionUser(data.user);
  return data.user;
}
