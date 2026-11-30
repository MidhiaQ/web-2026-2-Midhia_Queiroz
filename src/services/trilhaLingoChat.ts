import { getCognitoIdToken } from './cognitoAuth'

export interface ChatApiResponse {
    message: string;
    userId: string;
    historyLength?: number;
}

const CHATBOT_ENDPOINT = import.meta.env.VITE_CHAT_API_URL ||
    'https://chat.midhia.mestre.web.ufersa.dev.br/chatbot'

export async function enviarMensagemTutor(
    userId: string,
    chat: string
): Promise<ChatApiResponse> {
    const idToken = await getCognitoIdToken()
    const response = await fetch(CHATBOT_ENDPOINT, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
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
