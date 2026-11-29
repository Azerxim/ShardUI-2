import ListCard from '@/components/ui/ListCard';
import { salonServeur } from '@/config/salons';

// ===== Salons du serveur dans la bibliothèque =====
// Taverne, rumeurs et forum de la diplomatie (Shard-API services/salons_lecture.py), lus en lecture seule.
// Un salon pas encore relié (platforms.discord.channels.<clé> absent) n'est montré qu'aux administrateurs.
export default function SalonsServeur({ salons, admin = false }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full">
      {salons.map((salon) => {
        const { icon, couleur } = salonServeur(salon.cle);
        const card = (
          <ListCard
            href={salon.disponible ? `/bibliotheque/salon/${salon.cle}` : undefined}
            icon={icon}
            iconFallback="fa-brands fa-discord"
            iconColor={couleur}
            title={salon.label}
            badges={[
              { text: salon.forum ? "Forum" : "Salon", className: "badge-ghost" },
              ...(!salon.disponible && admin ? [{ text: "Non relié", className: "badge-warning" }] : []),
            ]}
            subtitle={!salon.disponible && admin ? `À relier : platforms.discord.channels.${salon.cle}` : null}
            description={salon.description}
          />
        );
        return salon.disponible ? <div key={salon.cle} className="flex">{card}</div> : <div key={salon.cle} className="flex opacity-60 pointer-events-none">{card}</div>;
      })}
    </div>
  );
}
