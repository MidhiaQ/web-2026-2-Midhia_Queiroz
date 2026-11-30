import React, { useEffect, useRef, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { AlertCircle, ArrowRight, Brain, LoaderCircle, ShieldCheck } from 'lucide-react'
import { useAuth } from '../context/useAuth'
import { completeCognitoLogin, consumeRequestedRole, startCognitoLogin, userFromCognitoIdToken } from '../services/cognitoAuth'
import type { Role } from '../types/trilha'

export const LoginPage: React.FC = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const { loginWithCognito, isAuthenticated, user } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const callbackHandled = useRef(false)
  const stateMessage = (location.state as { message?: string } | null)?.message

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(user.role === 'DOCENTE' ? '/admin' : '/aluno', { replace: true })
    }
  }, [isAuthenticated, user, navigate])

  useEffect(() => {
    if (callbackHandled.current) return
    callbackHandled.current = true

    const params = new URLSearchParams(window.location.search)
    if (!params.has('code') && !params.has('error')) return

    setLoading(true)
    void completeCognitoLogin()
      .then((idToken) => {
        if (!idToken) return
        const requestedRole = consumeRequestedRole()
        const authenticatedUser = userFromCognitoIdToken(idToken)
        loginWithCognito(idToken)
        window.history.replaceState({}, document.title, window.location.pathname)
        if (requestedRole === 'DOCENTE' && authenticatedUser.role !== 'DOCENTE') {
          navigate('/aluno', {
            replace: true,
            state: {
              message: 'Conta Google criada no Amazon Cognito. O acesso de professor exige que um administrador adicione sua conta ao grupo DOCENTE no Cognito. Até essa aprovação, seu acesso permanece como aluno.',
            },
          })
        }
      })
      .catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : 'Não foi possível concluir o login Cognito.')
      })
      .finally(() => setLoading(false))
  }, [loginWithCognito])

  async function entrarComCognito(requestedRole: Role) {
    setError(null)
    setLoading(true)
    try {
      await startCognitoLogin(requestedRole)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível abrir o login Cognito.')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center px-4 py-12 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] h-[550px] bg-purple-600/15 rounded-full blur-3xl pointer-events-none" />
      <div className="w-full max-w-md relative z-10 space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-tr from-purple-600 via-violet-600 to-indigo-500 shadow-xl shadow-purple-500/25 mb-2">
            <Brain className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-black tracking-tight text-white">Trilha<span className="text-purple-400">Lingo</span></h1>
          <p className="text-sm text-slate-400">Acesso ao Sistema de Trilhas e Quizzes Educacionais com IA</p>
        </div>

        <div className="rounded-3xl border border-slate-800/90 bg-slate-900/80 backdrop-blur-xl p-7 shadow-2xl space-y-6">
          {stateMessage && <p className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-sm text-amber-200">{stateMessage}</p>}
          {error && (
            <div role="alert" className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-sm text-rose-200 flex gap-2">
              <AlertCircle className="w-5 h-5 shrink-0" />{error}
            </div>
          )}
          <div className="space-y-4 text-center">
            <ShieldCheck className="w-8 h-8 text-emerald-400 mx-auto" />
            <h2 className="text-lg font-bold text-white">Criar conta ou entrar</h2>
            <p className="text-sm text-slate-400">A autenticação é concluída pelo Cognito. O token JWT será usado nas chamadas protegidas da API.</p>
            <p className="text-sm text-slate-400">No primeiro acesso, o Cognito cria sua conta usando o Google. Escolha como deseja acessar:</p>
            <button
              type="button"
              onClick={() => void entrarComCognito('DISCENTE')}
              disabled={loading}
              className="w-full py-3 px-4 rounded-xl bg-white hover:bg-gray-100 disabled:opacity-60 font-bold text-sm text-slate-800 shadow-lg transition-all flex items-center justify-center gap-3 cursor-pointer"
            >
              {loading ? <LoaderCircle className="w-5 h-5 animate-spin" /> : <><span>Criar conta / entrar como aluno</span><ArrowRight className="w-4 h-4" /></>}
            </button>
            <button
              type="button"
              onClick={() => void entrarComCognito('DOCENTE')}
              disabled={loading}
              className="w-full py-3 px-4 rounded-xl border border-purple-500/50 bg-purple-500/10 hover:bg-purple-500/20 disabled:opacity-60 font-bold text-sm text-purple-200 transition-all flex items-center justify-center gap-3 cursor-pointer"
            >
              {loading ? <LoaderCircle className="w-5 h-5 animate-spin" /> : <><span>Entrar como professor</span><ArrowRight className="w-4 h-4" /></>}
            </button>
            <p className="text-xs text-slate-500">O perfil de professor só é liberado pelo grupo DOCENTE do Amazon Cognito. Escolher essa opção não concede privilégios automaticamente.</p>
          </div>
        </div>
        <p className="text-center text-xs text-slate-500">Login e tokens fornecidos pelo Amazon Cognito.</p>
      </div>
    </div>
  )
}
