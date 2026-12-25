import React, { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldAlert,
  AlertCircle,
  Loader2,
  Check,
} from 'lucide-react'
import { AuthLayout } from '../components/AuthLayout.jsx'
import { useApp } from '../context/AppContext.jsx'
import { api } from '../lib/api.js'

export function LoginPage() {
  const { authStatus, setUser, showToast } = useApp()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (!email || !password) {
      setError('Veuillez renseigner votre adresse e-mail et votre mot de passe.')
      return
    }

    setSubmitting(true)
    try {
      const result = await api('login', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
          remember,
        }),
      })
      setUser(result.user)
      showToast(`Bienvenue, ${result.user.first_name || result.user.email} !`)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setError(err.message || 'Authentification impossible. Vérifiez vos identifiants.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      kicker="Connexion sécurisée"
      title="Votre espace de gestion vous attend"
      description="Accédez à votre espace sécurisé selon votre rôle : direction de l’établissement ou suivi de vos classes."
      footerNote="Votre établissement est soutenu par Kelasi Na Biso."
    >
      <div className="animate-fade-up">
        <div className="mb-8 flex items-start justify-between gap-4">
          <div>
            <div className="chip mb-4 w-fit">
              <Lock size={12} className="text-emerald-300" />
              Session protégée
            </div>
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-white">
              Bon retour
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Connectez-vous avec les identifiants de votre compte pour continuer.
            </p>
          </div>
          <div className="hidden h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-blue-500/20 via-indigo-500/15 to-violet-500/20 text-blue-300 ring-1 ring-white/10 sm:grid">
            <Lock size={22} />
          </div>
        </div>

        {authStatus.serverDown && (
          <div className="animate-fade-up mb-5 flex items-start gap-3 rounded-2xl border border-amber-400/25 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-200">
            <AlertCircle size={18} className="mt-0.5 shrink-0 text-amber-300" />
            <div>
              <p className="mb-0.5 font-bold text-amber-100">Serveur de données injoignable</p>
              <p>
                Vérifiez votre connexion et assurez-vous que le service de l’établissement est disponible.
              </p>
            </div>
          </div>
        )}

        {authStatus.setupRequired && (
          <div className="animate-fade-up mb-5 flex items-start gap-3 rounded-2xl border border-blue-400/25 bg-blue-500/10 p-4 text-xs leading-relaxed text-blue-100">
            <ShieldAlert size={18} className="mt-0.5 shrink-0 text-blue-300" />
            <div>
              <p className="mb-0.5 font-bold text-white">Base de données initialisée</p>
              <p>
                Aucun administrateur n'est encore configuré.{' '}
                <Link
                  to="/register"
                  className="font-bold text-blue-300 underline decoration-blue-400/50 underline-offset-2 transition hover:text-blue-200"
                >
                  Créer l'espace de votre établissement
                </Link>
              </p>
            </div>
          </div>
        )}

        {error && (
          <div className="animate-fade-up mb-5 flex items-center gap-3 rounded-2xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            <AlertCircle size={17} className="shrink-0 text-rose-300" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="form-group">
            <label htmlFor="email" className="form-label flex items-center gap-1.5">
              <Mail size={14} className="text-slate-400" />
              Adresse e-mail
            </label>
            <div className="relative">
              <input
                id="email"
                type="email"
                autoComplete="username"
                placeholder="nom@etablissement.cd"
                className="form-input pl-11"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <Mail size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
            </div>
          </div>

          <div className="form-group">
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="form-label flex items-center gap-1.5">
                <Lock size={14} className="text-slate-400" />
                Mot de passe
              </label>
              <button
                type="button"
                onClick={() =>
                  alert(
                    "Contactez l'administrateur de votre établissement pour réinitialiser votre accès."
                  )
                }
                className="text-xs font-semibold text-blue-300 transition hover:text-blue-200"
              >
                Mot de passe oublié ?
              </button>
            </div>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="••••••••••••"
                className="form-input pl-11 pr-11"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <Lock size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white"
                aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <label className="group flex cursor-pointer select-none items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-300 transition hover:border-white/20 hover:bg-white/[0.07]">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="peer sr-only"
            />
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md border border-slate-600 bg-slate-900/70 text-transparent transition group-hover:border-blue-400/70 peer-checked:border-blue-400 peer-checked:bg-blue-500 peer-checked:text-white">
              <Check size={13} strokeWidth={3} />
            </span>
            <span className="font-medium">Se souvenir de moi sur cet appareil</span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="group relative flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 text-sm font-bold text-white shadow-[0_18px_45px_-18px_rgba(99,102,241,0.95),inset_0_1px_0_rgba(255,255,255,0.25)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_26px_60px_-20px_rgba(99,102,241,1),inset_0_1px_0_rgba(255,255,255,0.3)] disabled:translate-y-0 disabled:opacity-70"
          >
            <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
            <span className="relative flex items-center gap-2">
              {submitting ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  <span>Vérification en cours…</span>
                </>
              ) : (
                <>
                  <span>Se connecter à mon espace</span>
                  <ArrowRight size={17} className="transition-transform duration-300 group-hover:translate-x-0.5" />
                </>
              )}
            </span>
          </button>
        </form>

        <div className="mt-7 flex flex-col items-center gap-3 text-center">
          <p className="text-sm text-slate-400">
            Vous n'avez pas encore de compte ?{' '}
            <Link
              to="/register"
              className="font-bold text-blue-300 underline decoration-blue-400/40 underline-offset-4 transition hover:text-blue-200"
            >
              Créer un espace administrateur
            </Link>
          </p>
          <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Accès protégé par compte
            <span className="mx-1 text-slate-700">•</span>
            <span className="h-1.5 w-1.5 rounded-full bg-blue-400" />
            Interface administrative complète
          </div>
        </div>
      </div>
    </AuthLayout>
  )
}
