import { DISCORD_INVITE } from '@/utils/parcours';

const serverURL = import.meta.env.VITE_SERVER_URL;

// Textes des étapes du parcours (ordre, numéros et chemins : utils/parcours.js) ; la prochaine à faire devient le bouton principal du héros
export const ETAPES_PARCOURS = {
  codex: { icon: "fa-solid fa-scroll", title: "Lisez le Codex", description: "Les règles du serveur et du rôle-play, à parcourir avant toute chose.", link: "/codex", action: "Lire le Codex" },
  discord: { icon: "fa-brands fa-discord", title: "Candidatez sur le Discord", description: "Rejoignez le Discord et déposez votre candidature pour être ajouté à la whitelist du serveur.", link: DISCORD_INVITE, externe: true, action: "Candidater sur le Discord", complement: { icon: "fa-solid fa-file-signature", label: "Préparer ma candidature", link: "/outils#candidature" } },
  serveur: { icon: "fa-solid fa-network-wired", title: "Rejoignez le serveur", description: <>Ajoutez l'adresse <b className="text-primary">{serverURL}</b> dans Minecraft Java.</>, action: "Copier l'IP du serveur" },
  compte: { icon: "fa-solid fa-user-plus", title: "Créez votre compte", description: "Inscrivez-vous en quelques secondes pour entrer dans l'histoire.", link: "/register", action: "Créer un compte" },
  civilisation: { icon: "fa-solid fa-flag", title: "Fondez une civilisation ou rejoignez-en une", description: "Fondez la vôtre, ou demandez à rejoindre une civilisation existante depuis sa page.", link: "/civilisations", action: "Fonder ou rejoindre une civilisation" },
  personnage: { icon: "fa-solid fa-masks-theater", title: "Créez votre personnage", description: "Son nom, son espèce, sa ville : c'est lui qui signera vos récits.", link: "/personnages?nouveau=1", action: "Créer mon personnage" },
};

// Les deux chemins du parcours après la candidature (branche des étapes dans utils/parcours.js)
export const BRANCHES_PARCOURS = [
  { id: "a", icon: "fa-solid fa-cube", titre: "En jeu", classe: "" },
  { id: "b", icon: "fa-solid fa-globe", titre: "Sur le site", classe: "md:col-span-2" },
];
