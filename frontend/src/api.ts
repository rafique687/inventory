const apiBaseUrl = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

export class ApiError extends Error {
  readonly status: number
  readonly fieldErrors: Record<string, string[]>

  constructor(
    message: string,
    status: number,
    fieldErrors: Record<string, string[]> = {},
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

export async function api<T>(
  path: string,
  token: string | null,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json')
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const response = await fetch(`${apiBaseUrl}${path}`, { ...options, headers })
  const payload: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    const details =
      typeof payload === 'object' && payload !== null
        ? (payload as { message?: string; errors?: Record<string, string[]> })
        : {}

    throw new ApiError(
      details.message ?? `The server returned an error (${response.status}).`,
      response.status,
      details.errors ?? {},
    )
  }

  if (payload === null) {
    throw new ApiError('The server returned an empty or invalid response.', response.status)
  }

  return payload as T
}
