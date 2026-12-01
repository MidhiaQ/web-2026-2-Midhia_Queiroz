import type { Role, User } from '../types/trilha'

interface CognitoTokens {
  idToken: string
  accessToken: string
  refreshToken?: string
  expiresAt: number
}

type CognitoClaims = Record<string, unknown> & {
  sub?: string
  email?: string
  name?: string
  exp?: number
  'custom:role'?: string
  'cognito:groups'?: string[]
}

const TOKEN_KEY = 'trilhalingocognito.tokens'
const STATE_KEY = 'trilhalingocognito.oauth-state'
const VERIFIER_KEY = 'trilhalingocognito.pkce-verifier'
const REQUESTED_ROLE_KEY = 'trilhalingocognito.requested-role'

const clientId = import.meta.env.VITE_COGNITO_CLIENT_ID || '7gapkbu6ro5lnlanrg18n8915i'
const hostedUiDomain = (import.meta.env.VITE_COGNITO_DOMAIN ||
  'https://us-east-1nrjdtbnce.auth.us-east-1.amazoncognito.com').replace(/\/$/, '')

function redirectUri(): string {
  return import.meta.env.VITE_COGNITO_REDIRECT_URI || window.location.origin
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  bytes.forEach((byte) => { binary += String.fromCharCode(byte) })
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function randomVerifier(): string {
  const bytes = new Uint8Array(64)
  crypto.getRandomValues(bytes)
  return toBase64Url(bytes)
}

async function sha256Base64Url(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return toBase64Url(new Uint8Array(digest))
}

function decodeClaims(token: string): CognitoClaims {
  const payload = token.split('.')[1]
  if (!payload) throw new Error('O Cognito retornou um token inválido.')
  const padded = payload.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (payload.length % 4)) % 4)
  const binary = atob(padded)
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0))
  return JSON.parse(new TextDecoder().decode(bytes)) as CognitoClaims
}

export function userFromCognitoIdToken(idToken: string): User {
  const claims = decodeClaims(idToken)
  if (!claims.sub || !claims.email) throw new Error('O token do Cognito não contém sub e email.')

  const groups = Array.isArray(claims['cognito:groups']) ? claims['cognito:groups'] : []
  const role: Role = claims['custom:role'] === 'DOCENTE' || groups.includes('DOCENTE')
    ? 'DOCENTE'
    : 'DISCENTE'

  return {
    id: claims.sub,
    name: typeof claims.name === 'string' ? claims.name : claims.email,
    email: claims.email,
    role,
  }
}

function loadTokens(): CognitoTokens | null {
  try {
    const raw = sessionStorage.getItem(TOKEN_KEY)
    return raw ? JSON.parse(raw) as CognitoTokens : null
  } catch {
    return null
  }
}

function saveTokens(tokens: CognitoTokens): void {
  sessionStorage.setItem(TOKEN_KEY, JSON.stringify(tokens))
}

function clearOAuthState(): void {
  sessionStorage.removeItem(STATE_KEY)
  sessionStorage.removeItem(VERIFIER_KEY)
}

export async function startCognitoLogin(requestedRole: Role = 'DISCENTE'): Promise<void> {
  const state = randomVerifier()
  const verifier = randomVerifier()
  sessionStorage.setItem(STATE_KEY, state)
  sessionStorage.setItem(VERIFIER_KEY, verifier)
  sessionStorage.setItem(REQUESTED_ROLE_KEY, requestedRole)

  const authorizeUrl = new URL(`${hostedUiDomain}/oauth2/authorize`)
  authorizeUrl.search = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    scope: 'openid email phone',
    redirect_uri: redirectUri(),
    identity_provider: 'Google',
    prompt: 'select_account',
    state,
    code_challenge: await sha256Base64Url(verifier),
    code_challenge_method: 'S256',
  }).toString()
  window.location.assign(authorizeUrl.toString())
}

export function consumeRequestedRole(): Role | null {
  const value = sessionStorage.getItem(REQUESTED_ROLE_KEY)
  sessionStorage.removeItem(REQUESTED_ROLE_KEY)
  return value === 'DOCENTE' || value === 'DISCENTE' ? value : null
}

export async function completeCognitoLogin(): Promise<string | null> {
  const params = new URLSearchParams(window.location.search)
  const error = params.get('error_description') || params.get('error')
  if (error) {
    clearOAuthState()
    throw new Error(`O login do Cognito não foi concluído: ${error}`)
  }

  const code = params.get('code')
  if (!code) return null

  const expectedState = sessionStorage.getItem(STATE_KEY)
  const returnedState = params.get('state')
  const verifier = sessionStorage.getItem(VERIFIER_KEY)
  clearOAuthState()
  if (!expectedState || !returnedState || expectedState !== returnedState || !verifier) {
    throw new Error('Não foi possível validar a resposta de login do Cognito. Tente entrar novamente.')
  }

  const response = await fetch(`${hostedUiDomain}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: clientId,
      redirect_uri: redirectUri(),
      code,
      code_verifier: verifier,
    }),
  })

  const data = await response.json() as {
    id_token?: string
    access_token?: string
    refresh_token?: string
    expires_in?: number
    error_description?: string
  }
  if (!response.ok || !data.id_token || !data.access_token) {
    throw new Error(data.error_description || `Falha ao trocar o código Cognito (HTTP ${response.status}).`)
  }

  saveTokens({
    idToken: data.id_token,
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
  })
  return data.id_token
}

export async function getCognitoIdToken(): Promise<string> {
  const tokens = loadTokens()
  if (!tokens) throw new Error('Entre com sua conta Cognito para continuar.')
  if (tokens.expiresAt > Date.now() + 60_000) return tokens.idToken
  if (!tokens.refreshToken) {
    sessionStorage.removeItem(TOKEN_KEY)
    throw new Error('Sua sessão expirou. Entre novamente com o Cognito.')
  }

  const response = await fetch(`${hostedUiDomain}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: clientId,
      refresh_token: tokens.refreshToken,
    }),
  })
  const data = await response.json() as { id_token?: string; access_token?: string; expires_in?: number }
  if (!response.ok || !data.id_token) {
    sessionStorage.removeItem(TOKEN_KEY)
    throw new Error('Sua sessão Cognito expirou. Entre novamente.')
  }

  const refreshed = {
    idToken: data.id_token,
    accessToken: data.access_token || tokens.accessToken,
    refreshToken: tokens.refreshToken,
    expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
  }
  saveTokens(refreshed)
  return refreshed.idToken
}

export function getCurrentCognitoUser(): User | null {
  const tokens = loadTokens()
  if (!tokens || tokens.expiresAt <= Date.now()) return null
  try {
    return userFromCognitoIdToken(tokens.idToken)
  } catch {
    return null
  }
}

export function logoutCognito(): void {
  sessionStorage.removeItem(TOKEN_KEY)
  sessionStorage.removeItem(REQUESTED_ROLE_KEY)
  clearOAuthState()
  const logoutUrl = new URL(`${hostedUiDomain}/logout`)
  logoutUrl.search = new URLSearchParams({ client_id: clientId, logout_uri: redirectUri() }).toString()
  window.location.assign(logoutUrl.toString())
}
