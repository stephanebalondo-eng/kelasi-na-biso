import React, { useMemo, useState } from 'react'
import {
  GraduationCap,
  Users,
  Layers,
  Download,
  Plus,
  Search,
  UserCheck,
  School,
  CalendarDays,
} from 'lucide-react'
import { useApp } from '../context/AppContext.jsx'
import { MODULES } from '../config/moduleConfig.js'
import { getModuleRows } from '../components/ModuleView.jsx'
import { displayDate, todayString, downloadCsv } from '../lib/api.js'
import { PageHeader, StatCard, GlassCard, StatusPill, EmptyState } from '../components/ui.jsx'

const AVATAR_TONES = [
  'from-blue-500/30 to-indigo-500/20 text-blue-100',
  'from-violet-500/30 to-fuchsia-500/20 text-violet-100',
  'from-emerald-500/30 to-cyan-500/20 text-emerald-100',
  'from-amber-500/30 to-orange-500/20 text-amber-100',
  'from-rose-500/30 to-pink-500/20 text-rose-100',
]

export function StudentsPage() {
  const { data, setRecordModal, showToast } = useApp()
  const [search, setSearch] = useState('')
  const [classFilter, setClassFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const students = data?.students || []
  const classes = data?.classes || []
  const rows = useMemo(() => getModuleRows('students', data), [data])

  const stats = useMemo(() => {
    const active = students.filter((s) => s.status === 'ACTIVE').length
    const inactive = students.length - active
    const assigned = students.filter((s) => s.class_id).length
    return { total: students.length, active, inactive, assigned }
  }, [students])

  const filtered = useMemo(() => {
    return rows.filter((row) => {
      const raw = row.raw
      const q = search.trim().toLowerCase()
      const matchSearch =
        !q ||
        `${raw.first_name} ${raw.last_name} ${raw.student_code} ${raw.guardian_name || ''}`
          .toLowerCase()
          .includes(q)
      const matchClass = !classFilter || String(raw.class_id || '') === String(classFilter)
      const matchStatus = !statusFilter || raw.status === statusFilter
      return matchSearch && matchClass && matchStatus
    })
  }, [rows, search, classFilter, statusFilter])

  const handleExport = () => {
    const headers = MODULES.students.columns
    const csvRows = filtered.map((r) => r.values)
    downloadCsv(`kelasi-eleves-${todayString()}.csv`, [headers, ...csvRows])
    showToast(`${filtered.length} élève(s) exporté(s) en CSV.`)
  }

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Gestion des inscriptions"
        title="Élèves"
        subtitle="Dossiers scolaires, classes, responsables et statuts des élèves."
        icon={GraduationCap}
        tone="blue"
        actions={
          <>
            <button type="button" onClick={handleExport} className="btn btn-secondary">
              <Download size={16} /> Export CSV
            </button>
            <button type="button" onClick={() => setRecordModal({ open: true, page: 'students' })} className="btn btn-primary">
              <Plus size={16} /> Nouvel élève
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={GraduationCap} tone="blue" label="Total élèves" value={stats.total} hint="Tous dossiers confondus" onClick={() => setStatusFilter('')} delay="animate-fade-up stagger-1" />
        <StatCard icon={UserCheck} tone="emerald" label="Élèves actifs" value={stats.active} hint="Inscriptions valides" onClick={() => setStatusFilter('ACTIVE')} delay="animate-fade-up stagger-2" />
        <StatCard icon={Users} tone="amber" label="Non affectés" value={stats.total - stats.assigned} hint="Sans classe attribuée" onClick={() => setClassFilter('')} delay="animate-fade-up stagger-3" />
        <StatCard icon={Layers} tone="violet" label="Classes" value={classes.length} hint="Groupes disponibles" delay="animate-fade-up stagger-4" />
      </div>

      <GlassCard className="panel-tight animate-fade-up stagger-2">
        <div className="flex flex-col gap-4 border-b border-white/10 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un élève, code, responsable…"
              className="form-input w-full py-2.5 pl-10 text-xs"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className="form-select w-44 py-2.5 text-xs">
              <option value="">Toutes les classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="form-select w-36 py-2.5 text-xs">
              <option value="">Tous statuts</option>
              <option value="ACTIVE">Actif</option>
              <option value="INACTIVE">Inactif</option>
              <option value="PENDING">En attente</option>
            </select>
            <span className="chip"><School size={12} /> {filtered.length} résultat{filtered.length > 1 ? 's' : ''}</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.02] text-[11px] font-black uppercase tracking-[0.12em] text-slate-500">
                <th className="px-5 py-3.5">Élève</th>
                <th className="px-5 py-3.5">Classe</th>
                <th className="px-5 py-3.5">Responsable</th>
                <th className="px-5 py-3.5">Genre</th>
                <th className="px-5 py-3.5">Statut</th>
                <th className="px-5 py-3.5">Inscrit le</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-0">
                    <EmptyState icon={GraduationCap} title="Aucun élève trouvé" description="Modifiez la recherche ou ajoutez un nouvel élève." />
                  </td>
                </tr>
              ) : (
                filtered.map((row, idx) => {
                  const s = row.raw
                  const initials = `${s.first_name?.[0] || ''}${s.last_name?.[0] || ''}`.toUpperCase()
                  return (
                    <tr key={row.id} className="transition hover:bg-white/[0.025]">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className={`grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br ${AVATAR_TONES[idx % AVATAR_TONES.length]} text-xs font-black ring-1 ring-white/10`}>
                            {initials}
                          </div>
                          <div>
                            <p className="font-bold text-white">{s.first_name} {s.last_name}</p>
                            <p className="mt-0.5 font-mono text-[10px] font-semibold text-slate-500">{s.student_code}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span className="chip">{s.class_name || 'Non affecté'}</span>
                      </td>
                      <td className="px-5 py-4 text-slate-300">{s.guardian_name || '—'}</td>
                      <td className="px-5 py-4 text-slate-400">{s.gender === 'F' ? 'Féminin' : s.gender === 'M' ? 'Masculin' : '—'}</td>
                      <td className="px-5 py-4"><StatusPill status={s.status} /></td>
                      <td className="px-5 py-4 text-slate-400"><span className="inline-flex items-center gap-1.5"><CalendarDays size={13} /> {displayDate(s.enrolled_at || s.created_at)}</span></td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-white/10 bg-white/[0.02] px-5 py-3.5 text-xs text-slate-400">
          <span>{filtered.length} élève(s) affiché(s) sur {students.length}</span>
          <span className="font-bold text-emerald-300">Données synchronisées</span>
        </div>
      </GlassCard>
    </div>
  )
}
