import Swal from "sweetalert2";

// ===== SweetAlert2 au-dessus des fenêtres =====
// Une fenêtre ouverte (<dialog> modal) passe au-dessus de toute la page et rend le reste inerte : une alerte
// SweetAlert2 ajoutée au <body> resterait dessous, invisible et sans clic. Tant que les alertes n'ont pas toutes été
// remplacées par utils/fenetres.jsx (toast, confirmer, demander), chaque alerte s'ouvre donc DANS la fenêtre du dessus,
// et repasse dans le <body> quand cette fenêtre se ferme (l'alerte de succès d'un formulaire reste ainsi affichée).

const fenetreDuDessus = () => [...document.querySelectorAll("dialog[open]")].pop() ?? null;

export function installerCouches() {
    const fire = Swal.fire.bind(Swal);
    Swal.fire = (...args) => {
        const options = args[0] !== null && typeof args[0] === "object"
            ? args[0]
            : { title: args[0], html: args[1], icon: args[2] };
        const cible = options.target ?? fenetreDuDessus();
        return fire(cible ? { ...options, target: cible } : options);
    };

    // L'événement close ne remonte pas : on l'écoute à la descente
    document.addEventListener("close", (event) => {
        if (!(event.target instanceof HTMLDialogElement)) return;
        event.target.querySelectorAll(":scope > .swal2-container").forEach((conteneur) => {
            (fenetreDuDessus() ?? document.body).appendChild(conteneur);
        });
    }, true);
}
