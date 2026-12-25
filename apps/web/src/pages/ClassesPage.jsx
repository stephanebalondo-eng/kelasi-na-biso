import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Layers,
  Download,
  Plus,
  Search,
  School,
  DoorOpen,
  Users,
  Gauge,
} from 'lucide-react'
import { useApp } from '../context/AppContext.jsx'
import { MODULES } from '../config/moduleConfig.js'
import { getModuleRows } from '../components/ModuleView.jsx'
import { todayString, downloadCsv } from '../lib/api.js'
import { api } from '../lib/api.js'
import { PageHeader, StatCard, GlassCard, StatusPill, ProgressBar, EmptyState } from '../components/ui.jsx'

const LEVEL_TONES = {
  Primaire: 'from-blue-500/30 to-indigo-500/20 text-blue-100',
  Secondaire: 'from-violet-500/30 to-fuchsia-500/20 text-violet-100',
  Humanitaire: 'from-emerald-500/30 to-cyan-500/20 text-emerald-100',
}

export function ClassesPage() {
  const { data, setRecordModal, showToast, refreshAll } = useApp()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [assigningId, setAssigningId] = useState(null)

  const classes = data?.classes || []
  const titularCandidates = (data?.teachers || []).filter(
    (teacher) => teacher.user_id && teacher.account_status === 'ACTIVE' && teacher.status === 'ACTIVE'
  )
  const rows = useMemo(() => getModuleRows('classes', data), [data])

  const stats = useMemo(() => {
    const active = classes.filter((c) => c.status === 'ACTIVE')
    const totalCapacity = active.reduce((sum, c) => sum + Number(c.capacity || 0), 0)
    const totalStudents = active.reduce((sum, c) => sum + Number(c.student_count || 0), 0)
    const occupancy = totalCapacity ? Math.round((totalStudents / totalCapacity) * 100) : 0
    const full = active.filter((c) => c.capacity && Number(c.student_count) / Number(c.capacity) >= 0.9).length
    return { total: classes.length, active: active.length, occupancy, full }
  }, [classes])

  const filtered = useMemo(() => {
    return classes.filter((c) => {
      const q = search.trim().toLowerCase()
      const matchSearch = !q || `${c.name} ${c.level} ${c.titular_name || ''} ${c.room || ''}`.toLowerCase().includes(q)
      const matchStatus = !statusFilter || c.status === statusFilter
      return matchSearch && matchStatus
    })
  }, [classes, search, statusFilter])

  const handleExport = () => {
    const headers = MODULES.classes.columns
    const csvRows = rows.map((r) => r.values)
    downloadCsv(`kelasi-classes-${todayString()}.csv`, [headers, ...csvRows])
    showToast(`${rows.length} classe(s) exportée(s) en CSV.`)
  }

  const handleTitularChange = async (classId, titularId) => {
    if (!titularId) return
    setAssigningId(classId)
    try {
      await api(`classes/${classId}`, {
        method: 'PATCH',
        body: JSON.stringify({ titular_id: titularId || null }),
      })
      await refreshAll('classes')
      showToast('Titulaire de la classe mis à jour.')
    } catch (error) {
      showToast(error.message || 'Impossible de modifier le titulaire.')
    } finally {
      setAssigningId(null)
    }
  }

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Organisation scolaire"
        title="Classes"
        subtitle="Effectifs, titulaires, salles et taux d'occupation des groupes."
        icon={Layers}
        tone="violet"
        actions={
          <>
            <button type="button" onClick={handleExport} className="btn btn-secondary">
              <Download size={16} /> Export CSV
            </button>
            <button type="button" onClick={() => setRecordModal({ open: true, page: 'classes' })} className="btn btn-primary">
              <Plus size={16} /> Créer une classe
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Layers} tone="violet" label="Classes" value={stats.total} hint="Tous groupes confondus" delay="animate-fade-up stagger-1" />
        <StatCard icon={School} tone="blue" label="Classes actives" value={stats.active} hint="Groupes en cours" onClick={() => setStatusFilter('ACTIVE')} delay="animate-fade-up stagger-2" />
        <StatCard icon={Gauge} tone="emerald" label="Occupation" value={`${stats.occupancy}%`} hint="Effectif / capacité" delay="animate-fade-up stagger-3" />
        <StatCard icon={Users} tone="amber" label="Classes saturées" value={stats.full} hint=">= 90% de capacité" delay="animate-fade-up stagger-4" />
      </div>

      <GlassCard className="panel-tight animate-fade-up stagger-2">
        <div className="flex flex-col gap-4 border-b border-white/10 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher une classe, niveau, salle…" className="form-input w-full py-2.5 pl-10 text-xs" />
          </div>
          <div className="flex items-center gap-3">
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="form-select w-36 py-2.5 text-xs">
              <option value="">Tous statuts</option>
              <option value="ACTIVE">Actif</option>
              <option value="INACTIVE">Inactif</option>
            </select>
            <span className="chip"><Layers size={12} /> {filtered.length} classe{filtered.length > 1 ? 's' : ''}</span>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon={Layers} title="Aucune classe trouvée" description="Créez une classe ou modifiez vos filtres." />
        ) : (
          <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((c, idx) => {
              const capacity = Number(c.capacity || 0)
              const count = Number(c.student_count || 0)
              const percent = capacity ? Math.round((count / capacity) * 100) : 0
              const tone = LEVEL_TONES[c.level] || 'from-slate-500/25 to-slate-700/15 text-slate-200'
              return (
                <div key={c.id} className={`group relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.035] p-5 transition duration-300 hover:-translate-y-1 hover:border-white/20 hover:bg-white/[0.055] animate-fade-up stagger-${Math.min(idx + 1, 6)}`}>
                  <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br from-blue-500/15 to-violet-500/10 blur-2xl transition group-hover:scale-125" />
                  <div className="relative">
                    <div className="flex items-start justify-between gap-3">
                      <div className={`grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br ${tone} ring-1 ring-white/10`}>
                        <School size={20} />
                      </div>
                      <StatusPill status={c.status} />
                    </div>
                    <h3 className="mt-4 font-display text-lg font-extrabold text-white">{c.name}</h3>
                    <p className="mt-1 text-xs font-semibold text-slate-500">{c.level} · {c.room || 'Salle non définie'}</p>
                    <div className="mt-4">
                      <label className="mb-1.5 block text-[10px] font-black uppercase tracking-[0.12em] text-slate-500">
                        Titulaire responsable
                      </label>
                      <select
                        value={c.titular_id || ''}
                        onChange={(event) => handleTitularChange(c.id, event.target.value)}
                        disabled={assigningId === c.id || titularCandidates.length === 0}
                        className="form-select w-full py-2 text-xs"
                      >
                        {!c.titular_id && <option value="">Choisissez un titulaire</option>}
                        {titularCandidates.map((teacher) => (
                          <option key={teacher.id} value={teacher.id}>
                            {teacher.first_name} {teacher.last_name}
                          </option>
                        ))}
                      </select>
                      {titularCandidates.length === 0 && (
                        <button
                          type="button"
                          onClick={() => navigate('/teachers')}
                          className="mt-2 text-[11px] font-semibold text-blue-300 hover:text-blue-200"
                        >
                          Créez d’abord un compte titulaire dans le module Personnel.
                        </button>
                      )}
                    </div>
                    <div className="mt-4 flex items-center gap-2 text-xs text-slate-400">
                      <Users size={13} className="text-slate-500" />
                      <span>{count} / {capacity} élèves</span>
                    </div>
                    <ProgressBar value={percent} tone={percent > 90 ? 'rose' : percent > 70 ? 'amber' : 'emerald'} className="mt-3" />
                    <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-[11px] font-semibold text-slate-500">
                      <span className="inline-flex items-center gap-1.5"><DoorOpen size={12} /> {c.room || '—'}</span>
                      <span>{percent}% occupé</span>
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
