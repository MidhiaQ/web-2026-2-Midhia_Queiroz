export interface ChatApiResponse {
    message: string;
    userId: string;
    historyLength?: number;
}

const CHATBOT_ENDPOINT =
    "https://chat.midhia.mestre.web.ufersa.dev.br/proxy/chatbot";

export async function enviarMensagemTutor(
    userId: string,
    chat: string
): Promise<ChatApiResponse> {
    const response = await fetch(CHATBOT_ENDPOINT, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            userId: userId.trim() || "midhia.elias@alunos.ufersa.edu.br",
            chat: chat.trim(),
        }),
    });

    const data = (await response.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
        userId?: string;
        historyLength?: number;
    };

    if (!response.ok) {
        throw new Error(
            data.message || data.error || `Erro HTTP ${response.status} ao consultar o tutor.`
        );
    }

    return {
        message: data.message ?? "Sem resposta do tutor no momento.",
        userId: data.userId ?? userId,
        historyLength: data.historyLength,
    };
}