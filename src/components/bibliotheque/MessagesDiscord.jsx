import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

import DiscordMarkdown from '@/components/bibliotheque/DiscordMarkdown';
import PersonnageAvatar from '@/components/personnages/PersonnageAvatar';
import { BoutonCiter, MentionsChroniques } from '@/components/chroniques/Citations';
import { IMAGE_EXTENSIONS, authorColor, formatSize, formatTime } from '@/utils/messagesDiscord';

// ===== Messages Discord affichés sur le site =====
// Fil des journaux (pages/bibliotheque/JournalDetailPage.jsx) et salons du serveur lus par la bibliothèque
// (pages/bibliotheque/SalonPage.jsx) : messages groupés par auteur, pièces jointes, réactions, pagination.
// links : Map id du message -> association à un personnage (vide hors des journaux) ; myDiscordUid : compte Discord de
// l'utilisateur connecté, qui peut signer ses messages (journaux seulement).

function Attachment({ attachment }) {
  if (IMAGE_EXTENSIONS.test(attachment.filename || "")) {
    return (
      <a href={attachment.url} target="_blank" rel="noopener noreferrer" className="block w-fit max-w-full">
        <img src={attachment.url} alt={attachment.filename} loading="lazy" className="max-h-96 max-w-full rounded-xl" />
      </a>
    );
  }
  return (
    <a href={attachment.url} target="_blank" rel="noopener noreferrer" className="flex flex-row items-center gap-2 w-fit max-w-full bg-base-200 hover:bg-base-300 transition-colors rounded-xl px-3 py-2">
      <FontAwesomeIcon icon="fa-solid fa-paperclip" className="opacity-70" />
      <span className="truncate">{attachment.filename}</span>
      <span className="text-xs opacity-60 shrink-0">{formatSize(attachment.size)}</span>
    </a>
  );
}

// canLink : l'utilisateur connecté est l'auteur Discord du message (compte Discord lié)
// citations : faits des chroniques qui citent le message ; onCiter (modérateurs RP) : le citer, monde : journal « Monde »
function Message({ message, link, canLink, onLink, onUnlink, citations = [], onCiter = null, monde = false }) {
  const reactions = Object.entries(message.reactions || {});
  return (
    <div id={`message-${message.id}`} className="flex flex-col gap-2 scroll-mt-24 rounded-xl">
      {message.content ? (
        <div>
          <DiscordMarkdown texte={message.content} />
          {message.edited_at ? <span className="text-xs opacity-50">(modifié)</span> : null}
        </div>
      ) : null}
      {(message.attachments || []).map((attachment, index) => (
        <Attachment key={`${message.id}-${index}`} attachment={attachment} />
      ))}
      {reactions.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {reactions.map(([emoji, count]) => (
            <span key={emoji} className="inline-flex items-center gap-1 bg-base-200 rounded-full px-2.5 py-0.5 text-sm">
              <span>{emoji}</span>
              <span className="tabular-nums">{count}</span>
            </span>
          ))}
        </div>
      ) : null}
      <MentionsChroniques citations={citations} />
      {canLink || onCiter ? (
        <div className="flex flex-row flex-wrap gap-1">
          {onCiter ? <BoutonCiter monde={monde} onClick={(e) => onCiter(message, e.currentTarget.closest('[id^="message-"]'))} /> : null}
          {canLink ? (
            <button type="button" className="btn btn-xs btn-ghost bg-base-200 gap-1" onClick={() => onLink(message, link)}>
              <FontAwesomeIcon icon="fa-solid fa-masks-theater" />
              {link ? "Changer de personnage" : "Associer à un personnage"}
            </button>
          ) : null}
          {canLink && link ? (
            <button type="button" className="btn btn-xs btn-ghost bg-base-200 text-error" onClick={() => onUnlink(link)}>Dissocier</button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function MessageGroup({ group, links, myDiscordUid, onLink, onUnlink, citations = null, onCiter = null, monde = false }) {
  const author = group[0].author || {};
  const personnage = links.get(String(group[0].id))?.personnage;
  const color = authorColor(author.id);
  const canLink = Boolean(myDiscordUid) && String(author.id) === String(myDiscordUid);
  return (
    <div className="flex flex-row gap-3 w-full ligne-fiche">
      {personnage ? (
        <a href={`/personnage/${personnage.id}`} className="shrink-0 h-fit" aria-label={`Fiche de ${personnage.name}`}>
          <PersonnageAvatar personnage={personnage} />
        </a>
      ) : (
        <span className="flex items-center justify-center w-10 h-10 rounded-full text-white font-bold shrink-0" style={{ backgroundColor: color }}>
          {(author.name || "?").charAt(0).toUpperCase()}
        </span>
      )}
      <div className="flex flex-col gap-2 flex-1 min-w-0">
        <div className="flex flex-row flex-wrap items-baseline gap-x-2">
          {personnage ? (
            <>
              <a href={`/personnage/${personnage.id}`} className="font-bold break-words link link-hover">{personnage.name}</a>
              <span className="text-sm opacity-70 break-words">joué par {author.name || "auteur inconnu"}</span>
            </>
          ) : (
            <span className="font-bold break-words">{author.name || "Auteur inconnu"}</span>
          )}
          {author.is_bot ? <span className="badge badge-xs badge-info">BOT</span> : null}
          <span className="text-sm opacity-70">{formatTime(group[0].timestamp)}</span>
        </div>
        {group.map((message) => (
          <Message key={message.id} message={message} link={links.get(String(message.id))} canLink={canLink} onLink={onLink} onUnlink={onUnlink} citations={citations?.get(String(message.id)) ?? []} onCiter={onCiter} monde={monde} />
        ))}
      </div>
    </div>
  );
}

export function Pagination({ page, totalPages, onChange }) {
  return (
    <div className="join">
      <button type="button" onClick={() => onChange(1)} disabled={page === 1} className="join-item btn btn-sm" title="Première page">
        <FontAwesomeIcon icon="fa-solid fa-angles-left" />
      </button>
      <button type="button" onClick={() => onChange(page - 1)} disabled={page === 1} className="join-item btn btn-sm" title="Page précédente">
        <FontAwesomeIcon icon="fa-solid fa-angle-left" />
      </button>
      <span className="join-item btn btn-sm btn-active pointer-events-none tabular-nums">
        {page} / {totalPages}
      </span>
      <button type="button" onClick={() => onChange(page + 1)} disabled={page === totalPages} className="join-item btn btn-sm" title="Page suivante">
        <FontAwesomeIcon icon="fa-solid fa-angle-right" />
      </button>
      <button type="button" onClick={() => onChange(totalPages)} disabled={page === totalPages} className="join-item btn btn-sm" title="Dernière page">
        <FontAwesomeIcon icon="fa-solid fa-angles-right" />
      </button>
    </div>
  );
}
