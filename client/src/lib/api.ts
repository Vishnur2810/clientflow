const TOKEN_KEY = "clientflow.token"
export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (token: string | null) => (token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY))

export class ApiError extends Error {
  status: number
  fields: Record<string, string>
  constructor(message: string, status: number, fields: Record<string, string> = {}) {
    super(message)
    this.status = status
    this.fields = fields
  }
}

/** Fired when the server no longer accepts the saved sign-in. */
export const SIGNED_OUT = "clientflow:signed-out"

async function send(method: string, path: string, body?: unknown): Promise<Response> {
  const isForm = body instanceof FormData
  const token = getToken()
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body !== undefined && !isForm && { "Content-Type": "application/json" }) },
      body: isForm ? body : body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError("The server cannot be reached. Check your connection and try again.", 0)
  }
  if (res.ok) return res
  const data = await res.json().catch(() => null)
  if (res.status === 401 && token) window.dispatchEvent(new Event(SIGNED_OUT))
  throw new ApiError(data?.error ?? "Something went wrong. Try again.", res.status, data?.fields)
}

async function json<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await send(method, path, body)
  return res.status === 204 ? (undefined as T) : res.json()
}

export const api = {
  get: <T>(path: string) => json<T>("GET", path),
  post: <T>(path: string, body?: unknown) => json<T>("POST", path, body ?? {}),
  put: <T>(path: string, body: unknown) => json<T>("PUT", path, body),
  patch: <T>(path: string, body: unknown) => json<T>("PATCH", path, body),
  delete: (path: string) => json<void>("DELETE", path),
  /** Downloads need the sign-in token, so a plain link would be refused. */
  async download(path: string, fallbackName: string) {
    const res = await send("GET", path)
    const url = URL.createObjectURL(await res.blob())
    const link = document.createElement("a")
    link.href = url
    link.download = res.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] ?? fallbackName
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  },
}
