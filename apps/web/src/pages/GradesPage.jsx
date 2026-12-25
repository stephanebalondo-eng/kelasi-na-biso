import React, { useMemo, useState } from 'react'
import {
  BarChart3,
  Download,
  Plus,
  Search,
  BookOpen,
  GraduationCap,
  Layers,
  TrendingUp,
  CalendarDays,
} from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { useApp } from '../context/AppContext.jsx'
import { MODULES } from '../config/moduleConfig.js'
import { getModuleRows } from '../components/ModuleView.jsx'
import { displayDate, todayString, downloadCsv } from '../lib/api.js'
import { PageHeader, StatCard, GlassCard, EmptyState, ProgressBar } from '../components/ui.jsx'

export function GradesPage() {
  const { data, setRecordModal, showToast } = useApp()
  const [search, setSearch] = useState('')
  const [subjectFilter, setSubjectFilter] = useState('')

  const grades = data?.grades || []
  const report = data?.reports || {}
  const gradeSummary = report.grade_summary || {}
  const gradesBySubject = report.grades_by_subject || []
  const rows = useMemo(() => getModuleRows('grades', data), [data])

  const subjects = useMemo(() => [...new Set(grades.map((g) => g.subject).filter(Boolean))], [grades])

  const stats = useMemo(() => {
    const students = new Set(grades.map((g) => g.student_id)).size
    const best = grades.reduce((acc, g) => {
      const pct = g.maximum_hundredths ? (Number(g.score_hundredths) / Number(g.maximum_hundredths)) * 100 : 0
      return pct > acc ? pct : acc
    }, 0)
    return {
      total: grades.length,
      students,
      subjects: subjects.length,
      average: Number(gradeSummary.average_percent || 0),
      best: Math.round(best * 10) / 10,
    }
  }, [grades, subjects.length, gradeSummary])

  const chartData = useMemo(() => {
    return gradesBySubject.slice(0, 8).map((item) => ({
      name: item.subject,
      average: Number(item.average_percent || 0),
      total: Number(item.total || 0),
    }))
  }, [gradesBySubject])

  const filtered = useMemo(() => {
    return grades.filter((g) => {
      const q = search.trim().toLowerCase()
      const matchSearch = !q || `${g.assessment} ${g.first_name} ${g.last_name} ${g.subject} ${g.class_name || ''}`.toLowerCase().includes(q)
      const matchSubject = !subjectFilter || g.subject === subjectFilter
      return matchSearch && matchSubject
    })
  }, [grades, search, subjectFilter])

  const handleExport = () => {
    const headers = MODULES.grades.columns
    const csvRows = rows.map((r) => r.values)
    downloadCsv(`kelasi-notes-${todayString()}.csv`, [headers, ...csvRows])
    showToast(`${rows.length} résultat(s) exporté(s) en CSV.`)
  }

  const scorePercent = (g) => {
    const max = Number(g.maximum_hundredths || 0)
    if (!max) return 0
    return Math.round((Number(g.score_hundredths) / max) * 1000) / 10
  }

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Évaluations & bulletins"
        title="Notes & résultats"
        subtitle="Notes, moyennes par matière et performances des élèves."
        icon={BarChart3}
        tone="amber"
        actions={
          <>
            <button type="button" onClick={handleExport} className="btn btn-secondary">
              <Download size={16} /> Export CSV
            </button>
            <button type="button" onClick={() => setRecordModal({ open: true, page: 'grades' })} className="btn btn-primary">
              <Plus size={16} /> Ajouter un résultat
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={BookOpen} tone="amber" label="Évaluations" value={stats.total} hint="Notes enregistrées" delay="animate-fade-up stagger-1" />
        <StatCard icon={GraduationCap} tone="blue" label="Élèves évalués" value={stats.students} hint="Dossiers concernés" delay="animate-fade-up stagger-2" />
        <StatCard icon={Layers} tone="violet" label="Matières" value={stats.subjects} hint="Disciplines suivies" delay="animate-fade-up stagger-3" />
        <StatCard icon={TrendingUp} tone="emerald" label="Moyenne générale" value={`${stats.average}%`} hint={`Meilleure note : ${stats.best}%`} delay="animate-fade-up stagger-4" />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <GlassCard className="p-6 xl:col-span-5 animate-fade-up stagger-2">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-bold text-white">Moyennes par matière</h3>
              <p className="mt-1 text-xs text-slate-500">Performance globale des disciplines</p>
            </div>
            <BarChart3 size={20} className="text-amber-300" />
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} layout="vertical" margin={{ top: 0, right: 12, left: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="name" width={90} stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ backgroundColor: 'rgba(13,20,38,0.95)', border: '1px solid rgba(148,163,184,0.2)', borderRadius: '14px', color: '#fff', fontSize: '12px' }} formatter={(value) => [`${value}%`, 'Moyenne']} />
                <Bar dataKey="average" fill="#f59e0b" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard className="panel-tight xl:col-span-7 animate-fade-up stagger-3">
          <div className="flex flex-col gap-4 border-b border-white/10 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-sm">
              <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher une évaluation, élève, matière…" className="form-input w-full py-2.5 pl-10 text-xs" />
            </div>
            <select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} className="form-select w-44 py-2.5 text-xs">
              <option value="">Toutes les matières</option>
              {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          <div className="max-h-[430px] overflow-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="sticky top-0 bg-[#0d1426]">
                <tr className="border-b border-white/10 text-[11px] font-black uppercase tracking-[0.12em] text-slate-500">
                  <th className="px-5 py-3.5">Évaluation</th>
                  <th className="px-5 py-3.5">Élève</th>
                  <th className="px-5 py-3.5">Matière</th>
                  <th className="px-5 py-3.5">Résultat</th>
                  <th className="px-5 py-3.5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filtered.length === 0 ? (
                  <tr><td colSpan={5} className="p-0"><EmptyState icon={BookOpen} title="Aucun résultat" description="Aucune évaluation ne correspond à vos filtres." /></td></tr>
                ) : (
                  filtered.map((g) => {
                    const pct = scorePercent(g)
                    return (
                      <tr key={g.id} className="transition hover:bg-white/[0.025]">
                        <td className="px-5 py-4">
                          <p className="font-bold text-white">{g.assessment}</p>
                          <p className="mt-0.5 text-[11px] text-slate-500">{g.class_name || 'Non affecté'}</p>
                        </td>
                        <td className="px-5 py-4 text-slate-300">{g.first_name} {g.last_name}</td>
                        <td className="px-5 py-4"><span className="chip">{g.subject}</span></td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <span className="font-display text-sm font-extrabold text-white">{(Number(g.score_hundredths) / 100).toLocaleString('fr-FR')} / {(Number(g.maximum_hundredths) / 100).toLocaleString('fr-FR')}</span>
                            <ProgressBar value={pct} tone={pct >= 70 ? 'emerald' : pct >= 50 ? 'amber' : 'rose'} className="w-20" />
                          </div>
                        </td>
                        <td className="px-5 py-4 text-slate-400"><span className="inline-flex items-center gap-1.5"><CalendarDays size={13} /> {displayDate(g.assessed_at)}</span></td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </GlassCard>
      </div>
    </div>
  )
}
