import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { usePageTitle } from "@/utils/pageTitle";
import { useParams, useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

import Navbar from '@/components/layout/Navbar';
import Skeleton from '@/components/ui/Skeleton';
import TitleH1 from '@/components/ui/TitleH1';
import EnTeteFiche from '@/components/ui/EnTeteFiche';
import Medaillon from '@/components/ui/Medaillon';
import SommaireFiche from '@/components/ui/SommaireFiche';
import TitleH2 from '@/components/ui/TitleH2';
import Stat from '@/components/ui/Stat';
import InfoLine from '@/components/ui/InfoLine';
import MarkdownTextEditor from '@/components/ui/MarkdownTextEditor';
import DynamicModal from '@/components/modals/DynamicModal';
import LivreLiensSection from '@/components/bibliotheque/LivreLiensSection';
import CoauteursSection from '@/components/bibliotheque/CoauteursSection';
import { MessageGroup, Pagination } from '@/components/bibliotheque/MessagesDiscord';
import { InvitationDiscord, SignatureModal } from '@/components/bibliotheque/SignaturePersonnage';
import { useSignatures } from '@/utils/signaturesPersonnages';
import { PER_PAGE_OPTIONS, PER_PAGE_STORAGE_KEY, dayKey, formatDate, formatDateCourte, formatDay, formatTime, groupMessages, readPerPage } from '@/utils/messagesDiscord';

import { getSessionUser } from '@/services/session';
import { showModal } from '@/utils/showModal';
import { couleurFiche, metalSur } from '@/utils/couleurFiche';
import { journalModal } from '@/config/modals/journal';
import { categorieJournal } from '@/config/journaux';
import { dateRp } from '@/config/chroniques';
import { VISIBILITES_ECRITS, visibiliteEcrit } from '@/config/ecrits';
import { isModerateur } from '@/utils/conflits';
import { CitationModal } from '@/components/chroniques/Citations';
import { selectionDans, useCitations } from '@/utils/citations';
import {
  getCoauteurs,
  getJournalById,
  getJournalContentById,
  getPersonnagesOfJournal
} from "@/services/api"

// Cache local des messages : affichage immédiat à l'ouverture, puis actualisation en arrière-plan
const CACHE_PREFIX = 'journal-content-';

const readCache = (journalId) => {
  try {
    const cached = JSON.parse(localStorage.getItem(`${CACHE_PREFIX}${journalId}`));
    return cached?.content?.messages ? cached : null;
  } catch {
    return null;
  }
};

const writeCache = (journalId, content, savedAt) => {
  const key = `${CACHE_PREFIX}${journalId}`;
  const value = JSON.stringify({ savedAt, content });
  try {
    localStorage.setItem(key, value);
  } catch {
    // Stockage plein : on libère les caches des autres journaux, puis on réessaie une fois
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

export default function JournalDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [journal, setJournal] = useState(null);
  const [loading, setLoading] = useState(true);
  // Droits : auteur ou administrateur (tout), co-auteur (modifier et lier, pas supprimer ni choisir les co-auteurs) ;
  // mêmes règles que l'API (crud._check_journal_rights, services/coauteurs.py)
  const [coauteur, setCoauteur] = useState(false);
  const user = getSessionUser();
  const estAuteur = Boolean(journal && user && (user.is_admin || (journal.user_id != null && journal.user_id === user.id)));
  const auth = estAuteur || coauteur;
  const modaleJournal = useMemo(() => ({ ...journalModal, is_activate: { ...journalModal.is_activate, delete: estAuteur } }), [estAuteur]);
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState(readPerPage);

  // content : derniers messages valides (cache puis API) ; ils restent affichés pendant une actualisation
  const [contentFor, setContentFor] = useState(id);
  const [content, setContent] = useState(() => readCache(id)?.content ?? null);
  const [updatedAt, setUpdatedAt] = useState(() => readCache(id)?.savedAt ?? null);
  const [fetching, setFetching] = useState(true);
  const [contentError, setContentError] = useState(null);

  // Personnages : associations du journal, compte Discord et personnages de l'utilisateur connecté
  const signatures = useSignatures({ cle: id, cible: { journal_id: Number(id) }, chargerLiens: () => getPersonnagesOfJournal(id) });
  const { links, linksByMessage, myDiscordUid, openLink, unlink } = signatures;

  // Changement de journal sans démontage de la page : on repart de son cache
  if (contentFor !== id) {
    const cached = readCache(id);
    setContentFor(id);
    setContent(cached?.content ?? null);
    setUpdatedAt(cached?.savedAt ?? null);
    setFetching(true);
    setContentError(null);
    setCurrentPage(1);
  }

  // mode : « remplacer » (ouverture), « actualiser » (Rafraîchir : les plus récents remplacent, les plus anciens déjà
  // chargés restent) ou « ajouter » (Charger plus : messages plus anciens à la suite)
  const applyContent = (journalId, data, mode = "remplacer", precedent = null) => {
    const next = data?.content;
    if (next && !next.error) {
      let merged = next;
      if (mode !== "remplacer" && precedent?.messages?.length) {
        const recents = mode === "ajouter" ? precedent.messages : next.messages;
        const anciens = mode === "ajouter" ? next.messages : precedent.messages;
        const connus = new Set(recents.map((message) => String(message.id)));
        const garde = anciens.filter((message) => !connus.has(String(message.id)));
        merged = {
          ...next,
          messages: [...recents, ...garde],
          // Après Rafraîchir, des messages plus anciens déjà chargés : la suite est celle qu'on connaissait
          plus_anciens: mode === "actualiser" && garde.length ? Boolean(precedent.plus_anciens) : Boolean(next.plus_anciens),
        };
      }
      // Date de la lecture sur Discord (l'API garde les messages quelques minutes)
      const savedAt = mode === "ajouter" && precedent ? updatedAt : new Date(Date.now() - (Number(next.lu_le) || 0) * 1000).toISOString();
      setContent(merged);
      setUpdatedAt(savedAt);
      setContentError(null);
      writeCache(journalId, merged, savedAt);
    } else {
      setContentError(next?.message || "Impossible de récupérer les messages de ce journal.");
    }
  };

  const failContent = (error) => {
    console.error('Error fetching journal content:', error);
    setContentError("Impossible de récupérer les messages de ce journal.");
  };

  usePageTitle(journal?.is_public === false && !auth ? null : journal?.title);

  useEffect(() => {
    let cancelled = false;

    getJournalById(id)
      .then((data) => {
        if (cancelled) return;
        setJournal(data.journal ?? null);
      })
      .catch((error) => {
        console.error('Error fetching journal:', error);
        if (!cancelled) setJournal(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    // Un co-auteur voit aussi le journal privé (la section des co-auteurs n'est pas affichée tant qu'il est masqué)
    getCoauteurs('journal', id)
      .then((liste) => {
        const moi = getSessionUser();
        if (!cancelled) setCoauteur(Boolean(moi && Array.isArray(liste) && liste.some((c) => c.user_id === moi.id)));
      })
      .catch(() => { if (!cancelled) setCoauteur(false); });

    getJournalContentById(id)
      .then((data) => {
        if (!cancelled) applyContent(id, data);
      })
      .catch((error) => {
        if (!cancelled) failContent(error);
      })
      .finally(() => {
        if (!cancelled) setFetching(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  // Rafraîchir : l'API relit le salon Discord au lieu de servir les messages qu'elle garde
  const reloadContent = () => {
    if (fetching) return;
    setFetching(true);
    const precedent = content;
    getJournalContentById(id, { rafraichir: true })
      .then((data) => applyContent(id, data, "actualiser", precedent))
      .catch(failContent)
      .finally(() => setFetching(false));
    signatures.rechargerLiens();
  };

  // Charger plus : les messages plus anciens que ceux déjà affichés
  const [loadingMore, setLoadingMore] = useState(false);
  const loadMore = () => {
    if (loadingMore || fetching || !content) return;
    setLoadingMore(true);
    const precedent = content;
    getJournalContentById(id, { skip: precedent.messages?.length ?? 0 })
      .then((data) => applyContent(id, data, "ajouter", precedent))
      .catch(failContent)
      .finally(() => setLoadingMore(false));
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

  const messages = useMemo(() => content?.messages || [], [content]);
  // Du plus récent au plus ancien : groupes les plus récents en première page (chaque groupe, une suite de messages
  // d'un même auteur, garde l'ordre où ils ont été écrits) ; « Charger plus » complète la fin de la liste
  const groups = useMemo(() => groupMessages(messages, linksByMessage).reverse(), [messages, linksByMessage]);
  const totalPages = Math.max(1, Math.ceil(groups.length / perPage));
  const page = Math.min(currentPage, totalPages);
  const pageGroups = groups.slice((page - 1) * perPage, page * perPage);

  const changePage = (value) => {
    setCurrentPage(Math.min(Math.max(value, 1), totalPages));
    document.getElementById('journal-messages')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Citations des chroniques : mentions sous les messages cités ; les modérateurs RP citent un message (un journal
  // « Monde » propose d'en faire un nouveau fait marquant)
  const moderateur = isModerateur(user);
  const monde = journal?.categorie === 'monde';
  const { parCle: citationsParMessage, recharger: rechargerCitations } = useCitations('journal', journal ? id : null);
  const [citation, setCitation] = useState(null);
  const citer = (message, element) => setCitation((prev) => ({
    support: 'journal', ecrit: journal, message_id: String(message.id), titre: `message de ${message.author?.name || 'auteur inconnu'}`,
    extrait: selectionDans(element) || (message.content || '').slice(0, 1500), nouveau: monde, n: (prev?.n ?? 0) + 1,
  }));

  // Lien vers un message (#message-123, depuis une citation des chroniques) : ouvrir la page qui le contient, une fois
  const ancreMessage = useRef(null);
  useEffect(() => {
    const ancre = /^#message-(\d+)$/.exec(window.location.hash);
    if (!ancre || ancreMessage.current === ancre[1] || !groups.length) return;
    const index = groups.findIndex((group) => group.some((message) => String(message.id) === ancre[1]));
    if (index < 0) return;
    ancreMessage.current = ancre[1];
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCurrentPage(Math.floor(index / perPage) + 1);
    requestAnimationFrame(() => {
      const cible = document.getElementById(`message-${ancre[1]}`);
      cible?.scrollIntoView({ block: 'center' });
      cible?.classList.add('bg-warning/10');
    });
  }, [groups, perPage]);

  const authorsCount = new Set(messages.map((message) => message.author?.id)).size;
  const messageIds = new Set(messages.map((message) => String(message.id)));
  const personnagesCount = new Set(links.filter((link) => messageIds.has(String(link.message_id))).map((link) => link.personnage.id)).size;
  const lastGroup = groups[0];
  const lastMessageDate = lastGroup ? formatDateCourte(lastGroup[lastGroup.length - 1].timestamp) : null;
  // Date de publication dans le RP : « 12 mars de l'an 3 »
  const published = journal?.published_date ? dateRp(String(journal.published_date).slice(0, 10)) : null;
  // Un journal privé n'est visible que par son auteur et les administrateurs (auth)
  const hidden = journal?.is_public === false && !auth;

  const couleur = couleurFiche(journal?.cover_color, journal?.id);
  const btnReturn = { text: 'Retour à la bibliothèque', icon: "fas fa-arrow-left", class: "btn-ghost bg-base-200 hover:bg-base-300", link: '/bibliotheque' };

  const FctModify = [
    { id: 0, title: 'Modifier', icon: "fas fa-pen", class: "bg-base-200 hover:bg-base-300", connected: true, authorisation: auth, function: () => showModal(modaleJournal, "edit") }
  ];

  const FctMessages = [
    { id: 1, title: "Rafraîchir", icon: "fas fa-rotate-right", class: "bg-base-200 hover:bg-base-300", connected: false, authorisation: true, function: reloadContent }
  ];

  // Premier chargement sans cache : rien à afficher en attendant l'API
  const waitingFirstContent = fetching && !content;
  const statValue = (value) => waitingFirstContent ? "…" : value;

  const BodyHTML = journal ? (
    <>
      {/* En-tête dans la couleur de la couverture du journal, avec son icône */}
      <EnTeteFiche
        couleur={couleur}
        embleme={<Medaillon forme="carre" fond={metalSur(couleur)} encre={couleur} icon={journal.cover_icon || "fa-solid fa-newspaper"} iconFallback="fa-solid fa-newspaper" titre={`Emblème de ${journal.title}`} />}
        surtitre={[categorieJournal(journal.categorie).label, `Journal ${VISIBILITES_ECRITS[visibiliteEcrit(journal)].label.toLowerCase()}`, published ? `publié le ${published}` : null].filter(Boolean).join(" · ")}
        titre={journal.title}
        infos={
          <>
            <InfoLine icon="fa-solid fa-feather">
              {journal.author ? <>Rédigé par <strong>{journal.author}</strong></> : "Auteur inconnu"}
            </InfoLine>
          </>
        }
        fonctions={FctModify}
        ariane={[{ label: "Bibliothèque", href: "/bibliotheque" }, { label: journal.title }]}
      />
      <SommaireFiche />

      {/* Corps en deux colonnes (charte « Chancellerie ») : le contenu à gauche, les chiffres clés et les informations
          courtes à droite. Sur téléphone, la colonne de droite passe au-dessus du contenu. */}
      <div className="fiche grid grid-cols-1 lg:grid-cols-3 gap-x-10 w-full items-start">
        <div className="lg:col-span-2 flex flex-col gap-2 min-w-0">
          <div id="journal-messages" className="w-full scroll-mt-24">
            <TitleH2 text="Messages" icon="fas fa-comments" fonctions={FctMessages} />
          </div>

          <InvitationDiscord signatures={signatures} lieu="ce journal" visible={messages.length > 0} />

          {content ? (
            <div className="flex flex-row items-center gap-2 w-full px-2 text-sm opacity-70">
              {fetching ? (
                <>
                  <span className="loading loading-spinner loading-xs"></span>
                  <span>Actualisation des messages…</span>
                </>
              ) : updatedAt ? (
                <span>Mis à jour le {formatDate(updatedAt)} à {formatTime(updatedAt)}</span>
              ) : null}
            </div>
          ) : null}

          {contentError ? (
            <div role="alert" className="alert alert-warning alert-soft w-full">
              <FontAwesomeIcon icon="fa-solid fa-triangle-exclamation" />
              <span>{content ? `Actualisation impossible : ${contentError.replace(/\.?$/, '.')} Affichage des derniers messages enregistrés.` : contentError}</span>
            </div>
          ) : null}

          {waitingFirstContent ? (
            <div className="flex justify-center items-center py-12 w-full">
              <div className="loading loading-spinner loading-lg"></div>
            </div>
          ) : !content ? null : groups.length === 0 ? (
            <i className="w-full">Ce journal ne contient encore aucun message.</i>
          ) : (
            <>
              {totalPages > 1 ? (
                <div className="flex justify-center w-full">
                  <Pagination page={page} totalPages={totalPages} onChange={changePage} />
                </div>
              ) : null}

              <div className="flex flex-col w-full">
                {pageGroups.map((group, index) => (
                  <Fragment key={group[0].id}>
                    {index === 0 || dayKey(group[0].timestamp) !== dayKey(pageGroups[index - 1][0].timestamp) ? (
                      <div className="divider my-1 text-sm opacity-70 first-letter:uppercase">{formatDay(group[0].timestamp)}</div>
                    ) : null}
                    <MessageGroup group={group} links={linksByMessage} myDiscordUid={myDiscordUid} onLink={openLink} onUnlink={unlink} citations={citationsParMessage} onCiter={moderateur ? citer : null} monde={monde} />
                  </Fragment>
                ))}
              </div>

              {/* Les plus anciens en dernière page : le bouton ajoute les messages antérieurs à la suite */}
              {content.plus_anciens && page === totalPages ? (
                <div className="flex flex-col sm:flex-row items-center justify-center gap-2 w-full bg-base-200 rounded-2xl p-3 text-sm">
                  <span className="opacity-70">Les {messages.length} messages les plus récents sont affichés.</span>
                  <button type="button" onClick={loadMore} disabled={loadingMore || fetching} className="btn btn-sm btn-ghost bg-base-100">
                    {loadingMore ? <span className="loading loading-spinner loading-xs"></span> : <FontAwesomeIcon icon="fa-solid fa-angles-down" />}
                    Charger plus
                  </button>
                </div>
              ) : null}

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
          <div className="flex flex-col gap-2 px-1">
            <MarkdownTextEditor value={journal.description || 'Aucune description'} />
            <InfoLine icon="fa-solid fa-feather">
              {journal.author ? <>Rédigé par <strong>{journal.author}</strong></> : "Auteur inconnu"}
            </InfoLine>
            {published ? <InfoLine icon="fa-solid fa-calendar">Publié le {published}</InfoLine> : null}
            {visibiliteEcrit(journal) !== 'public' ? (
              <InfoLine icon={VISIBILITES_ECRITS[visibiliteEcrit(journal)].icon}>
                {visibiliteEcrit(journal) === 'prive' ? "Privé : seuls ceux qui gèrent le journal le lisent" : journal.acces?.reserve_a?.length ? (
                  <span>Réservé aux membres de : {journal.acces.reserve_a.map((entite, i) => (
                    <span key={`${entite.type}-${entite.id}`}>{i ? ', ' : ''}<a className="link font-semibold" href={`/${entite.type}/${entite.id}`}>{entite.title}</a></span>
                  ))}</span>
                ) : "Réservé : liez le journal à une civilisation ou à une religion pour que ses membres le lisent"}
              </InfoLine>
            ) : null}
            <InfoLine icon={categorieJournal(journal.categorie).icon}>Catégorie : <strong>{categorieJournal(journal.categorie).label}</strong></InfoLine>
            {journal.uid ? <InfoLine icon="fa-brands fa-discord">{journal.salon_cree === false ? "Alimenté par un salon Discord existant, lié au site" : "Alimenté par un salon Discord"}</InfoLine> : null}
            <CoauteursSection ecrit={journal} support="journal" gestion={estAuteur} onCoauteurs={(liste) => setCoauteur(Boolean(user && liste.some((c) => c.user_id === user.id)))} />
            <LivreLiensSection ecrit={journal} support="journal" auth={auth} />
          </div>
        </aside>
      </div>
    </>
  ) : null;

  return (
    <>
      <Navbar active="bibliotheque" />
      <main className="container mx-auto p-4">
        <div className="flex flex-col items-center justify-center gap-2">
          {loading ? (
            <Skeleton />
          ) : !journal || hidden ? (
            <>
              <TitleH1 text="Journal introuvable" icon="fas fa-newspaper" btn={btnReturn} />
              <p>Ce journal n'existe pas ou n'est plus disponible.</p>
            </>
          ) : BodyHTML}

          <DynamicModal config={modaleJournal} mode="edit" onSubmit={(data) => { if (data.journal) setJournal(data.journal); }} onDelete={() => navigate('/bibliotheque')} />

          <SignatureModal signatures={signatures} lieu="ce journal" />
          {moderateur ? <CitationModal cible={citation} onCite={rechargerCitations} /> : null}
        </div>
      </main>
    </>
  );
}
