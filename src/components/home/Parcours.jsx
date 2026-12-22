import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

import { BRANCHES_PARCOURS, ETAPES_PARCOURS as steps } from '@/config/parcours';

// Parcours du nouveau joueur (utils/parcours.js) : étapes faites cochées, étapes à faire mises en avant. Sur l'accueil du
// site, et sur « Mon royaume » tant qu'il reste une étape. parcours : résultat de useParcours, lu par la page.
export default function Parcours({ parcours, className = '' }) {
  const { etapes, aFaire, prochaine, ouvrirDiscord } = parcours;
  const faites = etapes.filter((etape) => etape.fait).length;

  return (
    <section id="parcours" className={`scroll-mt-24 ${className}`}>
      <h2 className="text-2xl font-bold mb-2 text-center">Votre parcours</h2>
      <p className="text-center opacity-70 mb-6">
        {prochaine === "termine"
          ? "Parcours terminé : le monde vous attend. Bonne aventure !"
          : `${faites} étape${faites > 1 ? "s" : ""} sur ${etapes.length}${aFaire.length ? ` · ${aFaire.length > 1 ? "Prochaines étapes" : "Prochaine étape"} : ${aFaire.map((id) => steps[id].title).join(" · ")}` : ""}`}
      </p>

      <ListeEtapes etapes={etapes.filter((etape) => !etape.branche)} aFaire={aFaire} ouvrirDiscord={ouvrirDiscord} className="grid max-w-2xl mx-auto" />

      <div className="divider my-6 text-sm font-semibold">
        <FontAwesomeIcon icon="fa-solid fa-circle-check" className="text-success" />
        Après la validation de votre candidature
      </div>
      <p className="text-center text-sm opacity-70 -mt-2 mb-6">Deux chemins à suivre en parallèle, dans l'ordre que vous voulez.</p>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {BRANCHES_PARCOURS.map((branche) => (
          <div key={branche.id} className={`flex flex-col gap-1 bg-base-200 rounded-3xl p-4 ${branche.classe}`}>
            <h3 className="flex items-center justify-center gap-2 font-bold">
              <FontAwesomeIcon icon={branche.icon} className="text-secondary" />
              {branche.titre}
            </h3>
            <ListeEtapes etapes={etapes.filter((etape) => etape.branche === branche.id)} aFaire={aFaire} ouvrirDiscord={ouvrirDiscord} />
          </div>
        ))}
      </div>
    </section>
  );
}

// Une rangée d'étapes : la pastille porte l'icône de l'étape, puis ✓ une fois faite
function ListeEtapes({ etapes, aFaire, ouvrirDiscord, className = "" }) {
  return (
    <ul className={`steps steps-vertical md:steps-horizontal w-full ${className}`}>
      {etapes.map(({ id, fait }) => {
        const step = steps[id];
        const active = aFaire.includes(id);
        const Wrapper = step.link ? 'a' : 'div';
        return (
          <li key={id} className={`step ${fait ? 'step-success' : active ? 'step-primary' : ''}`} data-content={fait ? '✓' : undefined}>
            {!fait ? <span className="step-icon"><FontAwesomeIcon icon={step.icon} /></span> : null}
            {/* Le lien de l'étape, puis son éventuel lien complémentaire (deux liens côte à côte, jamais imbriqués) */}
            <div className="flex flex-col items-center gap-2 py-4 md:self-start">
              <Wrapper
                {...(step.link ? { href: step.link } : {})}
                {...(step.externe ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                {...(id === "discord" ? { onClick: ouvrirDiscord } : {})}
                className={`flex flex-col items-center gap-2 ${step.link ? 'hover:opacity-80 transition-opacity' : ''} ${fait ? 'opacity-60' : ''}`}
              >
                {/* Pastille « À faire » ; espace réservé sur les autres étapes pour garder les titres alignés */}
                <span className={`badge badge-primary badge-sm ${active ? '' : 'invisible'}`} aria-hidden={!active}>À faire</span>
                <span className="font-semibold text-center">{step.title}</span>
                <span className="text-sm opacity-70 max-w-48 text-center">{step.description}</span>
              </Wrapper>
              {step.complement ? (
                <a href={step.complement.link} className="btn btn-xs btn-outline btn-primary">
                  <FontAwesomeIcon icon={step.complement.icon} />
                  {step.complement.label}
                </a>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
