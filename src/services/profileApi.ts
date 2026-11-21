import type { UserProfileData, UpdateProfilePayload } from '../types/trilha'

export const PROFILE_API_URL = 'https://v513guh0n6.execute-api.us-east-1.amazonaws.com/Prod/profile'

/**
 * Busca os dados do perfil do usuário salvos no DynamoDB através do API Gateway AWS.
 * @param userId E-mail ou ID único do usuário autenticado
 * @returns UserProfileData com os dados salvos ou null se ainda não houver registro
 */
export async function getProfile(userId: string): Promise<UserProfileData | null> {
  const url = `${PROFILE_API_URL}?userId=${encodeURIComponent(userId)}`
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
  })

  if (!response.ok) {
    throw new Error(`Falha ao obter perfil da nuvem (HTTP ${response.status})`)
  }

  const data = await response.json()

  // Se o DynamoDB retornar objeto vazio {} ou sem campos relevantes
  if (!data || Object.keys(data).length === 0 || (!data.userId && !data.nome && !data.email)) {
    return null
  }

  return data as UserProfileData
}

/**
 * Atualiza os dados do perfil do usuário via PUT no API Gateway AWS.
 * Processa upload de foto Base64 para o S3 e persistência no DynamoDB.
 * @param payload Dados cadastrais e foto em base64 (ou null)
 * @returns Mensagem de sucesso e perfil atualizado com a nova URL do S3
 */
export async function updateProfile(
  payload: UpdateProfilePayload
): Promise<{ message: string; profile: UserProfileData }> {
  const response = await fetch(PROFILE_API_URL, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    let errorMsg = `Erro na API AWS: HTTP ${response.status}`
    try {
      const errJson = await response.json()
      if (errJson && errJson.message) {
        errorMsg = errJson.message
      }
    } catch {
      // ignore
    }
    throw new Error(errorMsg)
  }

  const result = await response.json()
  return result as { message: string; profile: UserProfileData }
}
