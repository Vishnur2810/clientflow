import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useSearchParams } from "react-router"
import { toast } from "sonner"
import { api, getToken, setToken, SIGNED_OUT } from "./api"
import type { User } from "./types"

interface Auth { user: User | null; loading: boolean; error: Error | null; signIn: (email: string, password: string) => Promise<void>; signOut: () => void }
const AuthContext = createContext<Auth | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient()
  const [token, saveToken] = useState(getToken)
  const me = useQuery({ queryKey: ["me", token], queryFn: () => api.get<User>("/auth/me"), enabled: Boolean(token), staleTime: Infinity })

  const signOut = useCallback(() => {
    setToken(null)
    saveToken(null)
    client.clear()
  }, [client])

  useEffect(() => {
    const expired = () => { signOut(); toast.error("Your session ended. Sign in again.") }
    window.addEventListener(SIGNED_OUT, expired)
    return () => window.removeEventListener(SIGNED_OUT, expired)
  }, [signOut])

  const signIn = async (email: string, password: string) => {
    const result = await api.post<{ token: string }>("/auth/login", { email, password })
    setToken(result.token)
    saveToken(result.token)
  }
  return <AuthContext value={{ user: (token && me.data) || null, loading: Boolean(token) && me.isPending, error: me.error, signIn, signOut }}>{children}</AuthContext>
}

export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error("useAuth needs AuthProvider")
  return auth
}

/** Runs a change on the server, then refreshes every figure on screen that may depend on it. */
export function useAction<Input = void, Output = unknown>(run: (input: Input) => Promise<Output>, success?: string | ((output: Output, input: Input) => string)) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: run,
    onSuccess: (output, input) => {
      void client.invalidateQueries()
      const message = typeof success === "function" ? success(output, input) : success
      if (message) toast.success(message)
    },
    onError: (error) => { toast.error(error.message) },
  })
}

/** Filters live in the address, so a filtered list survives a reload and can be shared. */
export function useFilters() {
  const [params, setParams] = useSearchParams()
  const set = useCallback((changes: Record<string, string | null>) => {
    setParams((current) => {
      const next = new URLSearchParams(current)
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value)
        else next.delete(key)
      }
      return next
    }, { replace: true })
  }, [setParams])
  return { params, set, get: (key: string) => params.get(key) ?? "" }
}
