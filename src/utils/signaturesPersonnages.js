import { useEffect, useMemo, useState } from 'react';
import { alerte } from '@/utils/alerte';

import { apiRequest, getLinkedPlatforms } from '@/services/api';
import { getSessionUser } from '@/services/session';
import { runAction } from '@/utils/conflits';
import { showModalID } from '@/utils/showModal';
import { personnagesChoisissables } from '@/utils/personnages';

// ===== Messages Discord signés par un personnage =====
// Dans un journal ou un salon du serveur lu par la bibliothèque, l'auteur Discord d'un message (compte Discord lié) peut
// le signer du nom de l'un de ses personnages (Shard-API services/crud_personnages.link_message).
// cible : où est le message, envoyé à l'API ({ journal_id } ou { salon, fil_id }) ; cle : change avec la cible ;
// chargerLiens : () => Promise des associations [{ id, message_id, personnage }] de cette cible.

export const SIGNATURE_MODAL_ID = 'signature-personnage-modal';

export function useSignatures({ cle, cible, chargerLiens }) {
  const userId = getSessionUser()?.id;
  const [pour, setPour] = useState(cle);
  const [links, setLinks] = useState([]);
  const [linksKey, setLinksKey] = useState(0);
  const [myDiscordUid, setMyDiscordUid] = useState(null);
  const [platformsChecked, setPlatformsChecked] = useState(false);
  const [myPersonnages, setMyPersonnages] = useState([]);
  const [linkRequest, setLinkRequest] = useState(null);

  // Autre journal ou salon sans démontage de la page : ses associations repartent de zéro
  if (pour !== cle) {
    setPour(cle);
    setLinks([]);
  }

  useEffect(() => {
    let cancelled = false;
    chargerLiens()
      .then((list) => {
        if (!cancelled) setLinks(Array.isArray(list) ? list : []);
      })
      .catch((error) => console.error('Error fetching personnages of messages:', error));
    return () => {
      cancelled = true;
    };
    // Relues pour chaque cible, et après chaque signature
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle, linksKey]);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    getLinkedPlatforms()
      .then((list) => {
        if (!cancelled) setMyDiscordUid((Array.isArray(list) ? list : []).find((platform) => platform.platform === "discord")?.uid ?? null);
      })
      .catch((error) => console.error('Error fetching linked platforms:', error))
      .finally(() => {
        if (!cancelled) setPlatformsChecked(true);
      });
    // Ses personnages ; tous ceux du site pour un administrateur
    personnagesChoisissables(getSessionUser())
      .then((list) => {
        if (!cancelled) setMyPersonnages(list);
      })
      .catch((error) => console.error('Error fetching my personnages:', error));
    return () => {
      cancelled = true;
    };
  }, [userId]);

  // La modale est recréée pour chaque message (valeurs initiales) : on l'ouvre une fois montée
  useEffect(() => {
    if (linkRequest) showModalID(SIGNATURE_MODAL_ID);
  }, [linkRequest]);

  const openLink = (message, link) => {
    setLinkRequest((prev) => ({ message, link, count: (prev?.count ?? 0) + 1 }));
  };

  const submitLink = async (values) => {
    const data = await apiRequest("POST", "/personnages/messages", {
      ...cible,
      message_id: String(linkRequest.message.id),
      personnage_id: Number(values.personnage_id),
    });
    alerte({ icon: "success", title: "Message signé", text: data?.text ?? "Le message est associé à votre personnage." });
    setLinksKey((key) => key + 1);
  };

  const unlink = async (link) => {
    const result = await runAction(() => apiRequest("DELETE", `/personnages/messages/${link.id}`), {
      confirm: { title: "Dissocier ce message ?", text: `Il ne sera plus signé par ${link.personnage.name}.`, button: "Dissocier" },
    });
    if (result) setLinksKey((key) => key + 1);
  };

  const linksByMessage = useMemo(() => new Map(links.map((link) => [String(link.message_id), link])), [links]);

  return {
    userId, links, linksByMessage, myDiscordUid, platformsChecked, myPersonnages, linkRequest,
    openLink, submitLink, unlink, rechargerLiens: () => setLinksKey((key) => key + 1),
  };
}
