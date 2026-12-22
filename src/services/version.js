// ===== Site mis à jour pendant une visite =====
// Chaque page est un fichier du build au nom haché : après une mise à jour, un onglet déjà ouvert peut en demander un qui
// n'existe plus. La page est alors rechargée une fois pour prendre la nouvelle version ; si l'échec se répète dans la
// minute, ou hors ligne, components/layout/FiletErreur.jsx prend le relais.
const CLE = "tetrago:rechargement-version";
const DELAI_MS = 60_000;

export function surveillerVersion() {
  window.addEventListener("vite:preloadError", (event) => {
    if (!navigator.onLine) return;
    try {
      if (Date.now() - Number(sessionStorage.getItem(CLE)) < DELAI_MS) return;
      sessionStorage.setItem(CLE, String(Date.now()));
    } catch {
      return; // stockage refusé : pas de rechargement automatique, qui pourrait boucler
    }
    event.preventDefault();
    window.location.reload();
  });
}
