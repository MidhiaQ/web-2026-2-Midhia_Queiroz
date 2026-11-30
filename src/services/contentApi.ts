import type { Module } from '../types/trilha'
import { getCognitoIdToken } from './cognitoAuth'

const CONTENT_API_URL = 'https://api.midhia.mestre.web.ufersa.dev.br/content'

async function request(method: 'GET' | 'POST' | 'DELETE', body?: unknown) {
  const token = await getCognitoIdToken()
  const response = await fetch(CONTENT_API_URL, {
    method,
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.message || `Falha ao acessar conteudos (HTTP ${response.status}).`)
  return data as { modules?: Module[] }
}

export async function getPublishedModules(): Promise<Module[]> {
  return (await request('GET')).modules || []
}

export async function publishModule(module: Module): Promise<void> {
  await request('POST', { module })
}

export async function removePublishedModule(id: number): Promise<void> {
  const token = await getCognitoIdToken()
  const response = await fetch(`${CONTENT_API_URL}/${encodeURIComponent(String(id))}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!response.ok) throw new Error(`Falha ao remover conteudo (HTTP ${response.status}).`)
}
