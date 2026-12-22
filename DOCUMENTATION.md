# ShardUI-2 — Documentation

Site web du serveur Minecraft RP **Tetrago** : comptes, bibliothèque, civilisations, religions, commerces,
alliances, guerres, personnages, codex et pages d'administration. Application React monopage qui consomme
[Shard-API](../Shard-API) et ouvre l'éditeur de [ShardUI-2-Maps](../ShardUI-2-Maps).

Version actuelle : `2.0.14` (voir `package.json`).

## Sommaire

- [Vue d'ensemble](#vue-densemble)
- [Installation](#installation)
- [Configuration](#configuration)
- [Scripts](#scripts)
- [Organisation du code](#organisation-du-code)
- [Pages et routes](#pages-et-routes)
- [Session et droits](#session-et-droits)
- [Appels à l'API](#appels-à-lapi)
- [Modales de formulaire](#modales-de-formulaire)
- [Liens avec la carte](#liens-avec-la-carte)
- [Icônes FontAwesome](#icônes-fontawesome)
- [Tests d'utilisabilité](#tests-dutilisabilité)
- [Déploiement](#déploiement)
- [Points d'attention](#points-dattention)

## Vue d'ensemble

| Élément | Choix |
| --- | --- |
| Interface | React 19, React Router 7 |
| Outil de build | Vite 8 |
| Style | Tailwind CSS 4 + DaisyUI 5 |
| Icônes | FontAwesome 7 (`@fortawesome/react-fontawesome`) |
| Alertes | SweetAlert2 |
| Markdown | `react-markdown` + `remark-gfm` |
| HTTP | `fetch` (`src/services/api.js`) |
| Tests | Playwright (`tests/ux`) |
| Qualité | ESLint 10 (`eslint.config.js`) |

## Installation

Prérequis : Node.js 18 ou plus, npm, une Shard-API accessible.

```bash
npm install            # ou, depuis la racine de Shard-2 : npm run ui:init
# créer .env (et .env.development pour le développement), voir Configuration
npm run dev
```

En développement, lancer aussi Shard-API (`npm run dev` dans `Shard-API`) et, pour l'éditeur de carte,
ShardUI-2-Maps (`npm run dev` dans `ShardUI-2-Maps`). `npm run dev` à la racine de Shard-2 lance les trois.

## Configuration

Vite lit `.env`, puis `.env.<mode>` par-dessus (`.env.development` pour `npm run dev`). Ces fichiers ne sont pas
versionnés. Seules les variables préfixées `VITE_` sont incluses dans le code envoyé au navigateur : **elles sont
publiques**.

| Variable | Lue par | Rôle |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `services/api.js` | URL de Shard-API sans `/api`. Vide : appels relatifs (`/api/...`) sur l'origine du site |
| `VITE_MAPS_BASE_URL` | `config/maps.js` | URL de ShardUI-2-Maps : cartes intégrées, liens du site et éditeur (défaut `https://map.beta.tetrago.fr`) |
| `VITE_SERVER_URL` | `pages/home/HomePage.jsx` | Adresse du serveur Minecraft affichée sur l'accueil |
| `VITE_SAISON_LANCEMENT` | `config/saison.js` | Accueil « saison 3 prochainement » : vide (désactivé), date ISO (compte à rebours, puis accueil habituel une fois la date passée) ou tout autre texte (annonce sans date). Aperçu permanent sur `/lancement` |
| `API_PROXY_TARGET` | `vite.config.js` | Cible du proxy `/api` du serveur de développement (défaut `http://127.0.0.1:8002`) ; non exposée |

Configuration de développement actuelle (`.env.development`) :

```env
VITE_MAPS_BASE_URL=http://localhost:3005
VITE_API_BASE_URL=
API_PROXY_TARGET=http://127.0.0.1:8001
```

Avec `VITE_API_BASE_URL` vide, le navigateur n'appelle que le serveur Vite, qui relaie `/api` vers Shard-API.
Cela fonctionne aussi à travers VS Code Remote SSH, où seul le port de Vite est redirigé. `API_PROXY_TARGET` doit
correspondre à `api.development` dans la configuration de Shard-API.

Le serveur de développement accepte les noms d'hôte `localhost`, `192.168.5.100`, `tetrago.fr`, `beta.tetrago.fr` et
`dev.tetrago.fr` (`server.allowedHosts`).

## Scripts

| Commande | Effet |
| --- | --- |
| `npm run dev` | Serveur Vite en mode `development` (lance `icons` avant) |
| `npm run start` | Serveur Vite ouvert au réseau (`0.0.0.0:5173`, mode `start`, lance `icons` avant) |
| `npm run build` | Build de production dans `dist/` (lance `icons` avant) |
| `npm run preview` | Sert le build de `dist/` |
| `npm run lint` | ESLint |
| `npm run icons` | Régénère `src/config/fontawesome.icons.js` |
| `npm run test:ux` | Tests Playwright |

## Organisation du code

```
src/
├── main.jsx                  # Point d'entrée : routeur, icônes, connexion de l'éditeur de carte
├── App.jsx                   # Routes et mise en page (contenu + pied de page)
├── main.css, App.css         # Styles globaux (Tailwind, DaisyUI)
├── services/
│   ├── api.js                # Tous les appels à Shard-API
│   ├── session.js            # Utilisateur et jeton en localStorage
│   ├── authorisation.js      # checkMemberAuth, checkUserID
│   └── mapEditor.js          # Ouverture de l'éditeur de carte et transmission du jeton
├── config/                   # Données de configuration, sans JSX
│   ├── modals/               # Un fichier par formulaire (civilisation.js, ville.js…), lu par DynamicModal
│   ├── navbar.js             # Entrées de la barre de navigation
│   ├── maps.js               # MAPS_BASE_URL : adresse de ShardUI-2-Maps (VITE_MAPS_BASE_URL)
│   └── fontawesome.icons.js  # Généré par npm run icons (ne pas éditer)
├── utils/                    # Utilitaires (erreurs d'API, titres, pluriels, couleurs, conflits, personnages…)
├── pages/                    # Une page par route (voir ci-dessous)
└── components/
    ├── ui/                   # Générique : titres, Stat, ListCard, Skeleton, éditeurs de texte, icônes
    ├── layout/               # Barre de navigation, pied de page, bandeaux (Hero, GrimoireHero, ImageHero)
    ├── modals/               # Moteur de modales (DynamicModal, FormModal) et fields/ (champs dynamiques)
    ├── users/                # Comptes et profils (Login, Register, Profil, UsersList…)
    ├── membres/              # Appartenance à une entité RP (MemberButton, JoinHint, TransferFounderModal)
    ├── bibliotheque/         # Étagères de journaux et livres, chapitres
    ├── civilisations/        # Ville, religions d'une ville, résidents
    ├── personnages/          # Avatar et chip de personnage
    ├── conflits/             # Alliances et guerres (ConflictsSection)
    └── carte/                # Carte intégrée (MapEmbed)
scripts/generate-fontawesome-icons.mjs
tests/ux/                     # Tests Playwright et faux services
public/                       # Logos et images
```

### Conventions de rangement

- **Imports internes en alias `@/`** : `@` pointe sur `src/` (déclaré dans `vite.config.js` et `jsconfig.json`).
  On écrit `import Navbar from "@/components/layout/Navbar"` plutôt qu'un chemin relatif `../../`.
  Sans exception : même un CSS voisin s'importe par l'alias.
- **Dossiers en minuscules** ; composants en `PascalCase`, données et utilitaires en `camelCase` / `kebab-case`.
- **Une page = un fichier `*Page.jsx`** dont le nom est exactement celui de son export par défaut,
  dans `pages/<domaine>/`.
- **`components/` ne contient que des composants** : toute donnée de configuration va dans `config/`,
  toute fonction sans rendu dans `utils/`.
- **Un composant utilisé par plusieurs domaines** va dans `components/ui/` ; sinon il reste dans le dossier
  de son domaine.

### Utilitaires notables (`utils/`)

| Fichier | Rôle |
| --- | --- |
| `apiError.js` | Message lisible à partir d'une erreur de l'API (nomme les champs refusés par leur libellé) |
| `conflits.js` | Libellés et règles partagés des alliances et guerres ; entités que l'utilisateur peut représenter |
| `contrastColor.js` | Texte blanc ou noir selon la couleur de fond (YIQ) |
| `fontawesomeFull.js` | Chargement à la demande des packs d'icônes complets |
| `getAuthToken.js` | `getUserToken()` : demande un jeton à `/users/token` |
| `memberships.js` | Civilisations, religions et commerces dont un utilisateur est membre |
| `oauthProviders.js` | Fournisseurs affichés (Discord, Minecraft/Microsoft), `soon: true` pour « Bientôt disponible » |
| `pageTitle.js` | `RouteTitle` (titre par route) et `usePageTitle` (nom de l'élément affiché) |
| `personnages.js` | Libellés, résidence, rendu du skin (mc-heads.net), options du formulaire |
| `plural.js` | « 1 ville », « 3 villes » |
| `religionColor.js` | Couleur et icône d'une religion, identiques sur la carte |
| `requireLogin.js` | Lance une action ou propose de se connecter / s'inscrire |
| `showModal.js` | Ouvre une modale `<dialog>` par son identifiant |

## Pages et routes

Les routes sont déclarées dans `src/App.jsx`. Le titre de l'onglet vient de `pageTitle.js`
(« Titre - Tetrago »), puis du nom de l'élément sur les pages de détail.

| Route | Page | Accès |
| --- | --- | --- |
| `/` | Visiteur : accueil du site, adresse du serveur, parcours. Joueur connecté : « Mon royaume » | Public |
| `/accueil` | Accueil du site, même connecté (sans session : renvoie à `/`) | Connecté |
| `/mon-royaume` | Mon royaume (`MonRoyaumePage`) : sa civilisation (sélecteur s'il en a plusieurs), date RP, ce qui attend une décision, villes, guerres et troupes, alliances, personnages ; page ouverte après la connexion (`pageApresConnexion`) | Connecté |
| `/codex` | Règles du serveur (contenu dans `pages/codex/CodexPage.jsx`) | Public |
| `/civilisation/:civ_id/ville/:id#marches` | Zones commerciales, jours de marché et foires de la ville (`ZonesCommercialesSection`) | Public (gestion : dirigeants de la civilisation) |
| `/civilisation/:civ_id/ville/:id#batiments` | Bâtiments et score RP de la ville : déclaration, sources, items, connexions (routes, liaisons maritimes, `ConnexionsListe`) ; habitants (UC), armée (UM) et religions (UR) en découlent (`components/scoreRp/BatimentsSection`) | Public (détails : membres ; déclaration : dirigeants et modérateurs RP) |
| `/actions-secretes` | Actions secrètes : dépôt (action ou piège mortel), registre public, lecture tracée (modérateurs RP), révélation, verdict des pièges | Public (dépôt : connecté) |
| `/moderation` | Tableau de bord des modérateurs RP : à traiter (guerres, fermes, pièges), suivi, historique filtrable | Modérateurs RP et administrateurs (accès décidé par l'API) |
| `/fermes` | Déclaration des fermes (photo comprise) et suivi ; file de validation des modérateurs RP (`#a-examiner`) ; `#ferme-:id` descend jusqu'à une ferme | Connecté (déclarant et modérateurs RP seulement) |
| `/calendrier` | Calendrier des événements RP : grille du mois (`?mois=AAAA-MM`), programme avec inscriptions (`#evenement-:id`), annonce et gestion ; foires des villes en lecture seule | Public (annoncer, s'inscrire : connecté) |
| `/chroniques` | Frise de l'histoire du monde, filtrable par catégorie ; faits marquants des modérateurs RP | Public (faits : modérateur RP) |
| `/roadmap` | Feuille de route (contenu dans `pages/roadmap/RoadmapPage.jsx`), atteinte par le pied de page | Public |
| `/login`, `/register` | Connexion, inscription, connexion par compte externe | Public |
| `/auth/:provider/callback` | Retour de Discord ou Microsoft (connexion ou liaison) | Public |
| `/profil` | Mon profil : informations, comptes liés, adhésions, personnages, actions en attente | Connecté |
| `/profil/:user_id` | Profil public (rôles, compte Minecraft, adhésions, écrits) | Public |
| `/users` | Liste des utilisateurs | Administrateur |
| `/users/:user_id` | Édition d'un profil (rôles administrateur et modérateur RP) | Administrateur |
| `/bibliotheque` | Étagères des journaux et des livres | Public |
| `/bibliotheque/journal/:id` | Messages du salon Discord, attribution aux personnages | Public (actions : connecté) |
| `/bibliotheque/livre/:id` | Livre, chapitres et contenus ; liens vers civilisations, religions, commerces, alliances et personnages (`LivreLiensSection`), affichés sur leur fiche (`LivresLiesSection`, `#livres`) | Public (édition : auteur ou dirigeants d'une civilisation liée ; lier : aussi droits sur l'entité) |
| `/civilisations`, `/civilisation/:id` | Liste et fiche (gouvernement, membres, villes, alliances, guerres, mercenaires `#mercenaires`, habitants, carte) | Public |
| `/civilisation/:civ_id/ville/:id` | Ville : quartiers, religions, magasins, habitants, carte | Public |
| `/quartier/:id` | Quartier : religions, habitants, carte | Public |
| `/religions`, `/religion/:id` | Liste et fiche (membres, présence, guerres de religion) | Public |
| `/commerces`, `/commerce/:id` | Liste et fiche (membres, magasins, sources exploitées `#sources`, filiales) ; prochaines foires (`/commerces#foires`) et jours de marché des zones ; catalogue de chaque magasin (`CatalogueMagasin`, tenu par le Fondateur et les Admins) et recherche « Où acheter ? » (`/commerces#ou-acheter`, `OuAcheter`) ; `/commerce/:id#magasin-:id` descend jusqu'au magasin | Public |
| `/alliances`, `/alliance/:id` | Liste et fiche (membres, invitations, guerres) | Public |
| `/guerres`, `/guerre/:id` | Liste (et marché des mercenaires, `#mercenaires`), fiche, chronologie, camps, zones de conflit, troupes (`TroupesSection` : levée ville par ville, champ de bataille ou mouvement, engagement de mercenaires, `#troupes` ; affichées sur la carte intégrée, envoyées par `postMessage` à Shard-Maps `layers/troupes.js`), cibles (`CiblesSection` : destructibles des villes des deux camps, `#cibles`) | Public (déclarations non validées : parties et modérateurs) |
| `/personnages`, `/personnage/:id` | Liste et fiche d'un personnage ; portrait et skin envoyés depuis le formulaire (`enregistrerPersonnage`, `utils/personnages.js`) ; skin affiché en 3D (`components/personnages/SkinViewer3D`, bibliothèque skinview3d chargée à la demande, repli sur le rendu 2D de mc-heads.net sans WebGL ou si la texture refuse le CORS) ; section « Famille » de la fiche (`FamilleSection` : maison, parents, conjoints, enfants, fratrie, héritiers, `#famille`) et demandes de parenté en attente (fiche et liste) | Public (édition : son joueur ou un administrateur) |
| `/maisons`, `/maison/:id` | Maisons nobles : liste, fondation, fiche avec blason (`BlasonMaison`), membres et arbre de la lignée (`ArbreMaison`) | Public (fonder, entrer : connecté ; gérer : chef, fondateur, modérateurs RP) |
| `/petites-annonces` | Petites annonces entre civilisations ; « Préparer la cession » ouvre la section Commerce préremplie (`?cession=…#commerce`) | Public (publier, répondre : dirigeants) |
| `/contrats` | Quêtes et contrats entre joueurs | Public (proposer, accepter : connecté) |
| `/notifications` | Canaux par famille, appareils abonnés (`services/push.js`), fiches suivies (`utils/useSuivi.js`) | Connecté |
| `/admin` | Redirige vers `/admin/dimensions` | — |
| `/admin/dimensions` | Dimensions de la carte | Administrateur |
| `/admin/personnages` | Espèces et classes | Administrateur ou modérateur RP |
| `/admin/score-rp` | Bâtiments du score RP : taux, bâtiments ajoutés, modifiés, supprimés ou rétablis, productions (sources, espèces du pâturage, recettes des ateliers, spéciaux sans source), items bruts, finis et complexes | Administrateur |
| `/admin/monde` | Statistiques du monde : points à vérifier, chiffres clés, courbe d'évolution, lieux (recherche, filtre, tri), zones, joueurs (recherche, actifs, tri), dimensions | Administrateur |
| `*` | Page 404 | — |

Les routes au singulier sans identifiant (`/civilisation`, `/religion`, `/commerce`, `/alliance`, `/guerre`,
`/personnage`, `/bibliotheque/journal`, `/bibliotheque/livre`) redirigent vers la liste.

La barre de navigation (`components/layout/Navbar.jsx`) lit ses entrées dans `config/navbar.js` : Codex, Bibliothèque,
Civilisations, Religions, Commerces, Alliances, Guerres, Personnages. Ses boutons ouvrent des panneaux latéraux
(`PanneauLateral`, masqués par défaut, fermés par la croix, le voile ou Échap) : à gauche le menu (qui ajoute les pages
d'administration selon les rôles), le compte et le thème ; à droite les notifications et les joueurs connectés au serveur.

**Notifications** : une fois connecté, une cloche (`components/layout/Notifications.jsx`) affiche le nombre de
notifications non lues et ouvre leur panneau. Sur téléphone (sous `sm`), elle est masquée et le menu latéral
les ouvre (entrée « Notifications », avec le même compteur). `useNotifications.js` les relève (`GET /api/notifications/mine`) au
chargement, toutes les minutes tant que l'onglet est visible, au retour sur l'onglet et à l'ouverture du panneau.
Un clic marque la notification comme lue puis mène à sa page ; « Tout marquer comme lu » vide le compteur. Les
notifications sont écrites par l'API au moment des faits (voir « Notifications » dans les règles métier de Shard-API).

## Session et droits

### Connexion

1. `Login` appelle `POST /api/users/login` pour vérifier les identifiants et récupérer le profil.
2. Il demande ensuite un jeton à `POST /api/users/token` (`getUserToken`, durée choisie par l'utilisateur).
3. Le profil est enregistré dans `localStorage.user`, le jeton dans `localStorage.token`.

Connexion par un compte externe : le bouton appelle `/users/oauth/<fournisseur>/login`, le navigateur part chez le
fournisseur, puis `OAuthCallback` (`/auth/:provider/callback`) envoie `code` et `state` à l'API. En mode `login`,
la page enregistre `access_token` et `user` ; en mode `link`, elle confirme la liaison. Le compte externe doit avoir
été lié depuis le profil au préalable.

`services/session.js` :

- `getSessionUser()` renvoie l'utilisateur seulement si **l'utilisateur et le jeton** sont présents.
- `clearSession()` efface les deux (déconnexion, ou session expirée).
- `syncSessionUser()` appelle `GET /api/users/verify`, qui renvoie `{ valid, user }` : le profil stocké est réécrit
  avec celui de l'API, et la session est effacée si le jeton n'est plus valide. La barre de navigation l'appelle à
  son montage, donc à chaque chargement de page — sans appel supplémentaire, puisque la vérification du jeton
  existait déjà.

Conséquences : un rôle qu'un administrateur vient d'accorder ou de retirer est repris sans se reconnecter, un
`localStorage.user` retouché à la main est réécrit au chargement suivant, et un jeton expiré ne laisse plus le site
afficher une session ouverte.

### Affichage selon les droits

`services/authorisation.js` reproduit les règles de l'API pour afficher ou masquer les boutons :

- `checkMemberAuth(members, setAuth)` : vrai pour un Fondateur ou Admin de l'entité, ou un administrateur du site.
- `checkUserID(userID, setAuth)` : vrai pour l'utilisateur lui-même ou un administrateur.

Ces contrôles ne protègent rien : l'API vérifie chaque action et renvoie 401 ou 403 sinon. Ils lisent le profil de
`localStorage`, que `syncSessionUser()` réaligne sur l'API à chaque chargement de page.

## Appels à l'API

Tout passe par `src/services/api.js`. Les URL sont construites sur `${VITE_API_BASE_URL}/api`.

| Fonction | Usage |
| --- | --- |
| `apiRequest(method, path, body)` | Requête authentifiée (jeton `localStorage.token`). Renvoie le JSON, ou lève une `Error` au message lisible : session expirée (401), champs invalides (422), ou `detail` de l'API |
| `publicGet(path)` (interne) | Lecture publique ; l'erreur porte `status` |
| `dynamicLoadData(url, method, token)` | Chargement générique des modales |
| `getXxx()` | Lectures (civilisations, religions, commerces, villes, quartiers, livres, journaux, alliances, guerres, personnages, dimensions…) |
| `postToken`, `verifyToken` | Jetons |
| `startOAuth`, `completeOAuth`, `getLinkedPlatforms`, `unlinkPlatform`, `getPublicPlatforms` | Comptes externes |
| `transferFounder*`, `deleteMember*` | Membres |
| `createDimension`, `updateDimension`, `deleteDimension` | Dimensions |
| `getMondeResume`, `getMondeJoueurs`, `getMondeZones`, `getMondeHistoriqueLieu`, `resoudreMondePseudos`, `deleteMondeReleve` | Statistiques du monde |
| `getMesNotifications`, `marquerNotificationLue`, `marquerNotificationsLues` | Notifications (cloche de la barre) |

Les fonctions récentes (alliances, guerres, personnages, monde) utilisent `apiRequest` / `publicGet`. Les plus
anciennes font leur propre `fetch` ; pour un nouvel appel, préférer les deux premières.

Quelques pages gardent des listes en `localStorage` (`journaux`, `livres`, `civilisations`) pour un affichage
immédiat au retour sur la page ; l'API reste la source.

## Modales de formulaire

Les formulaires de création et d'édition sont décrits par des objets de configuration
(`config/modals/*.js`) et rendus par `DynamicModal` / `FormModal`.
`FormModal` (formulaires décrits par la page : alliances, guerres, fermes, foires…) accepte aussi les types
`checkboxes`, `file`, `onglets` (une rangée d'onglets, seuls les champs de l'onglet choisi s'affichent : portrait et
skin d'un personnage) et `localisation` ; ce dernier reprend `fields/LocalisationField` des villes (monde, X/Z et carte
de localisation qui suit le déplacement, sur grand écran) et écrit `dimension_id`, `x` et `z`.

```js
export const villeModal = {
  id:      { default, add: "Modal_Add_Ville", edit: "Modal_Edit_Ville_$id" },   // id du <dialog>
  title:   { default, add, edit },
  success: { default, add, edit },
  error:   { default, add, edit },
  champs: [
    { name, label, description, placeholder, type, defaultValue, option: [], required, display, param },
  ],
  api: {
    get:    { method: "GET",    url: "$apiURL/civilisations/villes/id/$id" },
    create: { method: "POST",   url: "$apiURL/civilisations/villes/create" },
    update: { method: "PUT",    url: "$apiURL/civilisations/villes/update/$id" },
    delete: { method: "DELETE", url: "$apiURL/civilisations/villes/delete?VilleID=$id" },
  },
  dataKey: "ville",               // clé de la réponse GET contenant l'objet édité
  is_activate: { delete: true },  // bouton Supprimer
};
```

- **Remplacements** dans les URL : `$apiURL`, `$id` (paramètre `:id` de la route), `$local-id` (identifiant passé
  à la modale par la page, par exemple une ville dans la liste d'une civilisation).
- **Champs** : `type` choisit le composant dans `components/modals/fields/DynamicField.jsx` : `custom`, `toggle`,
  `checkbox`, `radio`, `select`, `textarea`, `color`, `icon`, `date`, et les champs spécialisés `users`,
  `villes`, `localisation`, `civilisation_dirigeante`, `commerce_dirigeant`. Tout autre type (`text`, `number`,
  `url`…) donne un `<input>` de ce type. `display: false` masque le champ.
- **Paramètres** (`param: true`) : valeur remplie automatiquement en mode `add` — `name: "user_id"` reçoit
  l'utilisateur connecté, `description: "url"` + `label: "id"` le paramètre `:id` de la route,
  `description: "local"` + `label: "id"` l'identifiant local.
- **Modes** : `add` part des `defaultValue` ; `edit` charge l'objet avec `api.get` puis `dataKey`.
- `showModal(config, mode, local)` ouvre la modale correspondante.

Pour un nouveau formulaire : copier `config/modals/exemple.js`, adapter les champs et les URL, puis placer
`<DynamicModal config={...} mode="add" />` dans la page.

## Liens avec la carte

### Carte intégrée

`MapEmbed` affiche une iframe `<dimension>-embedfull-<calque>` de ShardUI-2-Maps centrée sur une ville, un quartier,
les magasins d'un commerce ou les zones d'une guerre. `MapEmbedLocalisation` (champ `localisation` des modales)
affiche la vue `<dimension>-locate-<calque>`, qui renvoie la position au site par `postMessage`
(`{ source: "minedmap", type: "move", x, z, zoom }`) pour remplir les coordonnées.

Ces deux composants lisent l'adresse de la carte dans `config/maps.js` (`MAPS_BASE_URL`), comme les liens du site
(accueil, barre de navigation, pages d'administration) et l'éditeur : une seule constante, alimentée par
`VITE_MAPS_BASE_URL` avec la carte en ligne pour repli. En développement, `.env.development` la fixe à
`http://localhost:3005`, donc les cartes intégrées montrent la carte locale.

### Éditeur

`openMapEditor({ dimension, type, id, x, z, zoom })` (`services/mapEditor.js`) ouvre dans un nouvel onglet :

```
<VITE_MAPS_BASE_URL>/<dimension.link>-editor-civilisations?<type>=<id>#x=<x>&z=<z>&zoom=<zoom>
```

| `type` | Édition |
| --- | --- |
| `civilisation` | Marqueurs de la civilisation |
| `ville` | Frontières de la ville |
| `quartier` | Frontières du quartier |
| `guerre` | Zones de conflit (guerre en cours) |
| `destructible` | Bâtiments et zones destructibles de la ville (`id` de la ville), listés sur sa fiche (`DestructiblesSection`) |
| `commerciale` | Marchés et quartiers marchands de la ville (`id` de la ville), avec les magasins situés à l'intérieur (`ZonesCommercialesSection`, page des commerces) |

Le site et la carte n'ont pas la même origine, donc pas le même `localStorage`. L'éditeur demande le jeton par
`postMessage` ; `installMapEditorAuth()` (appelée dans `main.jsx`) répond :

- uniquement aux fenêtres ouvertes depuis cet onglet (`event.source.opener === window`) ;
- uniquement si leur origine est celle de `VITE_MAPS_BASE_URL` (sinon message `editor-auth-refused` avec la raison) ;
- avec le jeton **courant** : une reconnexion sur le site est reprise par l'éditeur.

```
Éditeur (Maps)                                   Site (ShardUI-2)
  { source: "minedmap", type: "editor-auth-request" } ──►
  ◄── { source: "shardui", type: "editor-auth", token }
```

Le jeton n'est valable que pour l'API qui l'a émis : `SHARD_API_BASE_URL` de la carte doit viser la même Shard-API
que `VITE_API_BASE_URL`.

## Icônes FontAwesome

Pour réduire le code chargé au démarrage (≈ 1 Mo au lieu de ≈ 2,5 Mo), seules les icônes citées dans le code sont
enregistrées au lancement :

1. `npm run icons` (lancé avant `dev`, `start` et `build`) parcourt `src/` à la recherche de
   `fa-solid|fa-regular|fa-brands|fas|far|fab fa-<nom>` et écrit `src/config/fontawesome.icons.js`.
2. `main.jsx` les ajoute à la bibliothèque.
3. Les icônes choisies par les joueurs (religions, couvertures) et le sélecteur (`IconPicker`) chargent les packs
   complets à la demande (`fontawesomeFull.js`, `DynamicIcon`).

Une icône construite dynamiquement (`` `fa-solid fa-${nom}` ``) est invisible pour la recherche : l'ajouter à
`EXTRA_ICONS` dans `scripts/generate-fontawesome-icons.mjs`. Une icône citée mais absente des packs est signalée.

## Tests d'utilisabilité

```bash
npm run test:ux
```

Playwright (`playwright.config.js`) démarre quatre serveurs sur des ports dédiés, sans toucher à la vraie base :

| Serveur | Port | Rôle |
| --- | --- | --- |
| `tests/ux/fake-discord.mjs` | 8013 | Faux Discord, Microsoft/Xbox/Minecraft et playerdb.co |
| `tests/ux/start-test-api.mjs` | 8011 | Shard-API sur une copie de `ShardDB.db` dans `tests/ux/.env-api/` |
| `tests/ux/fake-maps.mjs` | 8014 | Fausse carte pour la connexion de l'éditeur |
| Vite | 5183 | Le site, relié à l'API de test |

`start-test-api.mjs` cherche Shard-API dans `../Shard-API` (ou `SHARD_API_DIR`) et utilise son `.venv` : installer
Shard-API d'abord. Les tests tournent l'un après l'autre (un seul worker), en français, sur Chrome.

| Fichier | Parcours |
| --- | --- |
| `visiteur.spec.js` | Navigation sans compte |
| `nouvel-utilisateur.spec.js` | Inscription, connexion, premières actions |
| `profil-public.spec.js` | Profil public |
| `ville.spec.js`, `quartier.spec.js` | Villes, quartiers, religions |
| `alliances.spec.js`, `guerres.spec.js` | Alliances, cycle de vie des guerres, chronologie, annonces |
| `personnages.spec.js` | Personnages et attribution de messages |
| `discord.spec.js`, `microsoft.spec.js` | Liaison et connexion par compte externe |
| `editeur-carte.spec.js` | Ouverture de l'éditeur et transmission du jeton |
| `monde.spec.js` | Envoi d'un relevé et page `/admin/monde` |
| `mon-royaume.spec.js` | Mon royaume : accueil du joueur connecté, adresse directe, demandes d'adhésion, choix de la civilisation, vue d'un membre, téléphone |
| `admin-score-rp.spec.js` | Page `/admin/score-rp` : accès, ajout, modification et suppression d'un bâtiment, retrait et rétablissement, taux, items bruts, finis et complexes, productions |
| `mobile.spec.js` | Affichage mobile |
| `suivis.spec.js` | Suivre une fiche, canaux, appareil abonné, notification poussée, courbes « Évolution » |
| `echanges.spec.js` | Petites annonces jusqu'à la cession, contrat complet, registre des ventes, conseils d'une ville, téléphone |
| `notifications.spec.js` | Cloche : notification ouverte depuis le panneau, lecture tracée, tout marquer comme lu, accès par le menu sur téléphone |

Résultats et traces d'échec : `tests/ux/.results/`. Ajouter un test à chaque nouvelle fonctionnalité.

## Déploiement

```bash
npm run build          # ou, depuis la racine de Shard-2 : npm run ui:build
```

`dist/` contient un site statique à servir par nginx (ou équivalent) avec un repli vers `index.html` pour les routes
du routeur :

```nginx
location / {
    try_files $uri $uri/ /index.html;
}
```

Chaque page est un fichier à part, téléchargé à la première visite : la déclarer avec `lazy()` dans `src/App.jsx`,
jamais par un `import` direct. Le code commun est découpé en `react-vendor`, `vendor-fontawesome` (moteur seul) et
`vendor-misc` (react-modal) ; les packs d'icônes complets restent dans leurs propres fichiers, chargés à la demande.

- **Mise à jour pendant une visite** : un onglet ouvert peut demander un fichier de page que le nouveau build a
  remplacé. `services/version.js` recharge alors la page une fois ; si cela ne suffit pas, ou hors ligne,
  `components/layout/FiletErreur.jsx` affiche un message au lieu d'un écran vide.
- **Polices** : `src/fonts/` (paquets @fontsource), plus aucun appel à Google Fonts.
- **Image de l'accueil** : `ImageHero` attend un chemin sans extension, décliné en `-960` et `-1920`, `.avif` et
  `.webp`, dans `public/images/minecraft/`. L'original est dans `ressources/`, hors du build.
- **Référencement** : description et aperçu des liens partagés dans `index.html`, `public/robots.txt` et
  `public/sitemap.xml` (nouvelle page publique : l'y ajouter). Le domaine `tetrago.fr` y est écrit en clair.

En production, `VITE_API_BASE_URL` doit pointer vers la Shard-API publique (le proxy de Vite n'existe pas), ou le
serveur web doit relayer `/api` vers elle. Les variables sont figées au moment du build : reconstruire après un
changement de `.env`.

Chaque `redirect_uri` OAuth de Shard-API pointe vers `https://<site>/auth/<fournisseur>/callback`.

## Points d'attention

Les cinq constats relevés lors de la rédaction de ce document ont été traités :

| Constat | Traitement |
| --- | --- |
| Profil en `localStorage` modifiable par l'utilisateur (`is_admin`, `is_moderateur`) | `syncSessionUser()` réécrit le profil stocké avec celui de `GET /api/users/verify` à chaque chargement de page, et efface une session dont le jeton n'est plus valide — voir [Connexion](#connexion). Ce n'est pas ce qui protège le site : l'API vérifie chaque action |
| Formats de réponse hétérogènes, anciennes fonctions testant `error === 200` | Plus aucune occurrence dans le code : `apiRequest` couvre les appels et il ne reste qu'un test de statut, `data.code === 200` dans `Login` (la route `/users/login` renvoie bien `{ code, user }`). L'hétérogénéité subsiste **côté API** |
| Adresse de la carte codée en dur dans six fichiers | Une seule constante `MAPS_BASE_URL` (`config/maps.js`), alimentée par `VITE_MAPS_BASE_URL` — voir [Liens avec la carte](#liens-avec-la-carte) |
| Dépendance `react-scripts` `^0.0.0` inutilisée | Retirée de `package.json` et du verrou |
| `README.md` partiel | Liste des routes complétée et structure du projet à jour ; ce document reste la référence |

Restent ouverts, sans urgence :

- **Formats de réponse de l'API** : selon les routes, le statut est dans `code`, dans `error` ou seulement dans le
  code HTTP. Le site s'y adapte ; c'est l'API qu'il faudrait normaliser (constat ouvert dans
  `Shard-API/DOCUMENTATION.md`).
- **Le profil n'est réaligné qu'au chargement de la page** : pendant une navigation interne (React Router, sans
  rechargement), l'affichage reste celui du profil déjà en mémoire.
- **`checkMemberAuth` et `checkUserID`** dupliquent des règles de l'API. Toute règle qui change doit l'être des deux
  côtés, et c'est l'API qui fait foi.
