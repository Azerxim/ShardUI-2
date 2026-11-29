import { Fragment, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

import Navbar from '@/components/layout/Navbar';
import Skeleton from '@/components/ui/Skeleton';
import TitleH1 from '@/components/ui/TitleH1';
import TitleH2 from '@/components/ui/TitleH2';
import EnTeteFiche from '@/components/ui/EnTeteFiche';
import Medaillon from '@/components/ui/Medaillon';
import Stat from '@/components/ui/Stat';
import InfoLine from '@/components/ui/InfoLine';
import ListCard from '@/components/ui/ListCard';
import EtatVide from '@/components/ui/EtatVide';
import { MessageGroup, Pagination } from '@/components/bibliotheque/MessagesDiscord';
import { InvitationDiscord, SignatureModal } from '@/components/bibliotheque/SignaturePersonnage';
import { useSignatures } from '@/utils/signaturesPersonnages';

import { usePageTitle } from '@/utils/pageTitle';
import { metalSur } from '@/utils/couleurFiche';
import { correspond, normalize } from '@/utils/filtres';
import { PER_PAGE_OPTIONS, PER_PAGE_STORAGE_KEY, dayKey, formatDate, formatDateCourte, formatDay, formatTime, groupMessages, readPerPage } from '@/utils/messagesDiscord';
import { salonServeur } from '@/config/salons';
import { getFilContent, getPersonnagesOfSalon, getSalonContent, getSalonFils, getSalons } from '@/services/api';

// ===== Salons du serveur lus dans la bibliothèque =====
// /bibliotheque/salon/:cle : messages d'un salon textuel (taverne, rumeurs), ou liste des fils d'un forum (diplomatie) ;
// /bibliotheque/salon/:cle/fil/:filId : messages d'un fil du forum. Lecture seule : on écrit sur Discord.

const CACHE_PREFIX = 'salon-content-';

const lireCache = (cle) => {
  try {
    const cached = JSON.parse(localStorage.getItem(`${CACHE_PREFIX}${cle}`));
    return cached?.content?.messages ? cached : null;
  } catch {
    return null;
  }
};

const ecrireCache = (cle, content, savedAt) => {
  const key = `${CACHE_PREFIX}${cle}`;
  const value = JSON.stringify({ savedAt, content });
  try {
    localStorage.setItem(key, value);
  } catch {
    // Stockage plein : on libère les caches des autres salons, puis on réessaie une fois
    try {
      Object.keys(localStorage)
        .filter((other) => other.startsWith(CACHE_PREFIX) && other !== key)
        .forEach((other) => localStorage.removeItem(other));
      localStorage.setItem(key, value);
    } catch {
      // Cache indisponible : la page fonctionne sans
    }
  }
};

// Date d'un identifiant Discord (les 42 premiers bits comptent les millisecondes depuis 2015)
const dateSnowflake = (id) => {
  try {
    return new Date(Number((BigInt(id) >> 22n) + 1420070400000n));
  } catch {
    return null;
  }
};

const MESSAGE_ERREUR = "Impossible de récupérer les messages de ce salon.";

// Messages d'un salon ou d'un fil : cache du navigateur à l'ouverture, puis l'API ; Rafraîchir relit Discord, Charger
// plus ajoute les messages plus anciens (même fonctionnement que la page d'un journal)
function useMessages(cleCache, lire) {
  const [pour, setPour] = useState(cleCache);
  const [content, setContent] = useState(() => lireCache(cleCache)?.content ?? null);
  const [updatedAt, setUpdatedAt] = useState(() => lireCache(cleCache)?.savedAt ?? null);
  const [fetching, setFetching] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [introuvable, setIntrouvable] = useState(false);

  if (pour !== cleCache) {
    const cached = lireCache(cleCache);
    setPour(cleCache);
    setContent(cached?.content ?? null);
    setUpdatedAt(cached?.savedAt ?? null);
    setFetching(true);
    setError(null);
    setIntrouvable(false);
  }

  // mode : « remplacer », « actualiser » (les plus récents remplacent, les plus anciens chargés restent) ou « ajouter »
  const appliquer = (data, mode, precedent) => {
    const next = data?.content;
    if (!next || next.error) {
      setError(next?.message || MESSAGE_ERREUR);
      return;
    }
    let merged = next;
    if (mode !== "remplacer" && precedent?.messages?.length) {
      const recents = mode === "ajouter" ? precedent.messages : next.messages;
      const anciens = mode === "ajouter" ? next.messages : precedent.messages;
      const connus = new Set(recents.map((message) => String(message.id)));
      const garde = anciens.filter((message) => !connus.has(String(message.id)));
      merged = {
        ...next,
        messages: [...recents, ...garde],
        plus_anciens: mode === "actualiser" && garde.length ? Boolean(precedent.plus_anciens) : Boolean(next.plus_anciens),
      };
    }
    const savedAt = mode === "ajouter" && precedent ? updatedAt : new Date(Date.now() - (Number(next.lu_le) || 0) * 1000).toISOString();
    setContent(merged);
    setUpdatedAt(savedAt);
    setError(null);
    ecrireCache(cleCache, merged, savedAt);
  };

  const echec = (erreur) => {
    if (erreur?.status === 404) {
      setIntrouvable(true);
      return;
    }
    console.error('Error fetching salon content:', erreur);
    setError(MESSAGE_ERREUR);
  };

  useEffect(() => {
    let cancelled = false;
    lire()
      .then((data) => { if (!cancelled) appliquer(data, "remplacer", null); })
      .catch((erreur) => { if (!cancelled) echec(erreur); })
      .finally(() => { if (!cancelled) setFetching(false); });
    return () => { cancelled = true; };
    // Une lecture par salon ou fil ouvert
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cleCache]);

  const rafraichir = () => {
    if (fetching) return;
    setFetching(true);
    const precedent = content;
    lire({ rafraichir: true })
      .then((data) => appliquer(data, "actualiser", precedent))
      .catch(echec)
      .finally(() => setFetching(false));
  };

  const chargerPlus = () => {
    if (loadingMore || fetching || !content) return;
    setLoadingMore(true);
    const precedent = content;
    lire({ skip: precedent.messages?.length ?? 0 })
      .then((data) => appliquer(data, "ajouter", precedent))
      .catch(echec)
      .finally(() => setLoadingMore(false));
  };

  return { content, updatedAt, fetching, loadingMore, error, introuvable, rafraichir, chargerPlus };
}

function EtatLecture({ content, fetching, updatedAt, error, texte = "Actualisation des messages…" }) {
  return (
    <>
      {content ? (
        <div className="flex flex-row items-center gap-2 w-full px-2 text-sm opacity-70">
          {fetching ? (
            <>
              <span className="loading loading-spinner loading-xs"></span>
              <span>{texte}</span>
            </>
          ) : updatedAt ? (
            <span>Mis à jour le {formatDate(updatedAt)} à {formatTime(updatedAt)}</span>
          ) : null}
        </div>
      ) : null}
      {error ? (
        <div role="alert" className="alert alert-warning alert-soft w-full">
          <FontAwesomeIcon icon="fa-solid fa-triangle-exclamation" />
          <span>{content ? `Actualisation impossible : ${error.replace(/\.?$/, '.')} Affichage des derniers messages enregistrés.` : error}</span>
        </div>
      ) : null}
    </>
  );
}

// Messages d'un salon textuel ou d'un fil, avec la colonne des chiffres clés ; signatures : useSignatures (l'auteur
// Discord d'un message peut le signer du nom de l'un de ses personnages) ; lieu : « ce salon », « ce fil »
function FilDeMessages({ lecture, signatures, lieu, vide, aPropos }) {
  const { content, updatedAt, fetching, loadingMore, error, rafraichir, chargerPlus } = lecture;
  const { links, linksByMessage, myDiscordUid, openLink, unlink } = signatures;
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState(readPerPage);

  const messages = useMemo(() => content?.messages || [], [content]);
  const groups = useMemo(() => groupMessages(messages, linksByMessage), [messages, linksByMessage]);
  const totalPages = Math.max(1, Math.ceil(groups.length / perPage));
  const page = Math.min(currentPage, totalPages);
  const pageGroups = groups.slice((page - 1) * perPage, page * perPage);

  const changePage = (value) => {
    setCurrentPage(Math.min(Math.max(value, 1), totalPages));
    document.getElementById('salon-messages')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const changePerPage = (value) => {
    setPerPage(value);
    setCurrentPage(1);
    try {
      localStorage.setItem(PER_PAGE_STORAGE_KEY, String(value));
    } catch {
      // Préférence non enregistrée : sans conséquence
    }
  };

  const authorsCount = new Set(messages.map((message) => message.author?.id)).size;
  const messageIds = new Set(messages.map((message) => String(message.id)));
  const personnagesCount = new Set(links.filter((link) => messageIds.has(String(link.message_id))).map((link) => link.personnage.id)).size;
  const lastGroup = groups[groups.length - 1];
  const lastMessageDate = lastGroup ? formatDateCourte(lastGroup[lastGroup.length - 1].timestamp) : null;
  const waitingFirstContent = fetching && !content;
  const statValue = (value) => waitingFirstContent ? "…" : value;
  const FctMessages = [
    { id: 1, title: "Rafraîchir", icon: "fas fa-rotate-right", class: "bg-base-200 hover:bg-base-300", connected: false, authorisation: true, function: () => { rafraichir(); signatures.rechargerLiens(); } }
  ];

  return (
    <div className="fiche grid grid-cols-1 lg:grid-cols-3 gap-x-10 w-full items-start">
      <div className="lg:col-span-2 flex flex-col gap-2 min-w-0">
        <div id="salon-messages" className="w-full scroll-mt-24">
          <TitleH2 text="Messages" icon="fas fa-comments" fonctions={FctMessages} />
        </div>
        <InvitationDiscord signatures={signatures} lieu={lieu} visible={messages.length > 0} />
        <EtatLecture content={content} fetching={fetching} updatedAt={updatedAt} error={error} />

        {waitingFirstContent ? (
          <div className="flex justify-center items-center py-12 w-full">
            <div className="loading loading-spinner loading-lg"></div>
          </div>
        ) : !content ? null : groups.length === 0 ? (
          <i className="w-full">{vide}</i>
        ) : (
          <>
            {totalPages > 1 ? (
              <div className="flex justify-center w-full">
                <Pagination page={page} totalPages={totalPages} onChange={changePage} />
              </div>
            ) : null}

            {content.plus_anciens && page === 1 ? (
              <div className="flex flex-col sm:flex-row items-center justify-center gap-2 w-full bg-base-200 rounded-2xl p-3 text-sm">
                <span className="opacity-70">Les {messages.length} messages les plus récents sont affichés.</span>
                <button type="button" onClick={chargerPlus} disabled={loadingMore || fetching} className="btn btn-sm btn-ghost bg-base-100">
                  {loadingMore ? <span className="loading loading-spinner loading-xs"></span> : <FontAwesomeIcon icon="fa-solid fa-angles-up" />}
                  Charger plus
                </button>
              </div>
            ) : null}

            <div className="flex flex-col w-full">
              {pageGroups.map((group, index) => (
                <Fragment key={group[0].id}>
                  {index === 0 || dayKey(group[0].timestamp) !== dayKey(pageGroups[index - 1][0].timestamp) ? (
                    <div className="divider my-1 text-sm opacity-70 first-letter:uppercase">{formatDay(group[0].timestamp)}</div>
                  ) : null}
                  <MessageGroup group={group} links={linksByMessage} myDiscordUid={myDiscordUid} onLink={openLink} onUnlink={unlink} />
                </Fragment>
              ))}
            </div>

            <div className="flex flex-row flex-wrap justify-center items-center gap-4 w-full mt-2">
              <label className="flex flex-row items-center gap-2 whitespace-nowrap">
                <span className="text-sm">Groupes par page</span>
                <select value={perPage} onChange={(e) => changePerPage(Number(e.target.value))} className="select select-bordered select-sm bg-base-100 w-20">
                  {PER_PAGE_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
              </label>
              {totalPages > 1 ? <Pagination page={page} totalPages={totalPages} onChange={changePage} /> : null}
            </div>
          </>
        )}
      </div>
      <aside className="flex flex-col gap-2 min-w-0 order-first lg:order-none">
        <div className="flex flex-col gap-2 mt-4 lg:mt-7">
          <div className="grid grid-cols-2 gap-2 bg-base-200 rounded-3xl p-2">
            <Stat icon="fa-solid fa-comments" label={messages.length > 1 ? "Messages" : "Message"} value={statValue(content?.plus_anciens ? `${messages.length}+` : messages.length)} />
            <Stat icon="fa-solid fa-user-pen" label={authorsCount > 1 ? "Auteurs" : "Auteur"} value={statValue(authorsCount)} />
            <Stat icon="fa-solid fa-masks-theater" label={personnagesCount > 1 ? "Personnages" : "Personnage"} value={statValue(personnagesCount)} />
            <Stat icon="fa-solid fa-clock-rotate-left" label="Dernier message" value={statValue(lastMessageDate || "—")} />
          </div>
        </div>
        <TitleH2 text="À propos" icon="fas fa-circle-info" />
        <div className="flex flex-col gap-2 px-1">{aPropos}</div>
      </aside>
      <SignatureModal signatures={signatures} lieu={lieu} />
    </div>
  );
}

function SalonTextuel({ salon }) {
  const lecture = useMessages(salon.cle, (options) => getSalonContent(salon.cle, options));
  const signatures = useSignatures({ cle: salon.cle, cible: { salon: salon.cle }, chargerLiens: () => getPersonnagesOfSalon(salon.cle) });
  return (
    <FilDeMessages
      lecture={lecture}
      signatures={signatures}
      lieu="ce salon"
      vide="Ce salon ne contient encore aucun message."
      aPropos={
        <>
          <p>{salon.description}</p>
          <InfoLine icon="fa-brands fa-discord">Salon du serveur Discord, en lecture seule : on y écrit sur Discord.</InfoLine>
        </>
      }
    />
  );
}

// Un fil du forum : son en-tête porte son nom (connu une fois ses messages lus)
function FilDuForum({ salon, filId, entete }) {
  const lecture = useMessages(`${salon.cle}-${filId}`, (options) => getFilContent(salon.cle, filId, options));
  const signatures = useSignatures({ cle: `${salon.cle}-${filId}`, cible: { salon: salon.cle, fil_id: String(filId) }, chargerLiens: () => getPersonnagesOfSalon(salon.cle, filId) });
  const fil = lecture.content?.fil;
  usePageTitle(fil?.name ?? null);

  if (lecture.introuvable) {
    return (
      <>
        <TitleH1 text="Fil introuvable" icon="fas fa-comments" btn={{ text: `Retour à ${salon.label}`, icon: "fas fa-arrow-left", class: "btn-ghost bg-base-200 hover:bg-base-300", link: `/bibliotheque/salon/${salon.cle}` }} />
        <p>Ce fil n'existe pas dans le forum {salon.label}, ou il a été supprimé.</p>
      </>
    );
  }
  return (
    <>
      {entete({
        surtitre: [`Fil du forum ${salon.label}`, fil?.archived ? "archivé" : null, fil?.locked ? "verrouillé" : null].filter(Boolean).join(" · "),
        titre: fil?.name ?? "Fil de discussion",
        ariane: [{ label: "Bibliothèque", href: "/bibliotheque" }, { label: salon.label, href: `/bibliotheque/salon/${salon.cle}` }, { label: fil?.name ?? "Fil" }],
      })}
      <FilDeMessages
        lecture={lecture}
        signatures={signatures}
        lieu="ce fil"
        vide="Ce fil ne contient encore aucun message."
        aPropos={
          <>
            {fil?.created_at ? <InfoLine icon="fa-solid fa-calendar">Ouvert le {formatDate(fil.created_at)}</InfoLine> : null}
            {fil?.tags?.length ? <InfoLine icon="fa-solid fa-tags">Étiquettes : <strong>{fil.tags.join(", ")}</strong></InfoLine> : null}
            <InfoLine icon="fa-brands fa-discord">Fil du forum {salon.label}, en lecture seule : on y répond sur Discord.</InfoLine>
          </>
        }
      />
    </>
  );
}

// Forum : ses fils, du plus récemment actif au plus ancien, avec une recherche par nom ou étiquette
function ListeDesFils({ salon }) {
  const [content, setContent] = useState(null);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState(null);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [recherche, setRecherche] = useState('');

  // Lecture des fils ; fetching est déjà vrai quand elle commence (ouverture, ou Rafraîchir)
  const lire = (rafraichir = false) => getSalonFils(salon.cle, { rafraichir })
      .then((data) => {
        if (!data?.content || data.content.error) {
          setError(data?.content?.message || "Impossible de récupérer les fils de ce forum.");
          return;
        }
        setContent(data.content);
        setUpdatedAt(new Date(Date.now() - (Number(data.content.lu_le) || 0) * 1000).toISOString());
        setError(null);
      })
      .catch((erreur) => {
        console.error('Error fetching fils:', erreur);
        setError("Impossible de récupérer les fils de ce forum.");
      })
      .finally(() => setFetching(false));

  useEffect(() => {
    lire();
    // Une lecture à l'ouverture du forum
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [salon.cle]);

  const fils = content?.fils || [];
  const query = normalize(recherche.trim());
  const filsFiltres = fils.filter((fil) => correspond(query, [fil.name, ...(fil.tags || [])]));
  const FctFils = [
    { id: 1, title: "Rafraîchir", icon: "fas fa-rotate-right", class: "bg-base-200 hover:bg-base-300", connected: false, authorisation: true, function: () => { if (fetching) return; setFetching(true); lire(true); } }
  ];

  return (
    <div className="flex flex-col gap-2 w-full">
      <TitleH2 text="Fils de discussion" icon="fas fa-comments" fonctions={FctFils} />
      <EtatLecture content={content} fetching={fetching} updatedAt={updatedAt} error={error} texte="Actualisation des fils…" />
      {fetching && !content ? (
        <div className="flex justify-center items-center py-12 w-full">
          <div className="loading loading-spinner loading-lg"></div>
        </div>
      ) : !content ? null : fils.length === 0 ? (
        <EtatVide icon="fa-solid fa-comments" texte="Aucun fil n'a encore été ouvert dans ce forum." aide={salon.description} />
      ) : (
        <>
          <label className="input input-bordered flex items-center gap-2 w-full sm:w-96">
            <FontAwesomeIcon icon="fa-solid fa-magnifying-glass" className="opacity-60" />
            <input type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Nom du fil, étiquette…" aria-label="Rechercher un fil" className="grow" />
          </label>
          {filsFiltres.length === 0 ? (
            <EtatVide icon="fa-solid fa-magnifying-glass" texte="Aucun fil ne correspond à votre recherche." action={{ label: "Effacer la recherche", icon: "fa-solid fa-xmark", onClick: () => setRecherche('') }} />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
              {filsFiltres.map((fil) => {
                const actif = dateSnowflake(fil.last_message_id || fil.id);
                return (
                  <ListCard
                    key={fil.id}
                    href={`/bibliotheque/salon/${salon.cle}/fil/${fil.id}`}
                    icon={fil.archived ? "fa-solid fa-box-archive" : "fa-solid fa-comments"}
                    iconFallback="fa-solid fa-comments"
                    title={fil.name}
                    badges={[
                      ...(fil.tags || []).map((tag) => ({ text: tag, className: "badge-ghost" })),
                      ...(fil.archived ? [{ text: "Archivé", className: "badge-neutral" }] : []),
                      ...(fil.locked ? [{ text: "Verrouillé", className: "badge-warning" }] : []),
                    ]}
                    subtitle={[actif ? `Actif le ${formatDateCourte(actif)}` : null, Number.isFinite(fil.message_count) ? `${fil.message_count} message${fil.message_count > 1 ? "s" : ""}` : null].filter(Boolean).join(" · ") || null}
                  />
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function SalonPage() {
  const { cle, filId } = useParams();
  const [salons, setSalons] = useState(null);

  useEffect(() => {
    let cancelled = false;
    getSalons()
      .then((data) => { if (!cancelled) setSalons(Array.isArray(data) ? data : []); })
      .catch((erreur) => {
        console.error('Error fetching salons:', erreur);
        if (!cancelled) setSalons([]);
      });
    return () => { cancelled = true; };
  }, []);

  const salon = salons?.find((candidat) => candidat.cle === cle && candidat.disponible) ?? null;
  usePageTitle(filId ? null : salon?.label ?? null);
  const { icon, couleur } = salonServeur(cle);
  const btnReturn = { text: 'Retour à la bibliothèque', icon: "fas fa-arrow-left", class: "btn-ghost bg-base-200 hover:bg-base-300", link: '/bibliotheque' };

  const entete = ({ surtitre, titre, ariane }) => (
    <EnTeteFiche
      couleur={couleur}
      embleme={<Medaillon forme="carre" fond={metalSur(couleur)} encre={couleur} icon={icon} iconFallback="fa-brands fa-discord" titre={`Emblème de ${salon.label}`} />}
      surtitre={surtitre}
      titre={titre}
      ariane={ariane}
    />
  );

  return (
    <>
      <Navbar active="bibliotheque" />
      <main className="container mx-auto p-4">
        <div className="flex flex-col items-center justify-center gap-2">
          {salons === null ? (
            <Skeleton />
          ) : !salon || (filId && !salon.forum) ? (
            <>
              <TitleH1 text="Salon introuvable" icon="fa-brands fa-discord" btn={btnReturn} />
              <p>Ce salon n'existe pas ou n'est pas encore relié au site.</p>
            </>
          ) : filId ? (
            <FilDuForum key={filId} salon={salon} filId={filId} entete={entete} />
          ) : (
            <>
              {entete({
                surtitre: salon.forum ? "Forum du serveur Discord" : "Salon du serveur Discord",
                titre: salon.label,
                ariane: [{ label: "Bibliothèque", href: "/bibliotheque" }, { label: salon.label }],
              })}
              {salon.forum ? <ListeDesFils salon={salon} /> : <SalonTextuel salon={salon} />}
            </>
          )}
        </div>
      </main>
    </>
  );
}
