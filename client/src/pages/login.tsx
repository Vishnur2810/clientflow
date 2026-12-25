import { useEffect, useRef, useState, type FormEvent } from "react"
import { Loader2 } from "lucide-react"
import { Logo } from "@/components/app-shell"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { api, ApiError } from "@/lib/api"
import { useAuth } from "@/lib/hooks"

export function LoginPage() {
  const { signIn } = useAuth()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [failure, setFailure] = useState("")
  const [busy, setBusy] = useState(false)
  const [demo, setDemo] = useState(false)
  const passwordBox = useRef<HTMLInputElement>(null)
  useEffect(() => { document.title = "Sign in | ClientFlow" }, [])
  // A public demo sends the sample account. Without it, or if this fails, the form stays empty.
  useEffect(() => {
    api.get<{ email: string; password: string } | null>("/auth/demo").then((account) => {
      if (!account) return
      setEmail((typed) => typed || account.email)
      setPassword((typed) => typed || account.password)
      setDemo(true)
    }).catch(() => {})
  }, [])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    const missing = { ...(!email.trim() && { email: "Enter your email." }), ...(!password && { password: "Enter your password." }) }
    setErrors(missing)
    setFailure("")
    if (Object.keys(missing).length) return
    setBusy(true)
    try {
      await signIn(email, password)
    } catch (error) {
      if (error instanceof ApiError) { setErrors(error.fields); if (!Object.keys(error.fields).length) setFailure(error.message) }
      setBusy(false)
      passwordBox.current?.select()
    }
  }

  return (
    <main className="grid min-h-dvh grid-rows-[1fr_auto] lg:grid-cols-[1.1fr_1fr] lg:grid-rows-1">
      {/* Short phones lose the chart first, then the sentence, so the Sign in button stays on screen. */}
      <div className="m-3 flex min-w-0 flex-col justify-between gap-6 overflow-hidden rounded-xl bg-feature p-5 text-feature-foreground lg:p-10">
        <Logo light />
        <div className="max-w-md">
          <p className="text-3xl leading-tight font-semibold tracking-tight text-balance lg:text-4xl">From first enquiry to finished project</p>
          <p className="mt-2 text-sm max-lg:[@media(max-height:619px)]:hidden lg:mt-4 lg:text-base">Enquiries, clients, projects and follow-ups for the BASIXERA TECH team.</p>
        </div>
        <svg aria-hidden viewBox="0 0 550 220" preserveAspectRatio="xMidYMax meet" className="h-0 min-h-20 w-full flex-1 max-lg:[@media(max-height:759px)]:hidden lg:h-auto lg:flex-none">
          <defs><pattern id="login-hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="white" fillOpacity=".12" /><rect width="4" height="10" fill="white" fillOpacity=".4" /></pattern></defs>
          {[56, 84, 72, 116, 148, 132, 176, 212].map((h, i, all) => <rect key={i} x={i * 72} y={220 - h} width="46" height={h} rx="23" fill={i === all.length - 1 ? "white" : "url(#login-hatch)"} />)}
        </svg>
      </div>
      <div className="flex items-start justify-center px-3 pt-4 pb-8 sm:px-6 lg:items-center lg:p-12">
        <form noValidate onSubmit={submit} className="flex w-full flex-col sm:max-w-sm gap-5">
          <div>
            <h1 className="text-3xl font-semibold">Sign in</h1>
            {demo && <p className="mt-2 text-sm">The demo account is filled in. Select Sign in to look around.</p>}
          </div>
          <Field label="Email" htmlFor="email" error={errors.email}>
            <Input id="email" type="email" autoComplete="username" autoFocus aria-invalid={Boolean(errors.email)} className="h-11" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Password" htmlFor="password" error={errors.password}>
            <Input ref={passwordBox} id="password" type="password" autoComplete="current-password" aria-invalid={Boolean(errors.password)} className="h-11" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          {failure && <p role="alert" className="text-sm text-destructive">{failure}</p>}
          <Button type="submit" className="h-11" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />}Sign in</Button>
          {!demo && <p className="text-sm text-muted-foreground">Forgot your password? Ask an admin to reset it for you.</p>}
        </form>
      </div>
    </main>
  )
}
