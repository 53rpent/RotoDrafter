export interface GoogleSession {
  accessToken: string
  expiresAt: number
}

let loading: Promise<void> | null = null

function loadGis(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve()
  if (loading) return loading
  loading = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => {
      loading = null
      reject(new Error('Could not load Google sign-in. Check your connection and refresh.'))
    }
    document.head.appendChild(script)
  })
  return loading
}

const configuredClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() ?? ''

export function googleClientId(): string {
  if (configuredClientId) return configuredClientId
  try {
    const raw = localStorage.getItem('rotisserie-settings-v1')
    if (!raw) return ''
    const parsed = JSON.parse(raw) as { clientId?: unknown }
    return typeof parsed.clientId === 'string' ? parsed.clientId.trim() : ''
  } catch {
    return ''
  }
}

export async function requestSheetToken(): Promise<GoogleSession> {
  const trimmed = googleClientId()
  if (!trimmed) {
    throw new Error('Google sign-in is not configured yet. Add VITE_GOOGLE_CLIENT_ID to .env and restart the app.')
  }
  await loadGis()
  const google = window.google
  if (!google?.accounts?.oauth2) throw new Error('Google sign-in did not load.')

  return new Promise((resolve, reject) => {
    let settled = false
    const finish = (run: () => void) => {
      if (settled) return
      settled = true
      window.clearTimeout(timeout)
      run()
    }
    const timeout = window.setTimeout(() => {
      finish(() => reject(new Error('Google sign-in timed out.')))
    }, 120_000)

    const client = google.accounts.oauth2.initTokenClient({
      client_id: trimmed,
      scope: 'https://www.googleapis.com/auth/spreadsheets.readonly',
      callback: (response) => {
        const accessToken = response.access_token
        if (!accessToken) {
          finish(() => reject(new Error(response.error || 'Google sign-in was canceled.')))
          return
        }
        const seconds = response.expires_in ?? 3600
        finish(() =>
          resolve({
            accessToken,
            expiresAt: Date.now() + seconds * 1000,
          }),
        )
      },
      error_callback: (error) => {
        finish(() => reject(new Error(error.message || 'Google sign-in was canceled.')))
      },
    })
    client.requestAccessToken({ prompt: 'select_account' })
  })
}
