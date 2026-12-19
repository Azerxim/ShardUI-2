import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { alerte } from "@/utils/alerte";

import DynamicModal from '@/components/modals/DynamicModal';
import MarkdownTextEditor from '@/components/ui/MarkdownTextEditor';
import { showModal } from '@/utils/showModal';
import { livreContentLocalModal } from '@/config/modals/livre-content-local';
import { getApiURL } from "@/services/api";
import { describeApiError } from "@/utils/apiError";
import { alerteErreur } from "@/utils/alerteErreur";
import { BoutonCiter, MentionsChroniques } from '@/components/chroniques/Citations';

// Chapitre d'un livre : titre numéroté et contenu Markdown, modifiable directement par les ayants droit.
// citations : faits des chroniques qui citent ce chapitre ; onCiter (modérateurs RP) : citer ce chapitre.
// updateLivreContent reçoit { content: chapitre } (même format que la réponse de l'API), deleteLivreContent le chapitre.
export default function LivreChapitre({ content, index = 0, authorisation = false, citations = [], onCiter = null, updateLivreContent = () => { }, deleteLivreContent = () => { } }) {
    const saveContent = async (chapitre) => {
        const config = livreContentLocalModal;
        const api = config.api.update;
        try {
            const response = await fetch(api.url.replace("$local-id", chapitre.id).replace("$apiURL", getApiURL()), {
                method: api.method,
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${localStorage.getItem("token")}`,
                },
                body: JSON.stringify(chapitre),
            });
            if (!response.ok) {
                alerte({ icon: "error", title: "Enregistrement impossible", text: `${config.error.edit} ${await describeApiError(response)}` });
            }
        } catch (error) {
            alerteErreur("Enregistrement impossible", error);
        }
    };

    const updateContent = (newContent) => {
        const chapitre = { ...content, content: newContent };
        updateLivreContent({ content: chapitre });
        saveContent(chapitre);
    };

    return (
        <section id={`chapitre-${content.id ?? index}`} className="flex flex-col gap-3 w-full bg-base-200 p-4 sm:p-6 rounded-3xl scroll-mt-24">
            <div className="flex flex-row items-start gap-3">
                <span className="flex items-center justify-center w-9 h-9 rounded-full bg-base-300 font-bold tabular-nums shrink-0">
                    {index + 1}
                </span>
                <h2 className="flex-1 min-w-0 text-xl font-bold break-words pt-1">{content.chapitre}</h2>
                {authorisation ? (
                    <button
                        type="button"
                        className="btn btn-sm btn-ghost btn-circle tooltip tooltip-left"
                        data-tip="Modifier ce chapitre"
                        onClick={() => showModal(livreContentLocalModal, "edit", { id: content.id })}
                    >
                        <FontAwesomeIcon icon="fa-solid fa-pen" />
                    </button>
                ) : null}
            </div>

            <MarkdownTextEditor value={content.content} authorisation={authorisation} onChange={updateContent} />

            {citations.length || onCiter ? (
                <div className="flex flex-wrap items-center gap-2 justify-between">
                    <MentionsChroniques citations={citations} />
                    {onCiter ? <BoutonCiter onClick={(e) => onCiter(content, e.currentTarget.closest('section'))} /> : null}
                </div>
            ) : null}

            {authorisation ? (
                <DynamicModal
                    config={livreContentLocalModal}
                    local={{ id: content.id }}
                    mode="edit"
                    onSubmit={updateLivreContent}
                    onDelete={() => deleteLivreContent(content)}
                />
            ) : null}
        </section>
    );
}
