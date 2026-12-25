import React, { useEffect, useState } from 'react'
import {
  Building2,
  Calendar,
  Globe,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Settings2,
  ShieldCheck,
  Database,
} from 'lucide-react'
import { useApp } from '../context/AppContext.jsx'
import { api } from '../lib/api.js'
import { PageHeader, GlassCard } from '../components/ui.jsx'

export function SettingsPage() {
  const { data, refreshAll, refreshCurrentUser, showToast } = useApp()
  const [formData, setFormData] = useState({
    organization_name: '',
    school_name: '',
    academic_year: '',
    currency: 'USD',
    timezone: 'Africa/Kinshasa',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    if (data?.settings) {
      setFormData({
        organization_name: data.settings.organization_name || '',
        school_name: data.settings.school_name || '',
        academic_year: data.settings.academic_year || '',
        currency: data.settings.currency || 'USD',
        timezone: data.settings.timezone || 'Africa/Kinshasa',
      })
    }
  }, [data?.settings])

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    if (error) setError('')
    if (success) setSuccess(false)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess(false)
    setSaving(true)
    try {
      await api('settings', {
        method: 'POST',
        body: JSON.stringify(formData),
      })
      await refreshCurrentUser()
      await refreshAll('settings')
      setSuccess(true)
      showToast('Paramètres de l’établissement mis à jour.')
    } catch (err) {
      setError(err.message || 'Erreur lors de la mise à jour des paramètres.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Configuration"
        title="Paramètres de l'établissement"
        subtitle="Gérez les informations administratives, la devise et le fuseau horaire de votre école."
        icon={Settings2}
        tone="slate"
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <GlassCard className="p-6 sm:p-8 animate-fade-up stagger-1">
          {error && (
            <div className="mb-6 flex items-center gap-3 rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3.5 text-xs font-semibold text-rose-200">
              <AlertCircle size={18} className="shrink-0 text-rose-300" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="mb-6 flex items-center gap-3 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-4 py-3.5 text-xs font-semibold text-emerald-200">
              <CheckCircle2 size={18} className="shrink-0 text-emerald-300" />
              <span>Les paramètres ont été enregistrés avec succès.</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-8">
            <section>
              <div className="mb-5 flex items-center gap-3">
                <div className="grid h-9 w-9 place-items-center rounded-xl bg-blue-500/15 text-blue-300 ring-1 ring-blue-400/20">
                  <Building2 size={16} />
                </div>
                <div>
                  <h2 className="font-display text-sm font-bold text-white">Informations générales</h2>
                  <p className="text-xs text-slate-500">Identité de l'organisation et de l'établissement.</p>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div className="form-group">
                  <label className="form-label">Organisation</label>
                  <input name="organization_name" value={formData.organization_name} onChange={handleChange} placeholder="Ex: Groupe Scolaire Horizon" className="form-input" required />
                </div>
                <div className="form-group">
                  <label className="form-label">Établissement</label>
                  <input name="school_name" value={formData.school_name} onChange={handleChange} placeholder="Ex: Complexe Scolaire Na Biso" className="form-input" required />
                </div>
              </div>
            </section>

            <div className="divider-glow" />

            <section>
              <div className="mb-5 flex items-center gap-3">
                <div className="grid h-9 w-9 place-items-center rounded-xl bg-violet-500/15 text-violet-300 ring-1 ring-violet-400/20">
                  <Calendar size={16} />
                </div>
                <div>
                  <h2 className="font-display text-sm font-bold text-white">Calendrier & préférences</h2>
                  <p className="text-xs text-slate-500">Année scolaire, devise et fuseau horaire.</p>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div className="form-group">
                  <label className="form-label">Année scolaire</label>
                  <input name="academic_year" value={formData.academic_year} onChange={handleChange} placeholder="Ex: 2025-2026" className="form-input" required />
                </div>
                <div className="form-group">
                  <label className="form-label">Devise principale</label>
                  <select name="currency" value={formData.currency} onChange={handleChange} className="form-select" required>
                    <option value="USD">Dollar américain (USD)</option>
                    <option value="CDF">Franc congolais (CDF)</option>
                  </select>
                </div>
                <div className="form-group md:col-span-2">
                  <label className="form-label flex items-center gap-1.5">
                    <Globe size={14} className="text-slate-400" /> Fuseau horaire
                  </label>
                  <input name="timezone" value={formData.timezone} onChange={handleChange} placeholder="Ex: Africa/Kinshasa" className="form-input" required />
                  <p className="mt-1 text-[11px] text-slate-500">Format IANA (ex: Africa/Kinshasa, Europe/Paris).</p>
                </div>
              </div>
            </section>

            <div className="flex flex-col gap-3 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-end">
              <button type="button" onClick={() => window.location.reload()} className="btn btn-secondary">
                Annuler
              </button>
              <button type="submit" disabled={saving} className="btn btn-primary">
                {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                <span>{saving ? 'Enregistrement…' : 'Enregistrer les paramètres'}</span>
              </button>
            </div>
          </form>
        </GlassCard>

        <div className="space-y-6">
          <GlassCard className="relative overflow-hidden p-6 animate-fade-up stagger-2">
            <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-gradient-to-br from-blue-500/25 to-violet-500/20 blur-2xl" />
            <div className="relative">
              <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-blue-500 to-violet-600 text-white shadow-lg ring-1 ring-white/20">
                <ShieldCheck size={22} />
              </div>
              <h3 className="font-display text-lg font-bold text-white">Sécurité des données</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                Les paramètres sont enregistrés dans la base de données de l’établissement. Vérifiez les règles de confidentialité et de sauvegarde de votre hébergement.
              </p>
              <div className="mt-5 flex items-center gap-2 text-xs font-bold text-emerald-300">
                <Database size={14} /> Base de données synchronisée
              </div>
            </div>
          </GlassCard>

          <GlassCard className="p-6 animate-fade-up stagger-3">
            <h3 className="font-display text-sm font-bold text-white">Résumé</h3>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-500">Organisation</span>
                <span className="max-w-[180px] truncate font-bold text-white">{formData.organization_name || '—'}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-500">Établissement</span>
                <span className="max-w-[180px] truncate font-bold text-white">{formData.school_name || '—'}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-500">Année</span>
                <span className="font-bold text-white">{formData.academic_year || '—'}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-500">Devise</span>
                <span className="font-bold text-white">{formData.currency}</span>
              </div>
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  )
}
