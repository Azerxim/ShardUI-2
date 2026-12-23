const baseURL = import.meta.env.VITE_API_BASE_URL;
const apiURL = `${baseURL}/api`;

export function getApiURL() {
  // console.log("API URL:", apiURL); // Log the API URL for debugging
  return apiURL;
}

//_____________________________________TOKEN_____________________________________

export async function postToken(params, expiryHours = 24) {
  // Base = origine de la page : fonctionne avec une URL d'API absolue ou relative (/api via le proxy de dev)
  const url = new URL(`${apiURL}/users/token`, window.location.origin);
  url.searchParams.append("expiry_hours", expiryHours);

  const response = await fetch(url.toString(), {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });

  if (!response.ok) {
    throw new Error("Erreur d'authentification");
  }
  return response.json();
}

export async function verifyToken(token) {
  const response = await fetch(`${apiURL}/users/verify`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  return response;
}

//_____________________________________USERS_____________________________________

// Jeton joint quand il existe : l'API ne renvoie l'e-mail d'un profil qu'à son propriétaire
// ou à un administrateur, et les routes réservées aux administrateurs l'exigent.
function userHeaders() {
  const token = localStorage.getItem("token");
  return token
    ? { "Content-Type": "application/json", Authorization: `Bearer ${token}` }
    : { "Content-Type": "application/json" };
}

export async function getUserById(userId) {
  const response = await fetch(`${apiURL}/users/id/${userId}`, {
    method: "GET",
    headers: userHeaders(),
  });

  if (!response.ok) {
    throw new Error(`Erreur ${response.status}: ${response.statusText}`);
  }
  return response.json();
}

export async function getUserByUsername(username) {
  const response = await fetch(`${apiURL}/users/name/${username}`, {
    method: "GET",
    headers: userHeaders(),
  });

  if (!response.ok) {
    throw new Error(`Erreur ${response.status}: ${response.statusText}`);
  }
  return response.json();
}

// Réservée aux administrateurs (401 sans jeton, 403 sans le rôle)
export async function getUsers() {
  const response = await fetch(`${apiURL}/users/list`, {
    method: "GET",
    headers: userHeaders(),
  });

  if (!response.ok) {
    throw new Error(`Erreur ${response.status}: ${response.statusText}`);
  }
  return response.json();
}

// __________________________________DYNAMIC____________________________________

export async function dynamicLoadData(url, method, token = null) {
  // console.log("dynamicLoadData called with url:", url, "method:", method, "token:", token);
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const response = await fetch(url.replace("$apiURL", apiURL), {
    method: method,
    headers,
  });

  if (!response.ok) {
    throw new Error(`Erreur ${response.status}: ${response.statusText}`);
  }

  const responseData = await response.json();
  // console.log("dynamicLoadData response:", responseData);
  return responseData;
}

//_____________________________________DATA_____________________________________

export async function getData(url) {
  const res = await fetch(url, { cache: "no-store" });
  const data = await res.json();
  return data;
}

// _____________________________________API_____________________________________

// _________________________________Bibliotheque________________________________

export async function getLivres() {
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${localStorage.getItem("token")}`,
  };

  const response = await fetch(`${apiURL}/bibliotheque/livres/list`, {
    method: "GET",
    headers,
  });

  if (!response.ok) {
    throw new Error(`Erreur ${response.status}: ${response.statusText}`);
  }

  return response.json();
}

export async function getJournaux() {
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${localStorage.getItem("token")}`,
  };

  const response = await fetch(`${apiURL}/bibliotheque/journaux/list`, {
    method: "GET",
    headers,
  });

  if (!response.ok) {
    throw new Error(`Erreur ${response.status}: ${response.statusText}`);
  }

  return response.json();
}

export async function getLivresBycivilisationId(civilisationId) {
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${localStorage.getItem("token")}`,
  };

  const response = await fetch(`${apiURL}/bibliotheque/livres/civilisation/${civilisationId}/list`, {
    method: "GET",
    headers,
  });

  if (!response.ok) {
    throw new Error(`Erreur ${response.status}: ${response.statusText}`);
  }

  return response.json();
}

export async function getLivreById(livreId) {
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${localStorage.getItem("token")}`,
  };

  const response = await fetch(`${apiURL}/bibliotheque/livres/read/${livreId}`, {
    method: "GET",
    headers,
  });

  if (!response.ok) {
    throw new Error(`Erreur ${response.status}: ${response.statusText}`);
  }

  return response.json();
}

export async function getLivreContentById(livreId) {
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${localStorage.getItem("token")}`,
  };

  const response = await fetch(`${apiURL}/bibliotheque/livres/contents/read/${livreId}`, {
    method: "GET",
    headers,
  });

  if (!response.ok) {
    throw new Error(`Erreur ${response.status}: ${response.statusText}`);
  }

  return response.json();
}

export async function getJournalById(journalId) {
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${localStorage.getItem("token")}`,
  };

  const response = await fetch(`${apiURL}/bibliotheque/journaux/read/${journalId}`, {
    method: "GET",
    headers,
  });

  if (!response.ok) {
    throw new Error(`Erreur ${response.status}: ${response.statusText}`);
  }

  return response.json();
}

// Messages d'un journal par pages, du plus récent au plus ancien (gardés quelques minutes par l'API) : skip = messages
// déjà reçus (« Charger plus »), rafraichir = relire le salon Discord. Réponse : { content: { messages, plus_anciens,
// complet, lu_le (secondes depuis la lecture sur Discord), … } }
export const JOURNAL_MESSAGES_PAR_PAGE = 100;
export async function getJournalContentById(journalId, { skip = 0, limit = JOURNAL_MESSAGES_PAR_PAGE, rafraichir = false } = {}) {
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${localStorage.getItem("token")}`,
  };
  const params = new URLSearchParams({ skip: String(skip), limit: String(limit) });
  if (rafraichir) params.set("rafraichir", "true");

  const response = await fetch(`${apiURL}/bibliotheque/journaux/contents/${journalId}?${params}`, {
    method: "GET",
    headers,
  });

  if (!response.ok) {
    throw new Error(`Erreur ${response.status}: ${response.statusText}`);
  }

  return response.json();
}


// Salons du serveur lus par la bibliothèque (taverne, rumeurs, forum de la diplomatie), en lecture seule
// [{ cle, label, description, forum, disponible }]
export const getSalons = () => publicGet("/bibliotheque/salons/list");

// Le fil du monde : messages de tous les journaux lisibles (Shard-API services/fil_du_monde.py) ; filtres facultatifs
export const getFilDuMonde = ({ profondeur = 25, categorie = "", civilisation = "", personnage = "" } = {}) => {
  const params = new URLSearchParams({ profondeur: String(profondeur) });
  if (categorie) params.set("categorie", categorie);
  if (civilisation) params.set("civilisation", civilisation);
  if (personnage) params.set("personnage", personnage);
  return publicGet(`/bibliotheque/fil?${params}`);
};

const parametresLecture = ({ skip = 0, limit = JOURNAL_MESSAGES_PAR_PAGE, rafraichir = false } = {}) => {
  const params = new URLSearchParams({ skip: String(skip), limit: String(limit) });
  if (rafraichir) params.set("rafraichir", "true");
  return params;
};

// Messages d'un salon textuel, comme ceux d'un journal : { content: { salon, messages, plus_anciens, complet, lu_le, … } }
export const getSalonContent = (cle, options) => publicGet(`/bibliotheque/salons/${cle}/contents?${parametresLecture(options)}`);

// Fils d'un forum : { content: { salon, fils: [{ id, name, created_at, last_message_id, message_count, archived, locked, tags }], lu_le } }
export const getSalonFils = (cle, { rafraichir = false } = {}) => publicGet(`/bibliotheque/salons/${cle}/fils${rafraichir ? "?rafraichir=true" : ""}`);

// Messages d'un fil du forum : { content: { salon, fil, messages, … } } ; 404 si le fil n'est pas dans ce forum
export const getFilContent = (cle, filId, options) => publicGet(`/bibliotheque/salons/${cle}/fils/${filId}/contents?${parametresLecture(options)}`);


// ________________________________Civilisations________________________________

export async function getCivilisationById(civilisationId) {
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${localStorage.getItem("token")}`,
  };

  // console.log("Fetching civilisation with ID:", civilisationId);

  const response = await fetch(`${apiURL}/civilisations/read/${civilisationId}`, {
    method: "GET",
    headers,
  });

  if (!response.ok) {
    throw new Error(`Erreur ${response.status}: ${response.statusText}`);
  }

  return response.json();
}

export async function getCivilisations() {
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${localStorage.getItem("token")}`,
  };

  // console.log("Fetching all civilisations");

  const response = await fetch(`${apiURL}/civilisations/list?limit=1000`, {
    method: "GET",
    headers,
  });

  if (!response.ok) {
    throw new Error(`Erreur ${response.status}: ${response.statusText}`);
  }

  const response_json = response.json()

  console.log("Civilisations fetched successfully: ", response_json);

  return response_json;
}

// Civilisations dont la civilisation dirigeante est civilisationId
export async function getCivilisationDirigees(civilisationId) {
  const response = await fetch(`${apiURL}/civilisations/get/${civilisationId}/dirigees`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${localStorage.getItem("token")}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Erreur ${response.status}: ${response.statusText}`);
  }
  return response.json();
}

export function deleteMemberCivilisation(civilisationId, memberId) {
  return deleteMember("civilisations", civilisationId, memberId);
}

export function deleteMemberReligion(religionId, memberId) {
  return deleteMember("religions", religionId, memberId);
}

export function deleteMemberCommerce(commerceId, memberId) {
  return deleteMember("commerces", commerceId, memberId);
}

// entity : "civilisations", "religions" ou "commerces"
async function deleteMember(entity, entityId, memberId) {
  const response = await fetch(`${apiURL}/${entity}/members/${entityId}/remove?member_id=${memberId}`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${localStorage.getItem("token")}`,
    },
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof data.detail === "string" ? data.detail : `Erreur ${response.status}: ${response.statusText}`);
  }
  return data;
}

// Transfère le rôle de fondateur à un autre utilisateur (fondateur actuel ou administrateur).
// formerRole : nouveau rôle de l'ancien fondateur ("Admin" ou "Membre").
export function transferFounderCivilisation(civilisationId, userId, formerRole = "Admin") {
  return transferFounder(`${apiURL}/civilisations/members/${civilisationId}/transfer`, userId, formerRole);
}

export function transferFounderReligion(religionId, userId, formerRole = "Admin") {
  return transferFounder(`${apiURL}/religions/members/${religionId}/transfer`, userId, formerRole);
}

export function transferFounderCommerce(commerceId, userId, formerRole = "Admin") {
  return transferFounder(`${apiURL}/commerces/members/${commerceId}/transfer`, userId, formerRole);
}

async function transferFounder(url, userId, formerRole) {
  const response = await fetch(url, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${localStorage.getItem("token")}`,
    },
    body: JSON.stringify({ user_id: parseInt(userId), former_role: formerRole }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof data.detail === "string" ? data.detail : `Erreur ${response.status}: ${response.statusText}`);
  }
  return data;
}

// __________________________________Dimensions_________________________________

export async function getDimensions() {
  const response = await fetch(`${apiURL}/cartographie/dimensions/read`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(`Erreur ${response.status}: ${response.statusText}`);
  }
  return response.json();
}

// Création / modification / suppression : réservées aux administrateurs côté API.
async function writeDimension(url, method, body = null) {
  const response = await fetch(url, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${localStorage.getItem("token")}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data.detail;
    throw new Error(detail?.text || (typeof detail === "string" ? detail : `Erreur ${response.status}: ${response.statusText}`));
  }
  return data;
}

export function createDimension(dimension) {
  return writeDimension(`${apiURL}/cartographie/dimensions/create`, "POST", dimension);
}

export function updateDimension(dimension) {
  return writeDimension(`${apiURL}/cartographie/dimensions/update`, "PUT", dimension);
}

export function deleteDimension(dimensionId) {
  return writeDimension(`${apiURL}/cartographie/dimensions/delete?DimensionID=${dimensionId}`, "DELETE");
}

// __________________________________Commerces__________________________________

export async function getCommerces() {
  const response = await fetch(`${apiURL}/commerces/list?limit=1000`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${localStorage.getItem("token")}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Erreur ${response.status}: ${response.statusText}`);
  }
  return response.json();
}

// { commerce, fondateur, members, magasins, dirigeant, diriges }
export async function getCommerceById(commerceId) {
  const response = await fetch(`${apiURL}/commerces/read/${commerceId}`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${localStorage.getItem("token")}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Erreur ${response.status}: ${response.statusText}`);
  }
  return response.json();
}

// { quartier, ville, religions } ; lève une erreur si le quartier n'existe pas
export async function getQuartierById(quartierId) {
  const response = await fetch(`${apiURL}/civilisations/quartiers/read/${quartierId}`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(`Erreur ${response.status}: ${response.statusText}`);
  }
  return response.json();
}

export async function getQuartiersByVille(villeId) {
  const response = await fetch(`${apiURL}/civilisations/quartiers/ville/${villeId}`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(`Erreur ${response.status}: ${response.statusText}`);
  }
  return response.json();
}

// Une ville seule ({ error, ville }) : sert à retrouver sa civilisation (lien court /ville/:id)
export async function getVilleById(ville_id) {
  const response = await fetch(`${apiURL}/civilisations/villes/id/${ville_id}`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(`Erreur ${response.status}: ${response.statusText}`);
  }
  return response.json();
}

export async function getVilles() {
  const response = await fetch(`${apiURL}/civilisations/villes/list?limit=1000`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(`Erreur ${response.status}: ${response.statusText}`);
  }
  return response.json();
}

// __________________________________Religions__________________________________

export async function getReligions() {
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${localStorage.getItem("token")}`,
  };

  // console.log("Fetching all religions");

  const response = await fetch(`${apiURL}/religions/list?limit=1000`, {
    method: "GET",
    headers,
  });

  if (!response.ok) {
    throw new Error(`Erreur ${response.status}: ${response.statusText}`);
  }

  const response_json = response.json()

  // console.log("Religions fetched successfully: ", response_json);

  return response_json;
}

export async function getReligionById(religionId) {
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${localStorage.getItem("token")}`,
  };

  // console.log("Fetching religion with ID:", religionId);

  const response = await fetch(`${apiURL}/religions/read/${religionId}`, {
    method: "GET",
    headers,
  });

  if (!response.ok) {
    throw new Error(`Erreur ${response.status}: ${response.statusText}`);
  }

  return response.json();
}

export async function getVilleReligionById(ville_id, religion_id) {
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${localStorage.getItem("token")}`,
  };

  const response = await fetch(`${apiURL}/religions/ville/${ville_id}/read/${religion_id}`, {
    method: "GET",
    headers,
  });

  if (!response.ok) {
    throw new Error(`Erreur ${response.status}: ${response.statusText}`);
  }

  return response.json();
}

// ______________________________Alliances et guerres_____________________________

// Requête authentifiée : renvoie le JSON, ou lève une Error avec le message de l'API
export async function apiRequest(method, path, body = undefined) {
  const response = await fetch(`${apiURL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${localStorage.getItem("token")}`,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data?.detail;
    let message = typeof detail === "string" ? detail : detail?.text || `Erreur ${response.status}`;
    if (response.status === 401) message = "Vous devez être connecté pour effectuer cette action. Votre session a peut-être expiré : reconnectez-vous.";
    else if (Array.isArray(detail)) message = `Vérifiez les champs : ${[...new Set(detail.map((error) => error.loc?.[error.loc.length - 1]))].join(", ")}.`;
    // status : pour distinguer un refus (403) d'une panne, sans dépendre du texte du message
    throw Object.assign(new Error(message), { status: response.status });
  }
  return data;
}

// Lecture publique ; le jeton, s'il y en a un, est joint : certaines réponses dépendent du demandeur (écrits réservés à
// des membres, livres à paraître, écrits privés visibles de leurs auteurs)
async function publicGet(path) {
  const response = await fetch(`${apiURL}${path}`, { headers: userHeaders() });
  if (!response.ok) {
    const error = new Error(`Erreur ${response.status}: ${response.statusText}`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

// [{ alliance, membres: [{ civilisation, role, joined_at }], chef_de_file }]
export const getAlliances = () => publicGet("/alliances/list");

// { alliance, membres, chef_de_file, invitations, guerres }
export const getAllianceById = (allianceId) => publicGet(`/alliances/read/${allianceId}`);

export const getAlliancesOfCivilisation = (civilisationId) => publicGet(`/alliances/civilisation/${civilisationId}`);

export const getMesInvitationsAlliances = () => apiRequest("GET", "/alliances/invitations/mine");

// Demandes d'adhésion à une civilisation (Shard-API crud_adhesions) : le joueur demande, les dirigeants répondent
// [{ id, civilisation_id, civilisation, user_id, username, message, status, created_at }]
export const getMesDemandesAdhesion = () => apiRequest("GET", "/civilisations/demandes/mine");
export const getDemandesAdhesion = (civilisationId) => apiRequest("GET", `/civilisations/demandes/${civilisationId}/list`);
export const demanderAdhesion = (civilisationId, message) => apiRequest("POST", `/civilisations/demandes/${civilisationId}`, { message: message || null });
export const repondreDemandeAdhesion = (demandeId, accepter) => apiRequest("PUT", `/civilisations/demandes/${demandeId}/repondre`, { accepter });
export const retirerDemandeAdhesion = (demandeId) => apiRequest("DELETE", `/civilisations/demandes/${demandeId}`);

// [{ guerre, camps: { attaquant, defenseur }, declarant, moderateur }] — guerres validées uniquement
export const getGuerres = () => publicGet("/guerres/list");

// Guerre publique ; sinon, pour un utilisateur connecté, déclaration non validée qui le concerne
export async function getGuerreById(guerreId) {
  try {
    return await publicGet(`/guerres/read/${guerreId}`);
  } catch (error) {
    if (error.status === 404 && localStorage.getItem("token")) {
      return apiRequest("GET", `/guerres/prive/${guerreId}`);
    }
    throw error;
  }
}

// entityType : "civilisation" ou "religion"
export const getGuerresOfEntity = (entityType, entityId) => publicGet(`/guerres/entite/${entityType}/${entityId}`);

// { a_valider, mes_guerres, appels }
export const getMesGuerres = () => apiRequest("GET", "/guerres/mine");

// Zones de conflit d'une guerre : cartographies de type "guerre" [{ id, title, dimension_id, shape_type, coordinates, color }]
export const getZonesOfGuerre = (guerreId) => publicGet(`/cartographie/entity/guerre/${guerreId}`);

// Bâtiments (Marker) et zones (Polygon) qu'une guerre RP autorise à détruire dans une ville
// [{ id, title, description, dimension_id, shape_type, coordinates, color }]
export const getDestructiblesOfVille = (villeId) => publicGet(`/cartographie/entity/destructible/${villeId}`);

// Marchés et quartiers marchands d'une ville (polygones nommés) ; leurs boutiques sont les magasins situés à l'intérieur
export const getZonesCommercialesOfVille = (villeId) => publicGet(`/cartographie/entity/commerciale/${villeId}`);

// Frontières d'une civilisation : cartographies de type "civilisation" ; leur couleur colore aussi l'en-tête de sa fiche
// Équipe de modération, publique : modérateurs RP puis administrateurs (page Aides, onglet Modérateurs RP)
export const getModerateurs = () => publicGet("/users/moderateurs");

export const getZonesOfCivilisation = (civilisationId) => publicGet(`/cartographie/entity/civilisation/${civilisationId}`);

// Toutes les formes de cartographie, filtrées par type côté site (ex. zones commerciales de la page des commerces)
export const getCartographies = () => publicGet("/cartographie/list?limit=10000");

// _______________________________Comptes externes_______________________________

// [{ provider, label, enabled }]
export const getOAuthProviders = () => publicGet("/users/oauth/providers");

// mode "login" (se connecter avec un compte déjà lié) ou "link" (lier depuis le profil) : adresse du fournisseur
export async function startOAuth(provider, mode) {
  const data = await apiRequest("GET", `/users/oauth/${provider}/${mode === "link" ? "link" : "login"}`);
  return data.url;
}

// Retour du fournisseur : GET /users/oauth/{provider}/callback?code=…&state=…
export const completeOAuth = (provider, code, state) => apiRequest("GET", `/users/oauth/${provider}/callback?${new URLSearchParams({ code, state })}`);

// [{ platform, uid, username, avatar_url, linked_at }]
export const getLinkedPlatforms = () => apiRequest("GET", "/users/platforms");

export const unlinkPlatform = (provider) => apiRequest("DELETE", `/users/platforms/${provider}`);

// Journaux et livres écrits par un utilisateur (listes simples)
export const getJournauxOfUser = (userId) => publicGet(`/bibliotheque/journaux/user/${userId}/list`);
export const getLivresOfUser = (userId) => publicGet(`/bibliotheque/livres/user/${userId}/list`);

// Comptes visibles sur le profil public d'un joueur (Minecraft) : [{ platform, uid, username, avatar_url }]
export const getPublicPlatforms = (userId) => publicGet(`/users/id/${userId}/platforms`);

// _________________________________Personnages_________________________________

// [{ personnage, joueur, civilisation, ville, quartier, messages_count }]
export const getPersonnages = () => publicGet("/personnages/list");

// Fiche + messages : [{ id, message_id, excerpt, message_timestamp, journal }]
export const getPersonnageById = (personnageId) => publicGet(`/personnages/read/${personnageId}`);

export const getPersonnagesOfUser = (userId) => publicGet(`/personnages/user/${userId}`);

// residence : "civilisation", "ville" ou "quartier"
export const getPersonnagesOfResidence = (residence, id) => publicGet(`/personnages/residence/${residence}/${id}`);

// Habitants célèbres d'un lieu (postes de gouvernement, chefs de maison, grades) : [{ ...fiche, distinctions: [{ type, title, lien }] }]
export const getPersonnalites = (residence, id) => publicGet(`/personnages/celebres/${residence}/${id}`);

// Messages d'un journal attribués à des personnages : [{ id, message_id, author_uid, user_id, personnage }]
export const getPersonnagesOfJournal = (journalId) => publicGet(`/personnages/journal/${journalId}`);

// Messages d'un salon du serveur (ou d'un fil de son forum) signés par un personnage, même format
export const getPersonnagesOfSalon = (cle, filId = null) => publicGet(`/personnages/salon/${cle}${filId ? `?fil_id=${encodeURIComponent(filId)}` : ""}`);

export const getQuartiers = () => publicGet("/civilisations/quartiers/list?limit=10000");

// Portrait envoyé (PNG, JPEG ou WebP, 5 Mo au plus) : remplace le lien de portrait
export const envoyerPortraitPersonnage = (personnageId, fichier) => envoyerFichier(`/personnages/portrait/${personnageId}`, "image", fichier);

export const retirerPortraitPersonnage = (personnageId) => apiRequest("DELETE", `/personnages/portrait/${personnageId}`);

// Skin envoyé (PNG 64 × 64 ou 64 × 32, 1 Mo au plus) : devient la source du skin
export const envoyerSkinPersonnage = (personnageId, fichier) => envoyerFichier(`/personnages/skin/${personnageId}`, "skin", fichier);

// Adresse d'un portrait ou d'un skin envoyé (nom aléatoire renvoyé par l'API)
export const fichierPersonnageUrl = (nom) => `${apiURL}/personnages/fichier/${nom}`;

// { especes: [{ id, title, description }], classes: [...] } ; gestion : apiRequest sur /personnages/referentiel/{especes|classes}
export const getPersonnageReferentiel = () => publicGet("/personnages/referentiel");


//_______________________________MONDE (ADMIN)__________________________________

// Statistiques relevées dans la sauvegarde par le générateur de cartes (réservées aux administrateurs)
// { releve, precedent, evolution, dimensions, lieux, zones, joueurs, releves }
export const getMondeResume = (releveId) => apiRequest("GET", `/monde/resume${releveId ? `?releve_id=${releveId}` : ""}`);

export const getMondeJoueurs = (releveId, actifs = false) =>
  apiRequest("GET", `/monde/joueurs?actifs=${actifs}${releveId ? `&releve_id=${releveId}` : ""}`);

export const getMondeZones = (releveId, limit = 50) =>
  apiRequest("GET", `/monde/zones?limit=${limit}${releveId ? `&releve_id=${releveId}` : ""}`);

// Évolution d'un lieu d'un relevé à l'autre : type "civilisation", "ville" ou "quartier"
export const getMondeHistoriqueLieu = (type, id) => apiRequest("GET", `/monde/lieux/${type}/${id}`);

// Cherche sur playerdb.co le pseudo des joueurs que le relevé n'a pas nommés
export const resoudreMondePseudos = (releveId) =>
  apiRequest("POST", `/monde/pseudos${releveId ? `?releve_id=${releveId}` : ""}`);

export const deleteMondeReleve = (releveId) => apiRequest("DELETE", `/monde/releves/${releveId}`);


//_______________________________SCORE RP________________________________________

// Règles du score RP (Shard-API score_rp/catalogue.py), lues une fois par page affichée
// (components/layout/NavigationInterne.jsx les oublie à chaque changement de page) :
// { categories, batiments, logements, items_bruts, items_finis, especes, connexions, constantes }
let catalogueScoreRp = null;
export const oublierCatalogueScore = () => { catalogueScoreRp = null; };
export const getScoreCatalogue = () => {
  catalogueScoreRp ??= publicGet("/score-rp/catalogue").catch((error) => {
    catalogueScoreRp = null;
    throw error;
  });
  return catalogueScoreRp;
};

// Administration du catalogue (administrateurs) : bâtiments ajoutés, modifiés, retirés, et taux.
// Chaque modification renvoie { batiments, retires, reglages, categories, categories_creables, items_bruts,
// items_finis, unites, taux_max } et oublie le catalogue lu par la page.
const avecCatalogueNeuf = (promesse) => promesse.then((data) => { catalogueScoreRp = null; return data; });
export const getScoreCatalogueAdmin = () => apiRequest("GET", "/score-rp/admin/catalogue");
export const creerTypeBatiment = (corps) => avecCatalogueNeuf(apiRequest("POST", "/score-rp/admin/batiments", corps));
export const modifierTypeBatiment = (type, corps) => avecCatalogueNeuf(apiRequest("PUT", `/score-rp/admin/batiments/${type}`, corps));
export const supprimerTypeBatiment = (type) => avecCatalogueNeuf(apiRequest("DELETE", `/score-rp/admin/batiments/${type}`));
export const retablirTypeBatiment = (type) => avecCatalogueNeuf(apiRequest("POST", `/score-rp/admin/batiments/${type}/retablir`));
// Items : { genre: brut | fini | complexe, item, label } et, sauf pour un brut, { donne_a: [type…], unite, sans_source }
export const creerItemScore = (corps) => avecCatalogueNeuf(apiRequest("POST", "/score-rp/admin/items", corps));
export const modifierItemScore = (item, corps) => avecCatalogueNeuf(apiRequest("PUT", `/score-rp/admin/items/${item}`, corps));
export const supprimerItemScore = (item) => avecCatalogueNeuf(apiRequest("DELETE", `/score-rp/admin/items/${item}`));
export const retablirItemScore = (item) => avecCatalogueNeuf(apiRequest("POST", `/score-rp/admin/items/${item}/retablir`));
// Désactivé : plus proposé aux joueurs ; ce qui est déjà déclaré dans les villes reste
export const activerTypeBatiment = (type, actif) => avecCatalogueNeuf(apiRequest("PUT", `/score-rp/admin/batiments/${type}/actif`, { actif }));
export const activerItemScore = (item, actif) => avecCatalogueNeuf(apiRequest("PUT", `/score-rp/admin/items/${item}/actif`, { actif }));
export const modifierReglagesScoreRp = (valeurs) => avecCatalogueNeuf(apiRequest("PUT", "/score-rp/admin/reglages", { valeurs }));

// { ville, peut_modifier, details, score: { UC, UM, UM_retenues, UR, UR_total, religions }, groupe, batiments, connexions,
//   et pour les membres de la civilisation : inventaire du réseau de la ville { reseau, villes, items: [{ item, label,
//   etage, produit, achete, pris, cede, libre, manque, sans_source, de, vers }] } (de, vers : les bâtiments et cessions
//   qui le fournissent ou le prennent), alertes (demandes non servies) et conseils
export const getScoreVille = (villeId) => publicGet(`/score-rp/ville/${villeId}`);

// { civilisation, peut_modifier, details, total, villes: [{ id, title, UC, UM, UM_retenues, UR_total, batiments }], groupes }
export const getScoreCivilisation = (civilisationId) => publicGet(`/score-rp/civilisation/${civilisationId}`);

// Les modifications renvoient le score de la ville recalculé (même format que getScoreVille). Déclarer et modifier
// acceptent aussi productions, item ou items (voir plus bas) : tout s'enregistre ensemble, ou rien
export const declarerBatiment = (batiment) => apiRequest("POST", "/score-rp/batiments", batiment);
// Effet d'une déclaration ({ ville_id, type… }) ou d'une modification ({ batiment_id… }), sans rien enregistrer :
// { refus, score: { UC | UM | UR: { avant, apres } }, UM_declarees, plafonne, inventaire: [{ item, label, avant, apres }],
//   disponibles: { item: nombre }, retablis, en_manque: [{ id, nom }] }
export const simulerBatiment = (corps) => apiRequest("POST", "/score-rp/batiments/simuler", corps);
export const modifierBatiment = (batimentId, champs) => apiRequest("PUT", `/score-rp/batiments/${batimentId}`, champs);
export const supprimerBatiment = (batimentId) => apiRequest("DELETE", `/score-rp/batiments/${batimentId}`);
// Sources qu'exploite un commerce : { peut_retirer, sources } ; ses dirigeants peuvent cesser d'en exploiter une
export const getSourcesCommerce = (commerceId) => publicGet(`/score-rp/commerce/${commerceId}/sources`);
export const retirerSourceCommerce = (batimentId) => apiRequest("DELETE", `/score-rp/batiments/${batimentId}/commerce`);
// Atelier : { productions: { item: nombre } } (toutes recettes confondues) ; source : { item } (le type d'item brut produit)
export const definirProduction = (batimentId, corps) => apiRequest("PUT", `/score-rp/batiments/${batimentId}/production`, corps);
// items : [item…] (ses emplacements au plus) reçus par un bâtiment civil, militaire ou religieux
export const definirReceptions = (batimentId, items) => apiRequest("PUT", `/score-rp/batiments/${batimentId}/receptions`, { items });


//_______________________________ACTIONS SECRÈTES________________________________

// Registre public : [{ id, code, created_at, empreinte, revealed }] pour une action scellée,
// tout (titre, contenu, entite, guerre, sel, lectures…) pour une action révélée
export const getActionsSecretes = () => publicGet("/actions/list");

// Actions révélées rattachées à une guerre
export const getActionsOfGuerre = (guerreId) => publicGet(`/actions/guerre/${guerreId}`);

// Actions dont l'utilisateur connecté est l'auteur, en entier, avec les lectures tracées
export const getMesActions = () => apiRequest("GET", "/actions/mine");

// Lire une action scellée : libre pour l'auteur, tracé pour un administrateur ou modérateur RP
export const lireAction = (actionId) => apiRequest("POST", `/actions/lire/${actionId}`);

// { title, content, entity_type, entity_id, guerre_id?, reveal_at? }
export const createAction = (action) => apiRequest("POST", "/actions/create", action);

// motif : obligatoire pour un modérateur qui révèle l'action d'un autre
export const revelerAction = (actionId, motif = null) => apiRequest("POST", `/actions/${actionId}/reveler`, { motif });

// Pactes secrets entre civilisations, alliances et commerces : [{ type, id, title, gere }] (gere : proposer en son nom)
export const getPartiesPactes = () => apiRequest("GET", "/actions/pactes/parties");
export const createPacte = (pacte) => apiRequest("POST", "/actions/pactes/create", pacte);
export const signerPacte = (actionId) => apiRequest("POST", `/actions/${actionId}/signer`);
export const refuserPacte = (actionId, motif = null) => apiRequest("POST", `/actions/${actionId}/refuser`, { motif });
export const retirerPacte = (actionId) => apiRequest("POST", `/actions/${actionId}/retirer`);

// Modérateur RP : piège révélé mortel (true) ou simple blessure (false, motif obligatoire)
export const deciderPiege = (actionId, mortel, note = null) => apiRequest("PUT", `/actions/${actionId}/piege`, { mortel, note });

// Tableau de bord des modérateurs RP : { a_traiter: { guerres, fermes, pieges },
//   suivi: { guerres, fermes, actions_scellees }, historique: [{ categorie, date, titre, decision, note, lien, moderateur }] }
export const getTableauModeration = () => apiRequest("GET", "/moderation/tableau");

// Notifications du joueur connecté (cloche de la barre) :
// { non_lues, notifications: [{ id, type, title, text, link, created_at, lue }] }, plus récentes d'abord
export const getMesNotifications = (limite = 30) => apiRequest("GET", `/notifications/mine?limite=${limite}`);

export const marquerNotificationLue = (notificationId) => apiRequest("PUT", `/notifications/lue/${notificationId}`);

export const marquerNotificationsLues = () => apiRequest("PUT", "/notifications/lues");


//_______________________________CATALOGUE DES BOUTIQUES________________________

// [{ id, title, categorie, description, prix_petits, quantite, prix_unitaire, en_stock, updated_at }] (prix en petits tetras)
export const getCatalogueMagasin = (magasinId) => publicGet(`/catalogue/magasin/${magasinId}`);

// Où acheter : { total, resultats: [{ ...article, magasin, commerce, ville, dimension }] }
// (magasins publics des commerces publics, en stock d'abord puis du moins cher à l'unité)
export const rechercherArticles = ({ q = "", categorie = "", villeId = "", enStock = false } = {}) => {
  const params = new URLSearchParams();
  if (q.trim()) params.set("q", q.trim());
  if (categorie) params.set("categorie", categorie);
  if (villeId) params.set("ville_id", villeId);
  if (enStock) params.set("en_stock", "true");
  return publicGet(`/catalogue/recherche?${params}`);
};

// Fondateur et Admins du commerce : { magasin_id, title, categorie, description, prix, quantite, en_stock }
export const createArticle = (article) => apiRequest("POST", "/catalogue/articles", article);

export const updateArticle = (articleId, article) => apiRequest("PUT", `/catalogue/articles/${articleId}`, article);

export const deleteArticle = (articleId) => apiRequest("DELETE", `/catalogue/articles/${articleId}`);


//_______________________________LIENS DES LIVRES_______________________________

// Religions, commerces, alliances et personnages liés à un livre : [{ id, livre_id, entite: { type, id, title, … } }]
export const getLiensLivre = (livreId) => publicGet(`/bibliotheque/livres/liens/${livreId}`);

// type : "civilisation", "religion", "commerce", "alliance", "guerre" ou "personnage" ; [{ lien_id, livre }]
export const getLivresOfEntite = (type, id) => publicGet(`/bibliotheque/livres/entite/${type}/${id}/list`);

// Droits sur le livre et sur l'entité liée
export const lierLivre = (livreId, type, id) => apiRequest("POST", "/bibliotheque/livres/liens", { livre_id: livreId, entity_type: type, entity_id: id });

// Droits sur le livre ou sur l'entité liée
export const delierLivre = (lienId) => apiRequest("DELETE", `/bibliotheque/livres/liens/${lienId}`);


//_______________________________LIENS DES JOURNAUX_______________________________

// Tous les liens des livres et des journaux (recherche de la bibliothèque) : [{ support: "livre" | "journal", ecrit_id, entite: { type, id, title } }]
export const getTousLesLiens = () => publicGet("/bibliotheque/liens/list");

// Mêmes liens que les livres, sans droits donnés sur le journal : [{ id, journal_id, entite: { type, id, title, … } }]
export const getLiensJournal = (journalId) => publicGet(`/bibliotheque/journaux/liens/${journalId}`);

// type : "civilisation", "religion", "commerce", "alliance", "guerre" ou "personnage" ; [{ lien_id, journal }]
export const getJournauxOfEntite = (type, id) => publicGet(`/bibliotheque/journaux/entite/${type}/${id}/list`);

// Auteur du journal et droits sur l'entité liée
export const lierJournal = (journalId, type, id) => apiRequest("POST", "/bibliotheque/journaux/liens", { journal_id: journalId, entity_type: type, entity_id: id });

// Auteur du journal ou droits sur l'entité liée
export const delierJournal = (lienId) => apiRequest("DELETE", `/bibliotheque/journaux/liens/${lienId}`);


//_______________________________TEXTE DES LIVRES________________________________

// Recherche sans accents ni casse dans les chapitres (livres privés : auteur, co-auteurs et administrateurs) :
// { q, mots, total, livres: [{ livre, occurrences, nombre_passages, passages: [{ contenu_id, numero, chapitre, extrait, surlignes }] }] }
export async function rechercherDansLesLivres(q, { signal } = {}) {
  const response = await fetch(`${apiURL}/bibliotheque/livres/recherche?q=${encodeURIComponent(q)}`, { headers: userHeaders(), signal });
  if (!response.ok) throw Object.assign(new Error(`Erreur ${response.status}`), { status: response.status });
  return response.json();
}

// ids : tous les chapitres du livre dans le nouvel ordre ; { contents } = chapitres réordonnés
export const reordonnerChapitres = (livreId, ids) => apiRequest("PUT", `/bibliotheque/livres/${livreId}/chapitres/ordre`, { ids });


//_______________________________CO-AUTEURS_____________________________________

// support : "livre" ou "journal" ; [{ id, user_id, username, full_name, image_url }]
export const getCoauteurs = (support, ecritId) => publicGet(`/bibliotheque/coauteurs/${support}/${ecritId}`);

// [{ support, ecrit_id, user_id }] (bibliothèque : « Mes écrits », écrits privés)
export const getTousLesCoauteurs = () => publicGet("/bibliotheque/coauteurs/list");

// L'auteur de l'écrit ou un administrateur ; username : nom d'utilisateur du site
export const ajouterCoauteur = (support, ecritId, username) => apiRequest("POST", "/bibliotheque/coauteurs", { support, ecrit_id: ecritId, username });

//_______________________________CITATIONS DES CHRONIQUES________________________

// Faits des chroniques qui citent un écrit (support : "livre" ou "journal") :
// [{ id, extrait, message_id, ecrit, chapitre: { id, titre, numero }?, fait: { id, title, date_rp } }]
export const getCitations = (support, ecritId) => publicGet(`/bibliotheque/citations/${support}/${ecritId}`);

// Modérateurs RP : { support, ecrit_id, contenu_id? | message_id?, extrait?, fait_id? | fait: { title, description, date_rp } }
export const citerDansLesChroniques = (citation) => apiRequest("POST", "/bibliotheque/citations", citation);

export const retirerCitation = (citationId) => apiRequest("DELETE", `/bibliotheque/citations/${citationId}`);

// L'auteur, un administrateur ou le co-auteur lui-même
export const retirerCoauteur = (coauteurId) => apiRequest("DELETE", `/bibliotheque/coauteurs/${coauteurId}`);


//_______________________________MARCHÉS ET FOIRES______________________________

// Villes publiques : { jours: [{ cartographie_id, jours (0 = lundi), horaires }], foires: [foire à venir ou en cours] }
export const getMarches = () => publicGet("/marches/list");

// { jours, a_venir, passees } ; foire : { id, title, description, date_debut, date_fin, horaires, zone, ville, dimension_id, x, z }
export const getMarchesVille = (villeId) => publicGet(`/marches/ville/${villeId}`);

// Dirigeants de la civilisation : jours (0 = lundi … 6 = dimanche) et horaires libres d'une zone commerciale
export const setJoursMarche = (zoneId, jours, horaires) => apiRequest("PUT", `/marches/zones/${zoneId}/jours`, { jours, horaires });

// { ville_id, title, description?, date_debut, date_fin?, horaires?, zone_id? } — annoncée sur Discord
export const createFoire = (foire) => apiRequest("POST", "/marches/foires", foire);

export const updateFoire = (foireId, foire) => apiRequest("PUT", `/marches/foires/${foireId}`, foire);

export const deleteFoire = (foireId) => apiRequest("DELETE", `/marches/foires/${foireId}`);


//_______________________________CIBLES D'UNE GUERRE_____________________________

// { attaquant: [{ entite, villes: [{ id, title, civilisation_id, dimension_id, x, z, destructibles }] }], defenseur: [...] }
export const getCiblesGuerre = (guerreId) => publicGet(`/guerres/cibles/${guerreId}`);


//_______________________________TROUPES D'UNE GUERRE___________________________

// Jeton joint s'il existe : chaque camp ne voit que ses troupes (les modérateurs RP voient tout, tout le monde une fois
// la guerre terminée). { champs: [{ id, title, dimension_id }], camps_visibles,
//   troupes: { attaquant: [troupe] | null, defenseur: [troupe] | null },
//   levees: [{ camp, civilisation, villes: [{ id, title, population, armee, mobilises, disponibles }] }] }
// troupe : { id, camp, title, effectif, position, zone, status, civilisation, ville, peut_commander, … }
export async function getTroupesGuerre(guerreId) {
  const response = await fetch(`${apiURL}/guerres/${guerreId}/troupes`, { headers: userHeaders() });
  if (!response.ok) throw new Error(`Erreur ${response.status}: ${response.statusText}`);
  return response.json();
}

// { ville_id, title, effectif, position: "champ_de_bataille" | "en_mouvement", zone_id? }
export const leverTroupe = (guerreId, body) => apiRequest("POST", `/guerres/${guerreId}/troupes`, body);
// { title?, effectif? }
export const modifierTroupe = (guerreId, troupeId, body) => apiRequest("PUT", `/guerres/${guerreId}/troupes/${troupeId}`, body);
// { position, zone_id?, secret? }
export const deplacerTroupe = (guerreId, troupeId, body) => apiRequest("PUT", `/guerres/${guerreId}/troupes/${troupeId}/deplacer`, body);
export const demobiliserTroupe = (guerreId, troupeId) => apiRequest("PUT", `/guerres/${guerreId}/troupes/${troupeId}/demobiliser`);
// Compagnie de mercenaires engagée par un belligérant que l'on dirige : { mercenaire_id, employeur_type, employeur_id, position, zone_id? }
export const engagerMercenaires = (guerreId, body) => apiRequest("POST", `/guerres/${guerreId}/mercenaires`, body);


//_______________________________MERCENAIRES___________________________________

// Marché : [{ id, title, description, tarif, effectif, status: "disponible" | "sous_contrat", civilisation, ville }]
export async function getMercenaires() {
  const response = await fetch(`${apiURL}/mercenaires/list`, { headers: userHeaders() });
  if (!response.ok) throw new Error(`Erreur ${response.status}: ${response.statusText}`);
  return response.json();
}

// { compagnies (avec contrat pour ses dirigeants), gere, villes: [{ id, title, armee, mobilises, disponibles }] }
export async function getMercenairesCivilisation(civilisationId) {
  const response = await fetch(`${apiURL}/mercenaires/civilisation/${civilisationId}`, { headers: userHeaders() });
  if (!response.ok) throw new Error(`Erreur ${response.status}: ${response.statusText}`);
  return response.json();
}

// { ville_id, title, effectif, description?, tarif? }
export const creerCompagnie = (body) => apiRequest("POST", "/mercenaires/create", body);
export const modifierCompagnie = (compagnieId, body) => apiRequest("PUT", `/mercenaires/${compagnieId}`, body);
export const rompreContrat = (compagnieId) => apiRequest("PUT", `/mercenaires/${compagnieId}/rompre`);
export const dissoudreCompagnie = (compagnieId) => apiRequest("DELETE", `/mercenaires/${compagnieId}`);


//_______________________________FERMES_________________________________________

// Fermes déclarées par l'utilisateur connecté
export const getMesFermes = () => apiRequest("GET", "/fermes/mine");

// Modérateurs RP : toutes les fermes, en attente d'abord
export const getFermes = () => apiRequest("GET", "/fermes/list");

// { title, type, production?, justification, habillage?, dimension_id?, x, y?, z, ville_id? }
export const declarerFerme = (ferme) => apiRequest("POST", "/fermes/create", ferme);

export const updateFerme = (fermeId, ferme) => apiRequest("PUT", `/fermes/update/${fermeId}`, ferme);

export const deleteFerme = (fermeId) => apiRequest("DELETE", `/fermes/delete/${fermeId}`);

// status : "validee" ou "a_corriger" (note obligatoire)
export const deciderFerme = (fermeId, status, note = null) => apiRequest("PUT", `/fermes/decision/${fermeId}`, { status, note });

// Envoi d'un fichier en multipart (champ `champ`) : pas d'en-tête JSON, le navigateur pose la frontière
async function envoyerFichier(path, champ, fichier) {
  const corps = new FormData();
  corps.append(champ, fichier);
  const response = await fetch(`${apiURL}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
    body: corps,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data?.detail === "string" ? data.detail : `Erreur ${response.status}`);
  return data;
}

// Photo (PNG, JPEG ou WebP, 5 Mo au plus)
export const envoyerPhotoFerme = (fermeId, fichier) => envoyerFichier(`/fermes/photo/${fermeId}`, "photo", fichier);

// Adresse d'affichage d'une photo de ferme (nom aléatoire renvoyé par l'API)
export const photoFermeUrl = (nom) => `${apiURL}/fermes/photo/${nom}`;


//_______________________________CALENDRIER___________________________________

// Événements (annulés compris) et foires des villes publiques qui touchent la période : { evenements, foires }
// evenement : { id, title, description, type, date_debut, date_fin, lieu, ville, organisateur: { type, id, title },
//   guerre, places, inscrits: [{ user, personnage }], complet, status, motif_annulation, termine, created_by }
export const getCalendrier = (debut, fin) => publicGet(`/calendrier/list?debut=${debut}&fin=${fin}`);

// { title, type, date_debut, date_fin?, lieu?, ville_id?, organisateur_type?, organisateur_id?, guerre_id?, places?, description? }
export const createEvenement = (evenement) => apiRequest("POST", "/calendrier/create", evenement);

export const updateEvenement = (evenementId, evenement) => apiRequest("PUT", `/calendrier/update/${evenementId}`, evenement);

export const annulerEvenement = (evenementId, motif = null) => apiRequest("POST", `/calendrier/${evenementId}/annuler`, { motif });

// S'inscrire, ou changer le personnage de son inscription
export const inscrireEvenement = (evenementId, personnageId = null) => apiRequest("POST", `/calendrier/${evenementId}/inscription`, { personnage_id: personnageId });

export const desinscrireEvenement = (evenementId) => apiRequest("DELETE", `/calendrier/${evenementId}/inscription`);


//_______________________________LIGNÉES ET MAISONS___________________________

// { maison, parents, enfants, conjoints, fratrie, heritiers, heritier_de } ; entrée : { personnage, date_rp, rang, lien_id }
export const getFamille = (personnageId) => publicGet(`/lignees/personnage/${personnageId}`);

// Demandes en attente qui concernent ses personnages : { recues, envoyees }
export const getDemandesParente = () => apiRequest("GET", "/lignees/demandes");

// { type: parent | conjoint | heritier, source_id, cible_id, rang?, date_rp? } (parent : source est parent de cible)
export const createLienParente = (lien) => apiRequest("POST", "/lignees/liens", lien);

export const repondreLienParente = (lienId, accepter) => apiRequest("POST", `/lignees/liens/${lienId}/${accepter ? "accepter" : "refuser"}`);

export const deleteLienParente = (lienId) => apiRequest("DELETE", `/lignees/liens/${lienId}`);

export const getMaisons = () => publicGet("/lignees/maisons");

// { maison, membres, allies, liens: [{ id, type, source_id, cible_id, date_rp }] }
export const getMaison = (maisonId) => publicGet(`/lignees/maisons/${maisonId}`);

// { title, chef_id, devise?, description?, couleur?, icon?, civilisation_id?, date_fondation? }
export const createMaison = (maison) => apiRequest("POST", "/lignees/maisons", maison);

export const updateMaison = (maisonId, maison) => apiRequest("PUT", `/lignees/maisons/${maisonId}`, maison);

export const deleteMaison = (maisonId) => apiRequest("DELETE", `/lignees/maisons/${maisonId}`);

export const rejoindreMaison = (maisonId, personnageId) => apiRequest("POST", `/lignees/maisons/${maisonId}/membres`, { personnage_id: personnageId });

export const retirerMembreMaison = (maisonId, personnageId) => apiRequest("DELETE", `/lignees/maisons/${maisonId}/membres/${personnageId}`);


//_______________________________CHRONIQUES___________________________________

// Frise, plus récent d'abord : [{ id, categorie, date, date_rp, title, description, lien, fait_id? }]
export const getChroniques = () => publicGet("/chroniques/list");

// Modérateurs RP : { title, date, date_rp?, description? }
export const createFaitChronique = (fait) => apiRequest("POST", "/chroniques/faits", fait);

export const updateFaitChronique = (faitId, fait) => apiRequest("PUT", `/chroniques/faits/${faitId}`, fait);

export const deleteFaitChronique = (faitId) => apiRequest("DELETE", `/chroniques/faits/${faitId}`);


//_______________________________ÉLECTIONS ET POSTES___________________________

// Postes du gouvernement d'une civilisation ou d'une ville : [{ id, title, is_representant, ordre, personnage }]
export const getPostes = (entityType, entityId) => publicGet(`/elections/postes/${entityType}/${entityId}`);

// Rôles d'un personnage : [{ id, title, is_representant, lieu: { type, id, title, lien } }]
export const getPostesPersonnage = (personnageId) => publicGet(`/elections/postes/personnage/${personnageId}`);

// Titulaires possibles d'un poste : résidents de la civilisation et des civilisations qu'elle dirige (fiches)
export const getTitulairesPossibles = (civilisationId) => publicGet(`/elections/postes/titulaires/${civilisationId}`);

// { entity_type: civilisation | ville, entity_id, title, personnage_id?, is_representant? }
export const createPoste = (poste) => apiRequest("POST", "/elections/postes", poste);

// { title?, personnage_id? (vide : poste libéré), is_representant?, ordre? }
export const updatePoste = (posteId, poste) => apiRequest("PUT", `/elections/postes/${posteId}`, poste);

export const deletePoste = (posteId) => apiRequest("DELETE", `/elections/postes/${posteId}`);

// Scrutins d'une entité (civilisation, religion, alliance), ou de toutes les entités publiques
export const getScrutins = (entityType = null, entityId = null) => publicGet(entityType ? `/elections/list?entity_type=${entityType}&entity_id=${entityId}` : "/elections/list");

// Jeton joint quand il existe : mes_voix et mes_candidats_possibles dépendent du joueur
export async function getScrutin(scrutinId) {
  const response = await fetch(`${apiURL}/elections/${scrutinId}`, { headers: userHeaders() });
  if (!response.ok) throw Object.assign(new Error(`Erreur ${response.status}: ${response.statusText}`), { status: response.status });
  return response.json();
}

// Scrutins où le joueur a encore une voix à donner
export const getMesVotes = () => apiRequest("GET", "/elections/mes-votes");

// { title, entity_type, entity_id, corps? (religion : personnages | villes), mode, deux_tours, poste_id?, vote_debut, vote_fin, date_rp?, description? }
export const createScrutin = (scrutin) => apiRequest("POST", "/elections", scrutin);

// Paramètres d'un scrutin, modifiables par l'organisateur jusqu'à l'ouverture du vote
export const modifierScrutin = (scrutinId, scrutin) => apiRequest("PUT", `/elections/${scrutinId}`, scrutin);
export const annulerScrutin = (scrutinId) => apiRequest("POST", `/elections/${scrutinId}/annuler`);
// Quand toutes les voix disponibles sont données : fin du tour en cours et dépouillement immédiat
export const terminerScrutin = (scrutinId) => apiRequest("POST", `/elections/${scrutinId}/terminer`);

export const candidater = (scrutinId, personnageId, programme) => apiRequest("POST", `/elections/${scrutinId}/candidatures`, { personnage_id: personnageId, programme });

// Programme en Markdown, modifiable jusqu'au début du vote
export const modifierProgramme = (scrutinId, candidatId, programme) => apiRequest("PUT", `/elections/${scrutinId}/candidatures/${candidatId}`, { programme });
export const retirerCandidature = (scrutinId, candidatId) => apiRequest("DELETE", `/elections/${scrutinId}/candidatures/${candidatId}`);
// Désistement pendant le vote : la candidature reste, ses voix sont annulées et on ne vote plus pour elle
export const desisterCandidat = (scrutinId, candidatId) => apiRequest("POST", `/elections/${scrutinId}/candidatures/${candidatId}/desister`);

// votant : la voix donnée (personnage, ville ou civilisation, voir mes_voix du scrutin)
// candidatId null : vote blanc (compté dans la participation, pas dans les suffrages exprimés)
export const voter = (scrutinId, votantType, votantId, candidatId) => apiRequest("POST", `/elections/${scrutinId}/votes`, candidatId === null
  ? { votant_type: votantType, votant_id: votantId, blanc: true }
  : { votant_type: votantType, votant_id: votantId, candidat_id: candidatId });


// ___________________________________Autres____________________________________


// Modification d'une ville par ses dirigeants (PUT /villes/update attend la ville entière) : changes remplace les champs
// donnés (description, introduction…) ; la population n'est pas renvoyée (elle vient du score RP). Renvoie la ville.
export function updateVilleChamps(ville, changes) {
  const { id, title, description, introduction, dimension_id, x, z, founded_date, is_public, is_capital, civilisation_id } = ville;
  return apiRequest("PUT", `/civilisations/villes/update/${id}`, {
    id, title, description, introduction, dimension_id, x, z, founded_date, is_public, is_capital, civilisation_id, ...changes,
  });
}

//_______________________________HISTORIQUE DES MODIFICATIONS_______________________________

// Historique d'une fiche (civilisation, ville, quartier, religion, commerce, alliance, personnage), du plus récent au plus
// ancien : { entrees: [{ id, action, date, auteur: { id, nom }, champs: [{ champ, label, format, avant, apres }] }], suite }.
// Jeton joint quand il existe : l'historique d'une fiche privée est réservé à ses membres et à la modération (403 sinon)
export async function getHistorique(type, id, skip = 0) {
  const response = await fetch(`${apiURL}/historique/${type}/${id}?skip=${skip}`, { headers: userHeaders() });
  if (!response.ok) throw Object.assign(new Error(`Erreur ${response.status}: ${response.statusText}`), { status: response.status });
  return response.json();
}

//_______________________________DESCRIPTIONS LONGUES_______________________________

// type : "civilisation", "commerce", "religion", "alliance", "personnage" ou "maison" ; { type, id, description_longue }
export const getDescriptionLongue = (type, id) => publicGet(`/descriptions/${type}/${id}`);

// Gestionnaires de la fiche (dirigeants, chef de file, joueur du personnage) ; texte vide : description effacée
export const updateDescriptionLongue = (type, id, texte) => apiRequest("PUT", `/descriptions/${type}/${id}`, { description_longue: texte });

// Génération de la carte à la demande (administrateurs) : état (en cours, dernière carte, journal) et lancement
export const getGenerationCarte = () => apiRequest("GET", "/monde/generation");
export const lancerGenerationCarte = () => apiRequest("POST", "/monde/generation");

// Connexions (lot 6) : routes et liaisons maritimes. Elles renvoient aussi le score de la ville recalculé ; `depuis`
// est la ville dont la fiche est affichée (c'est son score qui revient).
// { ville, villes: [{ id, title, civilisation, meme_civilisation, distance }] }
export const getDestinationsConnexion = (villeId) => apiRequest("GET", `/score-rp/connexions/destinations/${villeId}`);
// { ville_id, autre_ville_id, type: "route" | "maritime", nom?, longueur, relais?, caravanier?, bateau_a?, bateau_b? }
export const declarerConnexion = (connexion) => apiRequest("POST", "/score-rp/connexions", connexion);
export const modifierConnexion = (connexionId, champs) => apiRequest("PUT", `/score-rp/connexions/${connexionId}`, champs);
export const supprimerConnexion = (connexionId, depuis) => apiRequest("DELETE", `/score-rp/connexions/${connexionId}?depuis=${depuis}`);
// action : accepter, refuser, couper, rouvrir
export const actionConnexion = (connexionId, action, depuis) => apiRequest("POST", `/score-rp/connexions/${connexionId}/${action}?depuis=${depuis}`);

// Commerce : cessions d'items de l'inventaire entre civilisations reliées par une liaison commerciale.
// { civilisation, peut_modifier, date_rp_du_jour, partenaires: [{ id, title, vers, depuis, villes }], offres: [{ reseau,
//   villes, items }], donnees, recues, closes } ; réservé aux membres de la civilisation. Les modifications renvoient ce
//   même commerce.
export const getCommerceCivilisation = (civilisationId) => apiRequest("GET", `/score-rp/civilisation/${civilisationId}/commerce`);
// { ville_id, acheteur_id, acheteur_ville_id?, item, nombre, fin_rp: "0012-03-01" }
export const cederScoreRp = (cession) => apiRequest("POST", "/score-rp/cessions", cession);
// Occupations (lot 8) pendant une guerre : { occupations, occupants } ; les modifications renvoient le même format
export const getOccupationsGuerre = (guerreId) => publicGet(`/score-rp/guerres/${guerreId}/occupations`);
// { occupant, adversaires: [{ civilisation, villes: [{ id, title, remparts, batiments, connexions }] }] }
export const getCiblesOccupation = (guerreId, occupantId) => apiRequest("GET", `/score-rp/guerres/${guerreId}/cibles/${occupantId}`);
// { guerre_id, occupant_id, batiment_id | connexion_id }
export const declarerOccupation = (occupation) => apiRequest("POST", "/score-rp/occupations", occupation);
// action : reprendre, lever, contester ({ motif }), trancher ({ decision: "occupant" | "proprietaire", note })
export const actionOccupation = (occupationId, action, corps = {}) => apiRequest("POST", `/score-rp/occupations/${occupationId}/${action}`, corps);
// Monuments proposés (lot 9) : { liste, propositions, peut_proposer, points_max }
export const getMonumentsCivilisation = (civilisationId) => publicGet(`/score-rp/civilisation/${civilisationId}/monuments`);
// { civilisation_id, title, description, points: { UC, UM, UR } } ; renvoie le même format que getMonumentsCivilisation
export const proposerMonument = (monument) => apiRequest("POST", "/score-rp/monuments", monument);
// { decision: "retenir" | "refuser", motif, title, points } (modérateurs RP)
export const trancherMonument = (monumentId, decision) => apiRequest("POST", `/score-rp/monuments/${monumentId}/trancher`, decision);
export const annulerCession = (cessionId, depuis) => apiRequest("POST", `/score-rp/cessions/${cessionId}/annuler?depuis=${depuis}`);

//_______________________________NOTIFICATIONS : CANAUX, APPAREILS, FICHES SUIVIES_______________________________

// { familles: [{ famille, label, aide, site, discord, telephone }], discord_lie, appareils: [{ id, nom, endpoint }], cle_publique }
export const getPreferencesNotifications = () => apiRequest("GET", "/notifications/preferences");
// canaux : { site?, discord?, telephone? } ; renvoie toutes les préférences
export const choisirCanaux = (famille, canaux) => apiRequest("PUT", `/notifications/preferences/${famille}`, canaux);
// { endpoint, p256dh, auth, nom } (services/push.js) ; renvoie les appareils
export const ajouterAppareil = (appareil) => apiRequest("POST", "/notifications/appareils", appareil);
export const retirerAppareil = (id) => apiRequest("DELETE", `/notifications/appareils/${id}`);
// type : civilisation, religion, commerce, alliance, maison ou guerre. [{ type, id, title, lien }]
export const getAbonnements = () => apiRequest("GET", "/notifications/abonnements");
export const estSuivi = (type, id) => apiRequest("GET", `/notifications/abonnements/${type}/${id}`);
export const suivreFiche = (type, id) => apiRequest("PUT", `/notifications/abonnements/${type}/${id}`);
export const nePlusSuivreFiche = (type, id) => apiRequest("DELETE", `/notifications/abonnements/${type}/${id}`);

//_______________________________PETITES ANNONCES, VENTES, CONTRATS, ÉVOLUTION_______________________________

// [{ id, sens: "cherche" | "offre", item, label, nombre, message, civilisation, expire_at, peut_gerer, reponses }]
export const getAnnonces = () => publicGet("/annonces/list");
// { civilisation_id, sens, item, nombre, message? }
export const publierAnnonce = (annonce) => apiRequest("POST", "/annonces/create", annonce);
// { annonce, liaison } ; liaison : une cession est déjà possible entre les deux civilisations
export const repondreAnnonce = (id, civilisationId) => apiRequest("POST", `/annonces/${id}/repondre`, { civilisation_id: civilisationId });
export const retirerReponseAnnonce = (id, civilisationId) => apiRequest("DELETE", `/annonces/${id}/reponses/${civilisationId}`);
export const fermerAnnonce = (id) => apiRequest("DELETE", `/annonces/${id}`);

// { commerce_id, title, ville_id, dimension_id, x, z, is_siege, is_public } (dirigeants du commerce)
export const creerMagasin = (magasin) => apiRequest("POST", "/commerces/magasins/create", magasin);

// Registre d'un commerce (dirigeants) : { an, ans, total, total_an, nombre_an, bilan: [{ mois, label, ventes, total }], ventes }
export const getRegistreVentes = (commerceId, an = null) => apiRequest("GET", `/ventes/commerce/${commerceId}${an ? `?an=${an}` : ""}`);
// { commerce_id, article, quantite, prix_petits, acheteur?, note?, date_rp? } ; renvoie le registre
export const noterVente = (vente) => apiRequest("POST", "/ventes/create", vente);
export const supprimerVente = (id) => apiRequest("DELETE", `/ventes/${id}`);

// Contrats : `actions` liste ce que le joueur connecté peut faire (accepter, terminer, abandonner, confirmer, renvoyer, modifier, annuler)
export const getContrats = () => publicGet("/contrats/list");
export const proposerContrat = (contrat) => apiRequest("POST", "/contrats/create", contrat);
export const modifierContrat = (id, contrat) => apiRequest("PUT", `/contrats/${id}`, contrat);
export const agirContrat = (id, action, corps = {}) => apiRequest("POST", `/contrats/${id}/${action}`, corps);

// Un relevé par jour réel : [{ jour, date_rp, date_rp_texte, habitants, soldats, batiments, villes }]
export const getEvolutionCivilisation = (civilisationId) => publicGet(`/score-rp/civilisation/${civilisationId}/evolution`);
