// Termes propres à Tetrago, expliqués par l'aide contextuelle (components/aide/Aide.jsx)
// et rassemblés dans le glossaire du Codex (#glossaire).
export const GLOSSAIRE = {
    civilisation: {
        terme: "Civilisation",
        definition: "Groupe de joueurs réunis sous une même bannière, avec ses villes, ses membres et son gouvernement. Une civilisation peut en diriger d'autres.",
    },
    ville: {
        terme: "Ville",
        definition: "Établissement d'une civilisation, placé sur la carte. La capitale est sa ville principale.",
    },
    quartier: {
        terme: "Quartier",
        definition: "Partie d'une ville, où peuvent résider des personnages, s'implanter des religions et ouvrir des magasins.",
    },
    protection: {
        terme: "Zone protégée",
        definition: "Terrain revendiqué en jeu avec le mod Flan (houe en or) : les autres joueurs ne peuvent rien y détruire sans les droits que leur donne son propriétaire. Distincte des frontières RP tracées sur la carte.",
    },
    religion: {
        terme: "Religion",
        definition: "Foi qui réunit des fidèles. Son influence se mesure dans chaque ville ou quartier où elle est présente.",
    },
    commerce: {
        terme: "Commerce",
        definition: "Entreprise de joueurs. Ses magasins sont implantés dans les villes et quartiers du monde, chacun avec son catalogue d'articles et leurs prix en tetras. Un commerce peut en diriger d'autres, que ses dirigeants gèrent alors aussi.",
    },
    alliance: {
        terme: "Alliance",
        definition: "Pacte entre plusieurs civilisations, qui peuvent s'appeler aux armes en cas de guerre.",
    },
    guerre: {
        terme: "Guerre",
        definition: "Conflit déclaré par le dirigeant d'une civilisation ou d'une religion. La déclaration reste privée jusqu'à sa validation par un modérateur RP.",
    },
    destructible: {
        terme: "Zone destructible",
        definition: "Bâtiment ou zone d'une ville qu'une guerre RP autorise à détruire. Les dirigeants de la civilisation et les modérateurs RP les désignent sur la carte.",
    },
    population: {
        terme: "Habitants",
        definition: "Population d'une ville : ses unités civiles (UC) des Ouvrages Tempérance, tirées des logements et des bâtiments qu'ils renforcent. La civilisation additionne ses villes. Son armée, elle, vient des unités militaires (UM).",
    },
    score_rp: {
        terme: "Ouvrages Tempérance (score RP)",
        definition: "Le score RP de Tetrago : ce que pèse une ville, calculé à partir des bâtiments que ses dirigeants déclarent : unités civiles (UC, les habitants, tirées des logements), militaires (UM, les soldats, tirées des casernes et forteresses, jamais plus de 75 % des UC) et religieuses (UR, la puissance de chaque religion, tirée des églises et cathédrales). Sources et ateliers renforcent ces bâtiments en passant par l'inventaire : une mine y met du fer, une forge en fait des armes, qu'une caserne reçoit. Chaque source et chaque atelier emploie un habitant (−1 UC). Les villes reliées par une route ou un port additionnent leurs points et partagent leur inventaire.",
    },
    occupation: {
        terme: "Occupation",
        definition: "Pendant une guerre, une civilisation engagée déclare sur la fiche de la guerre les bâtiments ou les connexions qu'elle tient en RP dans le camp d'en face. Un bâtiment occupé ne rapporte plus que la moitié de ses points, et ses items la moitié de leur valeur ; une connexion occupée ne partage plus que la moitié des points. Les bâtiments à l'intérieur des remparts sont protégés tant que les remparts tiennent. La civilisation occupée déclare la reprise ; l'occupant peut la contester une fois, et un modérateur RP tranche. La fin de la guerre lève toutes les occupations.",
    },
    monument: {
        terme: "Monument",
        definition: "Bâtiment exceptionnel des Ouvrages Tempérance (palais, grande forteresse, grande bibliothèque…), qui rapporte beaucoup de points : chacun ne se déclare qu'une fois par civilisation. Les dirigeants d'une civilisation peuvent proposer un nouveau monument (60 points au plus en tout) ; s'il est retenu par un modérateur RP, il s'ajoute à la liste pour tout le monde. La fondation d'un monument entre dans les chroniques.",
    },
    entrepot: {
        terme: "Entrepôt",
        definition: "Bâtiment spécial des Ouvrages Tempérance. Quand une connexion entre deux villes est coupée ou occupée, les items qui passaient par elle restent en alerte 3 jours RP avant d'être suspendus ; avec un entrepôt dans la ville qui les reçoit, 7 jours RP.",
    },
    commerce_score_rp: {
        terme: "Commerce (Ouvrages Tempérance)",
        definition: "Deux civilisations reliées par une liaison commerciale (une route avec caravanier, ou une liaison maritime avec un bateau dans le port de celle qui cède) peuvent se céder les items libres de leur inventaire. Celle qui cède fixe la date RP de fin : d'ici là, les items quittent son inventaire pour celui d'une ville de l'autre, dont les bâtiments s'en servent ; l'autre peut y renoncer. Sans liaison ouverte, rien ne passe ; occupée, chaque item ne vaut que la moitié.",
    },
    inventaire: {
        terme: "Inventaire",
        definition: "Ce que produisent les bâtiments d'un réseau de villes reliées, pour les Ouvrages Tempérance : items bruts des sources (6 d'un type choisi : fer, blé…), items finis des ateliers (armes, pain…) et items complexes. Chaque bâtiment y prend ce qu'il lui faut, dans l'ordre où il a été déclaré ; ce qui reste est libre et peut se céder. L'inventaire n'est jamais négatif : une déclaration qui demande plus qu'il n'y a est refusée.",
    },
    reseau_villes: {
        terme: "Réseau de villes",
        definition: "Villes d'une même civilisation reliées par des routes ou des liaisons maritimes ouvertes : elles additionnent leurs points et partagent un seul inventaire. Une ville isolée a le sien.",
    },
    alerte_production: {
        terme: "Alerte",
        definition: "État d'une production ou d'un item reçu qui passe encore par une connexion coupée ou occupée : il compte toujours, mais 3 jours RP seulement (7 avec un entrepôt). Ensuite il est suspendu, jusqu'à ce que la connexion rouvre ou que l'item se trouve ailleurs.",
    },
    item_complexe: {
        terme: "Item complexe",
        definition: "Item des Ouvrages Tempérance fabriqué par un atelier avec un ingrédient de plus qu'un item fini (par exemple 2 fers et 1 charbon pour des armes lourdes, au lieu de 2 fers pour des armes légères). Reçu par un bâtiment, il rapporte +2 au lieu de +1 pour un item fini.",
    },
    commerciale: {
        terme: "Zone commerciale",
        definition: "Marché ou quartier marchand d'une ville, tracé sur la carte par les dirigeants de la civilisation. Ses boutiques sont les magasins situés à l'intérieur.",
    },
    foire: {
        terme: "Foire",
        definition: "Marché exceptionnel annoncé par une ville, à des dates réelles : affiché sur la fiche de la ville, la page des commerces et la carte, et annoncé sur Discord.",
    },
    ferme: {
        terme: "Ferme",
        definition: "Installation qui produit des ressources. Une ferme automatique (redstone, mobs, villageois, machines) se déclare sur le site avec sa justification RP et une photo, puis un modérateur RP la valide ou demande une mise en conformité. Une ferme manuelle (champs, vergers, enclos travaillés à la main) ne se déclare pas.",
    },
    cible: {
        terme: "Cibles d'une guerre",
        definition: "Bâtiments et zones destructibles des villes des belligérants engagés : ce qu'une guerre RP autorise à détruire, et rien d'autre.",
    },
    troupe: {
        terme: "Troupe",
        definition: "Soldats levés dans une ville par une civilisation engagée dans une guerre, au plus un par habitant de la ville, toutes guerres confondues. Une troupe est toujours sur un champ de bataille (une zone de conflit de la guerre) ou en mouvement. Seuls son camp et les modérateurs RP la voient avant la fin de la guerre.",
    },
    mercenaire: {
        terme: "Compagnie de mercenaires",
        definition: "Soldats qu'une civilisation déclare en temps de paix, dans une de ses villes, avec leur tarif. Un belligérant les engage dans sa guerre : ils rejoignent son camp et lui obéissent, sans que leur civilisation entre en guerre. Ils reviennent quand on les renvoie, quand leur civilisation rompt le contrat ou à la fin de la guerre.",
    },
    appel: {
        terme: "Appel aux armes",
        definition: "Demande faite à une civilisation alliée de rejoindre un camp dans une guerre. Elle peut l'accepter ou la décliner.",
    },
    action: {
        terme: "Action secrète",
        definition: "Action RP scellée à l'heure réelle avant d'être jouée, puis révélée par son auteur, par un modérateur RP ou à une date fixée. Les lectures de l'équipe avant révélation sont tracées et rendues publiques.",
    },
    pacte: {
        terme: "Pacte secret",
        definition: "Accord scellé entre deux civilisations, alliances ou commerces : l'un le propose, l'autre le signe tel quel ou le refuse. Signé, il reste secret comme une action, et chacune des deux parties peut le révéler.",
    },
    moderateur: {
        terme: "Modérateur RP",
        definition: "Membre de l'équipe qui valide les déclarations de guerre et veille à la cohérence du rôle-play.",
    },
    personnage: {
        terme: "Personnage",
        definition: "Rôle que vous incarnez, sans validation. Il signe vos messages de journaux et peut résider dans une ville ou un quartier.",
    },
    tetra: {
        terme: "Tetra",
        definition: "Monnaie officielle du serveur, frappée en jeu par la Monnaie de Tetrago : 1 diamant = 8 tetras, et 1 tetra = 8 petits tetras. C'est la seule monnaie admise dans les échanges entre joueurs.",
    },
    journal: {
        terme: "Journal",
        definition: "Salon Discord relié au site : ses messages forment le récit de vos personnages.",
    },
    livre: {
        terme: "Livre",
        definition: "Récit écrit en chapitres sur le site : histoire, lois ou légendes d'une civilisation ou du monde.",
    },
};
