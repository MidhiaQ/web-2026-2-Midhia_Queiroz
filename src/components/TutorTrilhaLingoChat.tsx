import React, { useState, useRef, useEffect } from 'react'
import { Bot, Clock, MessageSquare, Send, Sparkles, X } from 'lucide-react'
import { enviarMensagemTutor } from '../services/trilhaLingoChat'

interface MensagemItem {
    id: string
    autor: 'aluno' | 'tutor'
    texto: string
}

interface TutorTrilhaLingoChatProps {
    userId: string
    nomeAluno?: string
}

export const TutorTrilhaLingoChat: React.FC<TutorTrilhaLingoChatProps> = ({
    userId,
    nomeAluno = 'Midhiã',
}) => {
    const [aberto, setAberto] = useState(false)
    const [mensagens, setMensagens] = useState<MensagemItem[]>([
        {
            id: 'boas-vindas',
            autor: 'tutor',
            texto: `Olá, ${nomeAluno}! Sou o tutor de estudos da TrilhaLingo. Posso tirar dúvidas dos módulos, explicar conceitos ou consultar a hora oficial do Brasil. Como posso ajudar hoje?`,
        },
    ])
    const [entrada, setEntrada] = useState('')
    const [enviando, setEnviando] = useState(false)
    const [erro, setErro] = useState<string | null>(null)
    const listaRef = useRef<HTMLDivElement | null>(null)
    const inputRef = useRef<HTMLInputElement | null>(null)

    useEffect(() => {
        if (aberto && listaRef.current) {
            listaRef.current.scrollTop = listaRef.current.scrollHeight
        }
    }, [mensagens, enviando, aberto])

    useEffect(() => {
        if (aberto) {
            setTimeout(() => inputRef.current?.focus(), 50)
        }
    }, [aberto])

    async function handleEnviar(textoCustomizado?: string) {
        const conteudo = (textoCustomizado ?? entrada).trim()
        if (!conteudo || enviando) return

        setErro(null)
        if (!textoCustomizado) {
            setEntrada('')
        }

        setMensagens((prev) => [
            ...prev,
            { id: `${Date.now()}-aluno`, autor: 'aluno', texto: conteudo },
        ])
        setEnviando(true)

        try {
            const resposta = await enviarMensagemTutor(userId, conteudo)
            setMensagens((prev) => [
                ...prev,
                { id: `${Date.now()}-tutor`, autor: 'tutor', texto: resposta.message },
            ])
        } catch (err) {
            setErro(
                err instanceof Error
                    ? err.message
                    : 'Não foi possível obter resposta do tutor no momento.'
            )
        } finally {
            setEnviando(false)
        }
    }

    function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            void handleEnviar()
        }
    }

    return (
        <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-3">
            {/* Janela de chat aberta ao lado/acima do ícone */}
            {aberto && (
                <section
                    aria-label="Tutor TrilhaLingo"
                    className="w-[calc(100vw-3rem)] sm:w-[410px] rounded-3xl border border-purple-500/30 bg-gradient-to-br from-slate-900 via-slate-900/95 to-purple-950/50 p-4 sm:p-5 shadow-2xl shadow-black/70 backdrop-blur-md space-y-4 animate-in fade-in slide-in-from-bottom-3 duration-200"
                >
                    {/* Cabeçalho */}
                    <div className="flex items-start justify-between gap-3 border-b border-slate-800/90 pb-3">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-2xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-300 shrink-0">
                                <Bot className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                    <h2 className="text-sm sm:text-base font-black tracking-tight text-white">
                                        Tutor IA TrilhaLingo
                                    </h2>
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-purple-500/10 text-purple-300 border border-purple-500/25">
                                        <Sparkles className="w-2.5 h-2.5" />
                                        Online
                                    </span>
                                </div>
                                <p className="text-[11px] text-slate-400 truncate">{userId}</p>
                            </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                            <button
                                type="button"
                                disabled={enviando}
                                onClick={() => void handleEnviar('Que horas são agora no Brasil?')}
                                title="Consultar hora oficial do Brasil (UTC-3)"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-slate-950/80 hover:bg-slate-800 text-purple-200 border border-purple-500/25 hover:border-purple-400/40 transition-colors cursor-pointer disabled:opacity-50"
                            >
                                <Clock className="w-3 h-3 text-purple-400" />
                                <span>UTC-3</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setAberto(false)}
                                aria-label="Fechar chat do tutor"
                                className="p-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800 transition-colors cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    </div>

                    {/* Histórico de mensagens */}
                    <div
                        ref={listaRef}
                        className="flex flex-col gap-2.5 h-80 overflow-y-auto rounded-2xl bg-slate-950/80 border border-slate-800/90 p-3.5"
                    >
                        {mensagens.map((msg) => {
                            const isAluno = msg.autor === 'aluno'
                            return (
                                <div
                                    key={msg.id}
                                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${isAluno
                                            ? 'self-end bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-medium shadow-md shadow-purple-950/50'
                                            : 'self-start bg-slate-900 text-slate-100 border border-slate-800'
                                        }`}
                                >
                                    {msg.texto}
                                </div>
                            )
                        })}

                        {enviando && (
                            <div className="self-start inline-flex items-center gap-2 rounded-2xl px-3.5 py-2 text-xs font-medium bg-slate-900/90 text-purple-300 border border-purple-500/20">
                                <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
                                <span>Tutor pensando...</span>
                            </div>
                        )}
                    </div>

                    {/* Erro */}
                    {erro && (
                        <div
                            role="alert"
                            className="rounded-2xl bg-rose-500/15 border border-rose-500/35 px-3.5 py-2 text-xs font-semibold text-rose-300"
                        >
                            {erro}
                        </div>
                    )}

                    {/* Campo de entrada */}
                    <div className="flex items-center gap-2">
                        <input
                            ref={inputRef}
                            type="text"
                            value={entrada}
                            disabled={enviando}
                            onChange={(e) => setEntrada(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder="Digite sua mensagem..."
                            style={{ backgroundColor: '#020617', color: '#f1f5f9' }}
                            className="flex-1 min-w-0 rounded-2xl bg-slate-950 border border-slate-800 focus:border-purple-500 focus:outline-none px-3.5 py-2.5 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 disabled:opacity-60 transition-colors"
                        />
                        <button
                            type="button"
                            disabled={enviando || !entrada.trim()}
                            onClick={() => void handleEnviar()}
                            aria-label="Enviar mensagem"
                            className="inline-flex items-center justify-center rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold p-2.5 sm:px-4 sm:py-2.5 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-lg shadow-purple-950/50 shrink-0"
                        >
                            <Send className="w-4 h-4" />
                        </button>
                    </div>
                </section>
            )}

            {/* Botão flutuante com ícone de chat */}
            <button
                type="button"
                onClick={() => setAberto((prev) => !prev)}
                aria-expanded={aberto}
                aria-label={aberto ? 'Minimizar Tutor TrilhaLingo' : 'Abrir Tutor TrilhaLingo'}
                className="inline-flex items-center gap-2.5 rounded-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs sm:text-sm px-4 py-3.5 shadow-xl shadow-purple-950/70 border border-purple-400/30 transition-all cursor-pointer hover:scale-105 active:scale-95"
            >
                {aberto ? (
                    <>
                        <X className="w-5 h-5" />
                        <span>Fechar Chat</span>
                    </>
                ) : (
                    <>
                        <MessageSquare className="w-5 h-5" />
                        <span>Tutor IA</span>
                    </>
                )}
            </button>
        </div>
    )
}