// ===== Notifications sur cet appareil (Web Push) =====
// Le navigateur donne une adresse d'envoi, confiée à l'API (envoi_notifications.py) ; public/sw.js affiche ce qui arrive,
// même site fermé. Il faut le service worker (build de production) et l'accord du joueur. Sur iPhone, seul le site
// installé sur l'écran d'accueil y a droit.
import { ajouterAppareil } from "@/services/api";

export const pushPossible = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const inscription = async () => (pushPossible() ? (await navigator.serviceWorker.getRegistration()) ?? null : null);

export async function abonnementActuel() {
  try {
    return (await (await inscription())?.pushManager.getSubscription()) ?? null;
  } catch {
    return null;
  }
}

function nomAppareil() {
  const ua = navigator.userAgent;
  const trouver = (liste) => liste.find(([motif]) => motif.test(ua))?.[1];
  const navigateur = trouver([[/Edg\//, "Edge"], [/OPR\//, "Opera"], [/Firefox\//, "Firefox"], [/Chrome\//, "Chrome"], [/Safari\//, "Safari"]]);
  const systeme = trouver([[/Android/, "Android"], [/iPhone|iPad/, "iPhone"], [/Windows/, "Windows"], [/Mac OS/, "Mac"], [/Linux/, "Linux"]]);
  return [navigateur ?? "Navigateur", systeme].filter(Boolean).join(" · ");
}

function octets(base64url) {
  const texte = atob(base64url.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(base64url.length / 4) * 4, "="));
  return Uint8Array.from(texte, (caractere) => caractere.charCodeAt(0));
}

// Demande l'accord, abonne le navigateur et l'enregistre ; renvoie la liste des appareils
export async function activerAppareil(clePublique) {
  if (!pushPossible()) throw new Error("Ce navigateur ne sait pas recevoir de notifications. Sur iPhone, installez d'abord le site sur l'écran d'accueil.");
  const reg = await inscription();
  if (!reg) throw new Error("L'application n'est pas encore prête sur cet appareil : rechargez la page, puis réessayez.");
  if ((await Notification.requestPermission()) !== "granted") {
    throw new Error("Les notifications sont bloquées pour ce site : autorisez-les dans les réglages du navigateur.");
  }
  // Un ancien abonnement peut tenir à une autre clé : on repart d'un neuf
  await (await reg.pushManager.getSubscription())?.unsubscribe();
  const abonnement = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: octets(clePublique) });
  const { endpoint, keys } = abonnement.toJSON();
  try {
    return await ajouterAppareil({ endpoint, p256dh: keys.p256dh, auth: keys.auth, nom: nomAppareil() });
  } catch (error) {
    await abonnement.unsubscribe();
    throw error;
  }
}

// À la déconnexion voulue : le navigateur ne reçoit plus rien (l'API oublie l'adresse au premier envoi refusé).
// Une session simplement expirée garde ses notifications.
export async function oublierAppareil() {
  const desabonner = abonnementActuel().then((abonnement) => abonnement?.unsubscribe()).catch(() => { });
  await Promise.race([desabonner, new Promise((resolve) => setTimeout(resolve, 1500))]);
}
