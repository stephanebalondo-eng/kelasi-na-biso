import React, { useMemo, useState } from 'react'
import {
  Users,
  Download,
  Plus,
  Search,
  Briefcase,
  Mail,
  Phone,
  Building2,
  KeyRound,
  Copy,
  UserRoundCheck,
} from 'lucide-react'
import { useApp } from '../context/AppContext.jsx'
import { MODULES } from '../config/moduleConfig.js'
import { getModuleRows } from '../components/ModuleView.jsx'
import { todayString, downloadCsv } from '../lib/api.js'
import { api } from '../lib/api.js'
import { PageHeader, StatCard, GlassCard, StatusPill, EmptyState } from '../components/ui.jsx'

const AVATAR_TONES = [
  'from-blue-500/30 to-indigo-500/20 text-blue-100',
  'from-violet-500/30 to-fuchsia-500/20 text-violet-100',
  'from-emerald-500/30 to-cyan-500/20 text-emerald-100',
  'from-amber-500/30 to-orange-500/20 text-amber-100',
  'from-rose-500/30 to-pink-500/20 text-rose-100',
]

export function TeachersPage() {
  const { data, setRecordModal, showToast, refreshAll, accountCredentials, setAccountCredentials } = useApp()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const teachers = data?.teachers || []
  const rows = useMemo(() => getModuleRows('teachers', data), [data])

  const stats = useMemo(() => {
    const active = teachers.filter((t) => t.status === 'ACTIVE').length
    const departments = new Set(teachers.map((t) => t.department).filter(Boolean)).size
    const roles = new Set(teachers.map((t) => t.job_title).filter(Boolean)).size
    return { total: teachers.length, active, departments, roles }
  }, [teachers])

  const filtered = useMemo(() => {
    return teachers.filter((t) => {
      const q = search.trim().toLowerCase()
      const matchSearch = !q || `${t.first_name} ${t.last_name} ${t.job_title} ${t.department || ''} ${t.email || ''} ${t.phone || ''}`.toLowerCase().includes(q)
      const matchStatus = !statusFilter || t.status === statusFilter
      return matchSearch && matchStatus
    })
  }, [teachers, search, statusFilter])

  const handleExport = () => {
    const headers = MODULES.teachers.columns
    const csvRows = rows.map((r) => r.values)
    downloadCsv(`kelasi-personnel-${todayString()}.csv`, [headers, ...csvRows])
    showToast(`${rows.length} membre(s) exporté(s) en CSV.`)
  }

  const handleCreateAccount = async (teacher) => {
    const email = window.prompt(
      `Adresse de connexion pour ${teacher.first_name} ${teacher.last_name} :`,
      teacher.email || ''
    )
    if (email === null || !email.trim()) return
    try {
      const credentials = await api(`staff/${teacher.id}/account`, {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      })
      setAccountCredentials(credentials)
      await refreshAll('teachers')
      showToast('Compte titulaire créé. Le mot de passe provisoire ne sera affiché qu’une fois.')
    } catch (error) {
      showToast(error.message || 'Impossible de créer le compte titulaire.')
    }
  }

  const handleAccountStatus = async (teacher) => {
    const status = teacher.account_status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    try {
      await api(`staff/${teacher.id}/account`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      await refreshAll('teachers')
      showToast(status === 'ACTIVE' ? 'Compte titulaire réactivé.' : 'Compte titulaire suspendu.')
    } catch (error) {
      showToast(error.message || 'Impossible de modifier le compte titulaire.')
    }
  }

  const handleResetPassword = async (teacher) => {
    if (!window.confirm(`Réinitialiser le mot de passe de ${teacher.first_name} ${teacher.last_name} ?`)) return
    try {
      const credentials = await api(`staff/${teacher.id}/account/reset-password`, { method: 'POST' })
      setAccountCredentials(credentials)
      showToast('Mot de passe réinitialisé. Le titulaire devra le modifier à sa prochaine connexion.')
    } catch (error) {
      showToast(error.message || 'Impossible de réinitialiser le mot de passe.')
    }
  }

  const handleCopyCredentials = async () => {
    if (!accountCredentials) return
    try {
      await navigator.clipboard.writeText(
        `Connexion : ${accountCredentials.email}\nMot de passe provisoire : ${accountCredentials.initial_password}`
      )
      showToast('Identifiants copiés. Transmettez-les de manière privée.')
    } catch (error) {
      showToast('La copie a échoué. Sélectionnez les identifiants et copiez-les manuellement.')
    }
  }

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Équipe pédagogique"
        title="Personnel"
        subtitle="Enseignants et membres administratifs de l'établissement."
        icon={Users}
        tone="emerald"
        actions={
          <>
            <button type="button" onClick={handleExport} className="btn btn-secondary">
              <Download size={16} /> Export CSV
            </button>
            <button type="button" onClick={() => setRecordModal({ open: true, page: 'teachers' })} className="btn btn-primary">
              <Plus size={16} /> Ajouter un membre
            </button>
          </>
        }
      />

      {accountCredentials && (
        <div className="flex flex-col gap-4 rounded-2xl border border-amber-400/25 bg-amber-500/10 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-amber-100">Identifiants provisoires — affichés une seule fois</p>
            <p className="mt-1 text-xs text-amber-200/80">Transmettez-les en privé. Le titulaire devra choisir un nouveau mot de passe à sa première connexion.</p>
            <p className="mt-3 font-mono text-xs text-white">{accountCredentials.email}</p>
            <p className="mt-1 font-mono text-sm font-bold tracking-wide text-amber-100">{accountCredentials.initial_password}</p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={handleCopyCredentials} className="btn btn-secondary"><Copy size={15} /> Copier</button>
            <button type="button" onClick={() => setAccountCredentials(null)} className="btn btn-ghost">Masquer</button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} tone="emerald" label="Membres" value={stats.total} hint="Personnel enregistré" delay="animate-fade-up stagger-1" />
        <StatCard icon={Briefcase} tone="blue" label="Actifs" value={stats.active} hint="Disponibles aujourd'hui" onClick={() => setStatusFilter('ACTIVE')} delay="animate-fade-up stagger-2" />
        <StatCard icon={Building2} tone="violet" label="Départements" value={stats.departments} hint="Services distincts" delay="animate-fade-up stagger-3" />
        <StatCard icon={Mail} tone="amber" label="Fonctions" value={stats.roles} hint="Postes représentés" delay="animate-fade-up stagger-4" />
      </div>

      <GlassCard className="panel-tight animate-fade-up stagger-2">
        <div className="flex flex-col gap-4 border-b border-white/10 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher un membre, fonction, contact…" className="form-input w-full py-2.5 pl-10 text-xs" />
          </div>
          <div className="flex items-center gap-3">
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="form-select w-36 py-2.5 text-xs">
              <option value="">Tous statuts</option>
              <option value="ACTIVE">Actif</option>
              <option value="INACTIVE">Inactif</option>
            </select>
            <span className="chip"><Users size={12} /> {filtered.length} membre{filtered.length > 1 ? 's' : ''}</span>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon={Users} title="Aucun membre trouvé" description="Ajoutez un membre ou modifiez vos filtres." />
        ) : (
          <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((t, idx) => {
              const initials = `${t.first_name?.[0] || ''}${t.last_name?.[0] || ''}`.toUpperCase()
              return (
                <div key={t.id} className={`group relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.035] p-5 transition duration-300 hover:-translate-y-1 hover:border-white/20 hover:bg-white/[0.055] animate-fade-up stagger-${Math.min(idx + 1, 6)}`}>
                  <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br from-emerald-500/15 to-cyan-500/10 blur-2xl transition group-hover:scale-125" />
                  <div className="relative">
                    <div className="flex items-start justify-between gap-3">
                      <div className={`grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br ${AVATAR_TONES[idx % AVATAR_TONES.length]} text-sm font-black ring-1 ring-white/10`}>
                        {initials}
                      </div>
                      <StatusPill status={t.status} />
                    </div>
                    <h3 className="mt-4 font-display text-lg font-extrabold text-white">{t.first_name} {t.last_name}</h3>
                    <p className="mt-1 text-xs font-bold text-blue-300">{t.job_title}</p>
                    <p className="mt-1 text-xs text-slate-500">{t.department || 'Département non défini'}</p>
                    <div className="mt-4 space-y-2 border-t border-white/10 pt-3 text-xs text-slate-400">
                      {t.email && <p className="flex items-center gap-2 truncate"><Mail size={13} className="shrink-0 text-slate-500" /> {t.email}</p>}
                      {t.phone && <p className="flex items-center gap-2"><Phone size={13} className="shrink-0 text-slate-500" /> {t.phone}</p>}
                      {!t.email && !t.phone && <p className="text-slate-600">Aucun contact renseigné</p>}
                    </div>
                    <div className="mt-4 flex gap-2 border-t border-white/10 pt-3">
                      {!t.user_id ? (
                        <button
                          type="button"
                          onClick={() => handleCreateAccount(t)}
                          className="btn btn-secondary btn-sm"
                        >
                          <KeyRound size={14} /> Créer l’accès titulaire
                        </button>
                      ) : (
                        <>
                          <span className={`chip ${t.account_status === 'ACTIVE' ? 'text-emerald-300' : 'text-rose-300'}`}>
                            <UserRoundCheck size={12} />
                            {t.account_status === 'ACTIVE' ? 'Accès actif' : 'Accès suspendu'}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleAccountStatus(t)}
                            className="btn btn-ghost btn-sm"
                          >
                            {t.account_status === 'ACTIVE' ? 'Suspendre' : 'Réactiver'}
                          </button>
                          {t.account_status === 'ACTIVE' && (
                            <button
                              type="button"
                              onClick={() => handleResetPassword(t)}
                              className="btn btn-ghost btn-sm"
                            >
                              Réinitialiser
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </GlassCard>
    </div>
  )
}
