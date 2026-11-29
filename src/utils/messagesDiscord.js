// ===== Messages Discord affichés sur le site : formats, groupes, préférences =====
// Utilisés par components/bibliotheque/MessagesDiscord.jsx, la page d'un journal et celle des salons du serveur.

export const PER_PAGE_OPTIONS = [5, 10, 20, 50, 100];
export const PER_PAGE_STORAGE_KEY = 'messagesPerPage';
export const GROUP_DELAY_MS = 60 * 1000;
export const IMAGE_EXTENSIONS = /\.(png|jpe?g|gif|webp|avif|bmp)$/i;

export const formatDate = (date) => date ? new Date(date).toLocaleDateString('fr-FR', { year: 'numeric', month: 'long', day: 'numeric' }) : null;
// Date courte (« 1 nov. 2026 ») : tient dans un chiffre clé de la colonne étroite
export const formatDateCourte = (date) => date ? new Date(date).toLocaleDateString('fr-FR', { year: 'numeric', month: 'short', day: 'numeric' }) : null;
export const formatDay = (timestamp) => new Date(timestamp).toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
export const formatTime = (timestamp) => new Date(timestamp).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
export const dayKey = (timestamp) => new Date(timestamp).toDateString();
export const formatSize = (bytes) => bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} Mo` : `${Math.max(1, Math.round((bytes || 0) / 1024))} Ko`;

// Couleur stable par auteur (pastille et nom)
export const authorColor = (authorId) => {
  let hue = 0;
  for (const char of String(authorId ?? "")) hue = (hue * 31 + char.charCodeAt(0)) % 360;
  return `hsl(${hue} 55% 45%)`;
};

// Messages consécutifs d'un même auteur, signés par le même personnage (ou aucun), à moins d'une minute d'intervalle,
// du plus ancien au plus récent. links : Map id du message -> association à un personnage
export const groupMessages = (messages, links) => {
  const personnageOf = (message) => links.get(String(message.id))?.personnage.id ?? null;
  const sorted = [...(messages || [])].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  const groups = [];
  for (const message of sorted) {
    const group = groups[groups.length - 1];
    const last = group?.[group.length - 1];
    if (last && last.author?.id === message.author?.id && personnageOf(last) === personnageOf(message) && new Date(message.timestamp) - new Date(last.timestamp) < GROUP_DELAY_MS) {
      group.push(message);
    } else {
      groups.push([message]);
    }
  }
  return groups;
};

export const readPerPage = () => {
  try {
    const saved = Number(localStorage.getItem(PER_PAGE_STORAGE_KEY));
    return PER_PAGE_OPTIONS.includes(saved) ? saved : 20;
  } catch {
    return 20;
  }
};
