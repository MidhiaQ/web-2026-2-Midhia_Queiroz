import React, { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { getProfile, updateProfile } from '../services/profileApi'
import type { UpdateProfilePayload } from '../types/trilha'
import {
  User as UserIcon,
  Mail,
  GraduationCap,
  Camera,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  ArrowLeft,
  ShieldCheck,
  Cloud,
  Database,
  Image as ImageIcon,
  Calendar,
  X,
} from 'lucide-react'

export const ProfilePage: React.FC = () => {
  const { user, updateUser } = useAuth()
  const navigate = useNavigate()

  // Chave de identificação do usuário (email ou id)
  const currentUserId = user?.email || user?.id || ''

  // Estados do formulário pré-inicializados com os dados da sessão atual
  const [nome, setNome] = useState<string>(() => user?.name || '')
  const [email, setEmail] = useState<string>(() => user?.email || '')
  const [curso, setCurso] = useState<string>(() => user?.curso || '')
  const [photoUrl, setPhotoUrl] = useState<string>(() => user?.photoUrl || '')
  const [photoBase64, setPhotoBase64] = useState<string | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [updatedAt, setUpdatedAt] = useState<string | null>(null)

  // Estados de controle e feedback
  const [isLoadingInitial, setIsLoadingInitial] = useState<boolean>(true)
  const [isSaving, setIsSaving] = useState<boolean>(false)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  // Referência para o input de arquivo
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Função para recarregar dados da nuvem
  const reloadFromCloud = useCallback(async () => {
    if (!currentUserId) {
      setIsLoadingInitial(false)
      return
    }

    setIsLoadingInitial(true)
    setErrorMessage(null)

    try {
      const data = await getProfile(currentUserId)
      if (data && (data.nome || data.email || data.photoUrl || data.curso)) {
        const loadedNome = data.nome || user?.name || ''
        const loadedEmail = data.email || user?.email || ''
        const loadedCurso = data.curso || user?.curso || ''
        const loadedPhotoUrl = data.photoUrl || user?.photoUrl || ''

        setNome(loadedNome)
        setEmail(loadedEmail)
        setCurso(loadedCurso)
        setPhotoUrl(loadedPhotoUrl)
        setUpdatedAt(data.updatedAt || null)

        updateUser({
          name: loadedNome,
          email: loadedEmail,
          curso: loadedCurso,
          photoUrl: loadedPhotoUrl,
        })
      } else {
        setNome(user?.name || '')
        setEmail(user?.email || '')
        setCurso(user?.curso || '')
        setPhotoUrl(user?.photoUrl || '')
        setUpdatedAt(null)
      }
    } catch (err: unknown) {
      console.warn('Não foi possível obter perfil do DynamoDB:', err)
      setNome(user?.name || '')
      setEmail(user?.email || '')
      setCurso(user?.curso || '')
      setPhotoUrl(user?.photoUrl || '')
      setErrorMessage(
        'Aviso: não foi possível conectar ao DynamoDB no momento. Exibindo dados da sessão local.'
      )
    } finally {
      setIsLoadingInitial(false)
    }
  }, [currentUserId, updateUser, user])

  // Busca dados atualizados da AWS ao montar o componente
  useEffect(() => {
    let active = true

    if (!currentUserId) {
      return
    }

    getProfile(currentUserId)
      .then((data) => {
        if (!active) return
        if (data && (data.nome || data.email || data.photoUrl || data.curso)) {
          const loadedNome = data.nome || user?.name || ''
          const loadedEmail = data.email || user?.email || ''
          const loadedCurso = data.curso || user?.curso || ''
          const loadedPhotoUrl = data.photoUrl || user?.photoUrl || ''

          setNome(loadedNome)
          setEmail(loadedEmail)
          setCurso(loadedCurso)
          setPhotoUrl(loadedPhotoUrl)
          setUpdatedAt(data.updatedAt || null)

          updateUser({
            name: loadedNome,
            email: loadedEmail,
            curso: loadedCurso,
            photoUrl: loadedPhotoUrl,
          })
        } else {
          setNome(user?.name || '')
          setEmail(user?.email || '')
          setCurso(user?.curso || '')
          setPhotoUrl(user?.photoUrl || '')
          setUpdatedAt(null)
        }
      })
      .catch((err: unknown) => {
        if (!active) return
        console.warn('Não foi possível obter perfil do DynamoDB:', err)
        setNome(user?.name || '')
        setEmail(user?.email || '')
        setCurso(user?.curso || '')
        setPhotoUrl(user?.photoUrl || '')
        setErrorMessage(
          'Aviso: não foi possível conectar ao DynamoDB no momento. Exibindo dados da sessão local.'
        )
      })
      .finally(() => {
        if (active) {
          setIsLoadingInitial(false)
        }
      })

    return () => {
      active = false
    }
  }, [currentUserId, updateUser, user])

  // Manipulador da seleção de imagem para avatar
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Validação de tipo de arquivo
    if (!file.type.startsWith('image/')) {
      setErrorMessage('Por favor, selecione um arquivo de imagem válido (JPEG, PNG, WebP).')
      return
    }

    // Limite de tamanho sugerido (máx 5MB para envio via Base64 para Lambda/API Gateway)
    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage('O tamanho da imagem não deve ultrapassar 5MB.')
      return
    }

    setErrorMessage(null)
    setSuccessMessage(null)

    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result as string
      setPhotoBase64(result)
      setPreviewUrl(result)
    }
    reader.onerror = () => {
      setErrorMessage('Erro ao ler a imagem selecionada. Tente novamente.')
    }
    reader.readAsDataURL(file)
  }

  // Cancela a foto recém selecionada e volta para a atual
  const handleCancelNewPhoto = () => {
    setPhotoBase64(null)
    setPreviewUrl(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  // Submissão do formulário e chamada PUT para a API
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!nome.trim()) {
      setErrorMessage('O campo Nome Completo é obrigatório.')
      return
    }

    if (!email.trim()) {
      setErrorMessage('O campo E-mail é obrigatório.')
      return
    }

    setIsSaving(true)
    setErrorMessage(null)
    setSuccessMessage(null)

    try {
      const payload: UpdateProfilePayload = {
        userId: currentUserId,
        nome: nome.trim(),
        email: email.trim(),
        curso: curso.trim(),
        photoBase64: photoBase64, // Base64 da nova imagem se selecionada, ou null
        photoUrl: photoUrl || '', // Mantém a URL existente se não houver troca
      }

      const response = await updateProfile(payload)

      setSuccessMessage(response.message || 'Perfil atualizado com sucesso!')

      const updatedProfile = response.profile
      const finalPhotoUrl = updatedProfile.photoUrl || photoUrl

      setPhotoUrl(finalPhotoUrl)
      setUpdatedAt(updatedProfile.updatedAt || new Date().toISOString())

      // Limpa os estados temporários de pré-visualização
      setPhotoBase64(null)
      setPreviewUrl(null)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }

      // Sincroniza o AuthContext para que a Navbar e demais telas reflitam o avatar e nome atualizados
      updateUser({
        name: updatedProfile.nome || nome.trim(),
        email: updatedProfile.email || email.trim(),
        curso: updatedProfile.curso || curso.trim(),
        photoUrl: finalPhotoUrl,
      })
    } catch (err: unknown) {
      console.error('Erro ao atualizar perfil:', err)
      const msg = err instanceof Error ? err.message : 'Falha ao salvar as alterações no perfil.'
      setErrorMessage(msg)
    } finally {
      setIsSaving(false)
    }
  }

  // Rota de retorno inteligente com base no papel do usuário
  const isAluno = user?.role === 'DISCENTE'
  const backRoute = isAluno ? '/aluno' : '/admin'

  // Determina a foto a ser exibida:
  // 1. Preview da nova foto selecionada (se houver)
  // 2. photoUrl vinda do S3 / DynamoDB
  // 3. Fallback nulo
  const displayImage = previewUrl || photoUrl

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Header Banner com Identidade Visual do Projeto */}
      <section className="relative overflow-hidden rounded-3xl border border-purple-500/25 bg-gradient-to-br from-slate-900 via-slate-900/80 to-purple-950/45 p-6 sm:p-8 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => navigate(backRoute)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition-colors cursor-pointer border border-slate-700"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{isAluno ? 'Voltar para a Trilha' : 'Voltar para o Painel'}</span>
              </button>

              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-purple-500/10 text-purple-300 border border-purple-500/25">
                <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
                Perfil do Usuário
              </span>

              <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                AWS Serverless & DynamoDB
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
              Meu Perfil Acadêmico
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Gerencie seus dados cadastrais, informações de curso e imagem de perfil. Os dados são sincronizados em tempo real com o <strong>Amazon DynamoDB</strong> e os arquivos de imagem são persistidos no bucket <strong>Amazon S3</strong>.
            </p>
          </div>

          {/* Card de Integração em Nuvem */}
          <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800/90 text-right min-w-[220px] shrink-0 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-400">Armazenamento</span>
              <span className="text-purple-400 flex items-center gap-1">
                <Cloud className="w-3.5 h-3.5" /> S3 + DynamoDB
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>S3 Bucket:</span>
              <span className="font-mono text-purple-300 text-[10px]">midhia-profile-2026.2</span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Papel de Acesso:</span>
              <span className="font-bold text-white uppercase text-[10px]">
                {isAluno ? 'Discente' : 'Docente'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Alertas de Feedback */}
      {successMessage && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 border-2 border-emerald-500/40 text-emerald-300 text-xs sm:text-sm font-bold flex items-center justify-between gap-3 animate-in slide-in-from-top-4 shadow-lg shadow-emerald-950/40">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="text-emerald-400 hover:text-emerald-200 transition-colors p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border-2 border-rose-500/40 text-rose-300 text-xs sm:text-sm font-bold flex items-center justify-between gap-3 animate-in slide-in-from-top-4 shadow-lg shadow-rose-950/40">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-rose-400 hover:text-rose-200 transition-colors p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Área Principal: Formulário e Avatar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Coluna 1: Avatar e Foto de Perfil */}
        <div className="lg:col-span-1 rounded-3xl border border-slate-800/90 bg-slate-900/80 backdrop-blur-xl p-6 sm:p-7 shadow-xl space-y-6 flex flex-col items-center text-center">
          <h2 className="text-base font-black text-white uppercase tracking-wider self-start flex items-center gap-2">
            <Camera className="w-4 h-4 text-purple-400" />
            <span>Foto de Perfil</span>
          </h2>

          {/* Container do Avatar com Visual Game / Duolingo */}
          <div className="relative group">
            <div className="w-36 h-36 rounded-3xl overflow-hidden border-4 border-purple-500/40 bg-slate-950 shadow-2xl flex items-center justify-center relative">
              {isLoadingInitial ? (
                <Loader2 className="w-8 h-8 text-purple-400 animate-spin" />
              ) : displayImage ? (
                <img
                  src={displayImage}
                  alt={nome || 'Avatar'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-slate-500 p-2">
                  <UserIcon className="w-16 h-16 text-purple-400/60 mb-1" />
                  <span className="text-[10px] font-semibold text-slate-400">Sem Foto</span>
                </div>
              )}
            </div>

            {/* Botão de Troca Rápida de Foto */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="absolute -bottom-2 -right-2 p-3 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-xl shadow-purple-600/40 border-2 border-slate-900 transition-all cursor-pointer hover:scale-105 active:scale-95"
              title="Selecionar nova foto de perfil"
            >
              <Camera className="w-4 h-4" />
            </button>
          </div>

          {/* Input oculto para seleção de arquivo */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleImageChange}
            accept="image/*"
            className="hidden"
          />

          {/* Status do Avatar */}
          <div className="w-full space-y-2">
            {previewUrl ? (
              <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs text-left space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-amber-400" />
                  <span>Nova foto selecionada</span>
                </div>
                <p className="text-[11px] text-amber-200/80">
                  Pré-visualização ativa. Clique em <strong>Salvar Alterações</strong> para enviar para o S3.
                </p>
                <button
                  type="button"
                  onClick={handleCancelNewPhoto}
                  className="text-xs text-amber-400 hover:text-white underline font-semibold mt-1 block cursor-pointer"
                >
                  Cancelar seleção de foto
                </button>
              </div>
            ) : photoUrl ? (
              <div className="p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-300 text-xs flex items-center justify-center gap-2">
                <Cloud className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                <span className="text-[11px] font-medium truncate max-w-[200px]" title={photoUrl}>
                  Foto armazenada no S3
                </span>
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                Envie uma imagem para personalizar seu avatar em todas as telas da plataforma.
              </p>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-bold text-xs border border-slate-700 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{displayImage ? 'Alterar Imagem' : 'Escolher Imagem'}</span>
            </button>
          </div>

          {/* Metadados Técnicos do Usuário */}
          <div className="w-full pt-4 border-t border-slate-800/80 space-y-2 text-left text-xs">
            <div className="flex items-center justify-between text-slate-400">
              <span className="flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-purple-400" />
                <span>Chave Partition (userId):</span>
              </span>
              <span className="font-mono text-purple-300 font-bold truncate max-w-[140px]" title={currentUserId}>
                {currentUserId}
              </span>
            </div>

            <div className="flex items-center justify-between text-slate-400">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Perfil de Acesso:</span>
              </span>
              <span className="text-slate-200 font-semibold">
                {isAluno ? 'Discente (Aluno)' : 'Docente (Professor)'}
              </span>
            </div>

            {updatedAt && (
              <div className="flex items-center justify-between text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Última Sincronização:</span>
                </span>
                <span className="text-[11px] text-slate-300">
                  {new Date(updatedAt).toLocaleString('pt-BR')}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Coluna 2: Formulário com Dados Cadastrais */}
        <div className="lg:col-span-2 rounded-3xl border border-slate-800/90 bg-slate-900/80 backdrop-blur-xl p-6 sm:p-8 shadow-xl space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black text-white flex items-center gap-2">
              <UserIcon className="w-5 h-5 text-purple-400" />
              <span>Dados Cadastrais & Acadêmicos</span>
            </h2>

            <button
              type="button"
              onClick={reloadFromCloud}
              disabled={isLoadingInitial || isSaving}
              className="text-xs text-purple-400 hover:text-purple-300 transition-colors flex items-center gap-1.5 cursor-pointer py-1 px-2.5 rounded-lg hover:bg-slate-800 border border-transparent hover:border-slate-700 disabled:opacity-50"
              title="Buscar dados mais recentes da nuvem AWS"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingInitial ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Recarregar da Nuvem</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Campo: Nome Completo */}
            <div className="space-y-1.5">
              <label htmlFor="nome" className="text-xs font-bold uppercase tracking-wider text-slate-300 block">
                Nome Completo
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <UserIcon className="w-4 h-4" />
                </div>
                <input
                  id="nome"
                  type="text"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Seu nome completo"
                  disabled={isLoadingInitial || isSaving}
                  required
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm bg-slate-950/90 text-white placeholder-slate-500 border border-slate-800 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/30 outline-none transition-all disabled:opacity-60"
                />
              </div>
            </div>

            {/* Campo: E-mail */}
            <div className="space-y-1.5">
              <label htmlFor="email" className="text-xs font-bold uppercase tracking-wider text-slate-300 block">
                E-mail Institucional
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="exemplo@faculdade.edu.br"
                  disabled={isLoadingInitial || isSaving}
                  required
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm bg-slate-950/90 text-white placeholder-slate-500 border border-slate-800 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/30 outline-none transition-all disabled:opacity-60"
                />
              </div>
            </div>

            {/* Campo: Curso / Especialização */}
            <div className="space-y-1.5">
              <label htmlFor="curso" className="text-xs font-bold uppercase tracking-wider text-slate-300 block">
                Curso / Departamento Acadêmico
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <GraduationCap className="w-4 h-4" />
                </div>
                <input
                  id="curso"
                  type="text"
                  value={curso}
                  onChange={(e) => setCurso(e.target.value)}
                  placeholder="Ex: Engenharia de Software, Ciência da Computação..."
                  disabled={isLoadingInitial || isSaving}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm bg-slate-950/90 text-white placeholder-slate-500 border border-slate-800 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/30 outline-none transition-all disabled:opacity-60"
                />
              </div>
            </div>

            {/* Informações de persistência */}
            <div className="p-4 rounded-2xl bg-purple-500/5 border border-purple-500/15 text-slate-400 text-xs space-y-1.5">
              <span className="font-bold text-purple-300 block flex items-center gap-1.5">
                <Cloud className="w-3.5 h-3.5 text-purple-400" />
                Informações de Integração AWS:
              </span>
              <p className="text-[11px] leading-relaxed">
                Ao salvar, a requisição <strong>PUT</strong> envia os dados cadastrais diretamente para o <strong>Amazon API Gateway</strong>. Se uma nova foto tiver sido carregada, ela é processada e armazenada no <strong>Amazon S3</strong> no bucket <code>midhia-profile-2026.2</code>, gerando uma URL pública permanente que é salva no <strong>Amazon DynamoDB</strong>.
              </p>
            </div>

            {/* Botões de Ação */}
            <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-3">
              <button
                type="button"
                onClick={() => navigate(backRoute)}
                disabled={isSaving}
                className="w-full sm:w-auto px-5 py-3 rounded-xl bg-slate-950 hover:bg-slate-800 text-slate-300 hover:text-white font-bold text-sm border border-slate-800 transition-all cursor-pointer"
              >
                Voltar
              </button>

              <button
                type="submit"
                disabled={isSaving || isLoadingInitial}
                className="w-full sm:w-auto px-7 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 font-bold text-sm text-white shadow-lg shadow-purple-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer border-b-2 border-purple-900 active:translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Salvando Alterações...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Salvar Alterações</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
export default ProfilePage
