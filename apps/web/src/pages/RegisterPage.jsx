import React, { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  Building2,
  GraduationCap,
  Calendar,
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  Check,
  Coins,
  ShieldCheck,
} from 'lucide-react'
import { AuthLayout } from '../components/AuthLayout.jsx'
import { useApp } from '../context/AppContext.jsx'
import { api } from '../lib/api.js'

const PASSWORD_RULES = [
  { key: 'length', label: '12 caractères minimum', test: (v) => v.length >= 12 },
  { key: 'lower', label: 'Une lettre minuscule', test: (v) => /[a-z]/.test(v) },
  { key: 'upper', label: 'Une lettre majuscule', test: (v) => /[A-Z]/.test(v) },
  { key: 'number', label: 'Un chiffre', test: (v) => /\d/.test(v) },
  { key: 'symbol', label: 'Un caractère spécial', test: (v) => /[^A-Za-z0-9]/.test(v) },
]

const STRENGTH = [
  { label: 'Très faible', bar: 'bg-rose-500', text: 'text-rose-300' },
  { label: 'Faible', bar: 'bg-rose-500', text: 'text-rose-300' },
  { label: 'Moyen', bar: 'bg-amber-400', text: 'text-amber-300' },
  { label: 'Bon', bar: 'bg-blue-400', text: 'text-blue-300' },
  { label: 'Très bon', bar: 'bg-emerald-400', text: 'text-emerald-300' },
  { label: 'Excellent', bar: 'bg-emerald-300', text: 'text-emerald-200' },
]

export function RegisterPage() {
  const { setUser, showToast } = useApp()
  const navigate = useNavigate()
  const [setupRequired, setSetupRequired] = useState(true)
  const [checking, setChecking] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  const [formData, setFormData] = useState({
    organization_name: '',
    school_name: '',
    academic_year: '',
    currency: 'USD',
    first_name: '',
    last_name: '',
    email: '',
    password: '',
    password_confirm: '',
  })

  const passwordChecks = Object.fromEntries(
    PASSWORD_RULES.map((rule) => [rule.key, rule.test(formData.password)])
  )
  const passwordScore = Object.values(passwordChecks).filter(Boolean).length
  const passwordValid = passwordScore === PASSWORD_RULES.length
  const passwordsMatch =
    formData.password_confirm.length > 0 && formData.password === formData.password_confirm
  const strength = STRENGTH[passwordScore]

  useEffect(() => {
    async function checkStatus() {
      try {
        const status = await api('auth/status')
        setSetupRequired(status.setup_required)
      } catch (err) {
        setError('Impossible de joindre le serveur. Vérifiez votre connexion et réessayez.')
      } finally {
        setChecking(false)
      }
    }
    checkStatus()
  }, [])

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    if (error) setError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!passwordValid) {
      setError(
        'Le mot de passe doit contenir au moins 12 caractères avec une minuscule, une majuscule, un chiffre et un symbole.'
      )
      return
    }
    if (formData.password !== formData.password_confirm) {
      setError('Les deux mots de passe ne correspondent pas.')
      return
    }

    setSubmitting(true)
    try {
      const payload = {
        organization_name: formData.organization_name.trim(),
        school_name: formData.school_name.trim(),
        academic_year: formData.academic_year.trim(),
        currency: formData.currency,
        first_name: formData.first_name.trim(),
        last_name: formData.last_name.trim(),
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
      }

      const result = await api('setup', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      setUser(result.user)
      showToast('Espace créé avec succès ! Bienvenue.')
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setError(err.message || "La création de l'espace a échoué.")
    } finally {
      setSubmitting(false)
    }
  }

  if (checking) {
    return (
      <AuthLayout
        kicker="Configuration initiale"
        title="Vérification du service"
        description="Veuillez patienter pendant la vérification de la base de données."
      >
        <div className="flex flex-col items-center gap-4 py-12">
          <div className="relative grid h-16 w-16 place-items-center">
            <span className="absolute inset-0 animate-spin rounded-full border-2 border-blue-500/20 border-t-blue-400" />
            <Loader2 size={26} className="animate-spin text-blue-300" />
          </div>
          <p className="text-sm font-semibold text-slate-300">Initialisation en cours…</p>
        </div>
      </AuthLayout>
    )
  }

  if (!setupRequired) {
    return (
      <AuthLayout
        kicker="Configuration initiale"
        title="Inscription initiale déjà effectuée"
        description="Cet établissement possède déjà un compte administrateur. Veuillez vous connecter."
      >
        <div className="animate-scale-in rounded-3xl border border-white/10 bg-white/[0.04] p-8 text-center">
          <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-2xl bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-300/25">
            <CheckCircle2 size={30} />
          </div>
          <h3 className="font-display text-xl font-extrabold text-white">Espace déjà configuré</h3>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-slate-400">
            Pour des raisons de sécurité, l'inscription initiale n'est autorisée qu'une seule fois sur
            cet établissement.
          </p>
          <Link
            to="/login"
            className="btn btn-primary mt-6 inline-flex items-center gap-2"
          >
            Retourner à la connexion
            <ArrowRight size={16} />
          </Link>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      kicker="Première configuration"
      title="Créez l'espace de votre établissement"
      description="Configurez votre école, renseignez les informations administratives et créez le compte du premier administrateur sécurisé."
      footerNote="La création du compte administrateur est réservée à la configuration initiale de l’établissement."
    >
      <div className="animate-fade-up">
        <div className="mb-7 flex items-start justify-between gap-4">
          <div>
            <div className="chip mb-4 w-fit">
              <ShieldCheck size={12} className="text-blue-300" />
              Configuration unique
            </div>
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-white">
              Créer votre espace scolaire
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Quelques informations suffisent pour initialiser votre établissement.
            </p>
          </div>
          <div className="hidden h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-blue-500/20 via-indigo-500/15 to-violet-500/20 text-blue-300 ring-1 ring-white/10 sm:grid">
            <GraduationCap size={22} />
          </div>
        </div>

        {error && (
          <div className="animate-fade-up mb-5 flex items-center gap-3 rounded-2xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            <AlertCircle size={17} className="shrink-0 text-rose-300" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Établissement */}
          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
            <div className="mb-5 flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-500/15 text-blue-300 ring-1 ring-blue-400/20">
                <Building2 size={18} />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-white">Établissement</h3>
                <p className="text-[11px] text-slate-500">Identité de votre école</p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="form-group">
                <label htmlFor="organization_name" className="form-label">Organisation</label>
                <div className="relative">
                  <input
                    id="organization_name"
                    name="organization_name"
                    value={formData.organization_name}
                    onChange={handleChange}
                    placeholder="Ex : Groupe Scolaire Horizon"
                    className="form-input pl-11"
                    autoComplete="organization"
                    required
                  />
                  <Building2 size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="school_name" className="form-label">École</label>
                <div className="relative">
                  <input
                    id="school_name"
                    name="school_name"
                    value={formData.school_name}
                    onChange={handleChange}
                    placeholder="Ex : Complexe Na Biso"
                    className="form-input pl-11"
                    required
                  />
                  <GraduationCap size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="academic_year" className="form-label">Année scolaire</label>
                <div className="relative">
                  <input
                    id="academic_year"
                    name="academic_year"
                    value={formData.academic_year}
                    onChange={handleChange}
                    placeholder="Ex : 2025-2026"
                    className="form-input pl-11"
                    required
                  />
                  <Calendar size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="currency" className="form-label">Devise principale</label>
                <div className="relative">
                  <select
                    id="currency"
                    name="currency"
                    value={formData.currency}
                    onChange={handleChange}
                    className="form-select pl-11"
                    required
                  >
                    <option value="USD">Dollar américain (USD)</option>
                    <option value="CDF">Franc congolais (CDF)</option>
                  </select>
                  <Coins size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
                </div>
              </div>
            </div>
          </section>

          {/* Compte administrateur */}
          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
            <div className="mb-5 flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-violet-500/15 text-violet-300 ring-1 ring-violet-400/20">
                <User size={18} />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-white">Compte administrateur</h3>
                <p className="text-[11px] text-slate-500">Premier accès sécurisé</p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="form-group">
                <label htmlFor="first_name" className="form-label">Prénom</label>
                <div className="relative">
                  <input
                    id="first_name"
                    name="first_name"
                    value={formData.first_name}
                    onChange={handleChange}
                    placeholder="Ex : Jean"
                    className="form-input pl-11"
                    autoComplete="given-name"
                    required
                  />
                  <User size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="last_name" className="form-label">Nom</label>
                <div className="relative">
                  <input
                    id="last_name"
                    name="last_name"
                    value={formData.last_name}
                    onChange={handleChange}
                    placeholder="Ex : Mukendi"
                    className="form-input pl-11"
                    autoComplete="family-name"
                    required
                  />
                  <User size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
                </div>
              </div>

              <div className="form-group sm:col-span-2">
                <label htmlFor="email" className="form-label">Adresse e-mail de connexion</label>
                <div className="relative">
                  <input
                    id="email"
                    name="email"
                    type="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="admin@ecole.cd"
                    className="form-input pl-11"
                    autoComplete="email"
                    required
                  />
                  <Mail size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="password" className="form-label">Mot de passe</label>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="••••••••••••"
                    className="form-input pl-11 pr-11"
                    autoComplete="new-password"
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

              <div className="form-group">
                <label htmlFor="password_confirm" className="form-label">Confirmer</label>
                <div className="relative">
                  <input
                    id="password_confirm"
                    name="password_confirm"
                    type={showConfirm ? 'text' : 'password'}
                    value={formData.password_confirm}
                    onChange={handleChange}
                    placeholder="••••••••••••"
                    className="form-input pl-11 pr-11"
                    autoComplete="new-password"
                    required
                  />
                  <Lock size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white"
                    aria-label={showConfirm ? 'Masquer la confirmation' : 'Afficher la confirmation'}
                  >
                    {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {formData.password_confirm.length > 0 && (
                  <p
                    className={`mt-1 flex items-center gap-1.5 text-[11px] font-semibold ${
                      passwordsMatch ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {passwordsMatch ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                    {passwordsMatch
                      ? 'Les mots de passe correspondent'
                      : 'Les mots de passe ne correspondent pas'}
                  </p>
                )}
              </div>
            </div>

            {/* Password strength */}
            {formData.password.length > 0 && (
              <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
                  <span className="text-slate-400">Force du mot de passe</span>
                  <span className={strength.text}>{strength.label}</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${strength.bar}`}
                    style={{ width: `${passwordScore * 20}%` }}
                  />
                </div>
                <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {PASSWORD_RULES.map((rule) => {
                    const valid = passwordChecks[rule.key]
                    return (
                      <div
                        key={rule.key}
                        className={`flex items-center gap-1.5 text-[11px] font-medium ${
                          valid ? 'text-emerald-300' : 'text-slate-500'
                        }`}
                      >
                        {valid ? <Check size={12} strokeWidth={3} /> : <XCircle size={12} />}
                        {rule.label}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </section>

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
                  <span>Création de l'espace sécurisé…</span>
                </>
              ) : (
                <>
                  <span>Créer mon espace sécurisé</span>
                  <ArrowRight size={17} className="transition-transform duration-300 group-hover:translate-x-0.5" />
                </>
              )}
            </span>
          </button>
        </form>

        <div className="mt-7 flex flex-col items-center gap-3 text-center">
          <p className="text-sm text-slate-400">
            Vous avez déjà un compte ?{' '}
            <Link
              to="/login"
              className="font-bold text-blue-300 underline decoration-blue-400/40 underline-offset-4 transition hover:text-blue-200"
            >
              Se connecter
            </Link>
          </p>
          <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Inscription initiale unique
            <span className="mx-1 text-slate-700">•</span>
            <span className="h-1.5 w-1.5 rounded-full bg-violet-400" />
            Mot de passe renforcé exigé
          </div>
        </div>
      </div>
    </AuthLayout>
  )
}
