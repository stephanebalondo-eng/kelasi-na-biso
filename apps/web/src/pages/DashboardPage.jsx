import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  GraduationCap,
  Users,
  Wallet,
  Layers,
  Plus,
  FileText,
  CalendarCheck,
  BookOpen,
  ArrowRight,
  Clock,
  CheckCircle2,
  TrendingUp,
  Database,
  LayoutDashboard,
  Sparkles,
  ClipboardCheck,
} from 'lucide-react'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { useApp } from '../context/AppContext.jsx'
import { displayDate, formatMoney } from '../lib/api.js'
import { PageHeader, StatCard, GlassCard, SectionTitle, StatusPill } from '../components/ui.jsx'

export function DashboardPage() {
  const { user, dashboard, setRecordModal } = useApp()
  const navigate = useNavigate()
  const [periodMonths, setPeriodMonths] = useState(6)
  const isDirector = user?.role === 'DIRECTOR'

  const counts = dashboard?.counts || {
    students: 0,
    staff: 0,
    classes: 0,
    monthly_revenue_minor: 0,
    currency: user?.currency || 'USD',
  }

  const attendance = dashboard?.attendance || {}
  const totalAtt = Object.values(attendance).reduce((sum, val) => sum + Number(val || 0), 0)
  const presentCount = Number(attendance.PRESENT || 0)
  const lateCount = Number(attendance.LATE || 0)
  const absentCount = Number(attendance.ABSENT || 0)
  const attendancePercent = totalAtt ? Math.round(((presentCount + lateCount) / totalAtt) * 1000) / 10 : 0

  const recentStudents = dashboard?.recent_students || []
  const activities = dashboard?.activities || []

  const chartData = useMemo(() => {
    const lookup = new Map(
      (dashboard?.enrollments_by_month || []).map((item) => [item.month, Number(item.total)])
    )
    const dataPoints = []
    const now = new Date()

    for (let offset = periodMonths - 1; offset >= 0; offset -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const name = new Intl.DateTimeFormat('fr-FR', { month: 'short' }).format(d)
      dataPoints.push({ name, month: key, total: lookup.get(key) || 0 })
    }
    return dataPoints
  }, [dashboard, periodMonths])

  const chartTotal = chartData.reduce((sum, item) => sum + item.total, 0)
  const todayLabel = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date())

  const handleOpenNewStudent = () => setRecordModal({ open: true, page: 'students' })

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Vue d'ensemble"
        title={`Bonjour, ${user?.first_name || 'Administrateur'}`}
        subtitle={isDirector
          ? `${todayLabel} — voici la situation en temps réel de ${user?.school_name || 'votre établissement'}.`
          : `${todayLabel} — voici le suivi de vos classes attribuées.`}
        icon={LayoutDashboard}
        tone="blue"
        actions={
          <>
            {isDirector ? (
              <button type="button" onClick={() => navigate('/reports')} className="btn btn-secondary">
                <FileText size={16} />
                <span>Rapport PDF</span>
              </button>
            ) : (
              <button type="button" onClick={() => navigate('/class-reports')} className="btn btn-secondary">
                <ClipboardCheck size={16} />
                <span>Compte rendu hebdomadaire</span>
              </button>
            )}
            <button type="button" onClick={handleOpenNewStudent} className="btn btn-primary">
              <Plus size={16} />
              <span>Nouvel élève</span>
            </button>
          </>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {isDirector ? (
          <>
            <StatCard
              icon={GraduationCap}
              tone="blue"
              label="Élèves inscrits"
              value={Number(counts.students || 0).toLocaleString('fr-FR')}
              hint="Dossiers actifs dans l'établissement"
              badge={<span className="badge badge-success"><Database size={10} /> SQLite</span>}
              onClick={() => navigate('/students')}
              delay="animate-fade-up stagger-1"
            />
            <StatCard
              icon={Users}
              tone="violet"
              label="Personnel actif"
              value={Number(counts.staff || 0).toLocaleString('fr-FR')}
              hint="Équipe pédagogique & administrative"
              badge={<span className="badge badge-purple"><Sparkles size={10} /> Équipe</span>}
              onClick={() => navigate('/teachers')}
              delay="animate-fade-up stagger-2"
            />
            <StatCard
              icon={Wallet}
              tone="emerald"
              label="Recettes du mois"
              value={formatMoney(counts.monthly_revenue_minor, counts.currency)}
              hint="Encaissements confirmés ce mois-ci"
              badge={<span className="badge badge-success"><TrendingUp size={10} /> +Live</span>}
              onClick={() => navigate('/payments')}
              delay="animate-fade-up stagger-3"
            />
            <StatCard
              icon={Layers}
              tone="amber"
              label="Classes actives"
              value={Number(counts.classes || 0).toLocaleString('fr-FR')}
              hint="Groupes scolaires en cours"
              badge={<span className="badge badge-warning"><CalendarCheck size={10} /> Actif</span>}
              onClick={() => navigate('/classes')}
              delay="animate-fade-up stagger-4"
            />
          </>
        ) : (
          <>
            <StatCard icon={GraduationCap} tone="blue" label="Élèves suivis" value={Number(counts.students || 0).toLocaleString('fr-FR')} hint="Élèves actifs de vos classes" badge={<span className="badge badge-success"><Database size={10} /> SQLite</span>} onClick={() => navigate('/students')} delay="animate-fade-up stagger-1" />
            <StatCard icon={Layers} tone="violet" label="Classes attribuées" value={Number(counts.classes || 0).toLocaleString('fr-FR')} hint="Classes dont vous êtes titulaire" delay="animate-fade-up stagger-2" />
            <StatCard icon={CalendarCheck} tone="emerald" label="Présences du jour" value={presentCount + lateCount} hint="Présents et retards enregistrés" onClick={() => navigate('/attendance')} delay="animate-fade-up stagger-3" />
            <StatCard icon={dashboard?.weekly_report_submitted ? CheckCircle2 : ClipboardCheck} tone="amber" label="Compte rendu" value={dashboard?.weekly_report_submitted ? 'Soumis' : 'À faire'} hint="Bilan hebdomadaire au directeur" onClick={() => navigate('/class-reports')} delay="animate-fade-up stagger-4" />
          </>
        )}
      </div>

      {/* Charts & Attendance */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <GlassCard className="flex flex-col p-6 lg:col-span-8 animate-fade-up stagger-2">
          <SectionTitle
            title="Inscriptions"
            subtitle="Nouvelles inscriptions par mois"
            action={
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">Total période</span>
                  <span className="font-display text-xl font-extrabold text-white">{chartTotal.toLocaleString('fr-FR')}</span>
                </div>
                <select
                  value={periodMonths}
                  onChange={(e) => setPeriodMonths(Number(e.target.value))}
                  className="form-select w-32 py-2 text-xs"
                >
                  <option value={6}>6 mois</option>
                  <option value={12}>12 mois</option>
                </select>
              </div>
            }
          />
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="inscriptionsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#60a5fa" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#60a5fa" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="inscriptionsStroke" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#60a5fa" />
                    <stop offset="100%" stopColor="#a78bfa" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'rgba(13,20,38,0.95)',
                    border: '1px solid rgba(148,163,184,0.2)',
                    borderRadius: '14px',
                    color: '#fff',
                    fontSize: '12px',
                    boxShadow: '0 20px 50px rgba(0,0,0,0.5)',
                  }}
                  formatter={(value) => [`${value} inscription(s)`, 'Total']}
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  stroke="url(#inscriptionsStroke)"
                  strokeWidth={2.5}
                  fill="url(#inscriptionsFill)"
                  dot={{ r: 3, fill: '#fff', stroke: '#818cf8', strokeWidth: 2 }}
                  activeDot={{ r: 5, fill: '#a78bfa' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard className="flex flex-col justify-between p-6 lg:col-span-4 animate-fade-up stagger-3">
          <div>
            <SectionTitle
              title="Présences du jour"
              subtitle={new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())}
              action={<CalendarCheck size={20} className="text-blue-300" />}
            />
            <div className="my-5 flex items-center justify-center">
              <div className="relative h-40 w-40">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="43" stroke="rgba(148,163,184,0.12)" strokeWidth="9" fill="transparent" />
                  <circle
                    cx="50"
                    cy="50"
                    r="43"
                    stroke="url(#attendanceGrad)"
                    strokeWidth="9"
                    strokeDasharray={`${attendancePercent * 2.7} 270`}
                    strokeLinecap="round"
                    fill="transparent"
                  />
                  <defs>
                    <linearGradient id="attendanceGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#60a5fa" />
                      <stop offset="100%" stopColor="#a78bfa" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-display text-3xl font-extrabold text-white">{attendancePercent}%</span>
                  <span className="mt-1 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">Présence</span>
                </div>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-4 text-center">
              {[
                { label: 'Présents', value: presentCount, dot: 'bg-blue-400' },
                { label: 'Retards', value: lateCount, dot: 'bg-amber-400' },
                { label: 'Absents', value: absentCount, dot: 'bg-rose-400' },
              ].map((item) => (
                <div key={item.label}>
                  <span className={`mx-auto mb-1.5 block h-2 w-2 rounded-full ${item.dot} shadow-[0_0_12px_currentColor]`} />
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{item.label}</p>
                  <p className="mt-0.5 font-display text-lg font-extrabold text-white">{item.value}</p>
                </div>
              ))}
            </div>
          </div>
          <button type="button" onClick={() => navigate('/attendance')} className="btn btn-secondary mt-6 w-full">
            <span>Gérer la feuille</span>
            <ArrowRight size={15} />
          </button>
        </GlassCard>
      </div>

      {/* Recent Students & Activities */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <GlassCard className="p-6 lg:col-span-7 animate-fade-up stagger-4">
          <SectionTitle
            title="Élèves récents"
            subtitle="Dernières inscriptions enregistrées"
            action={
              <button type="button" onClick={() => navigate('/students')} className="btn btn-ghost btn-sm">
                Voir tout <ArrowRight size={14} />
              </button>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-[11px] font-black uppercase tracking-[0.12em] text-slate-500">
                  <th className="pb-3 pr-4">Élève</th>
                  <th className="pb-3 pr-4">Classe</th>
                  <th className="pb-3 pr-4">Statut</th>
                  <th className="pb-3">Inscrit le</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {recentStudents.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-sm text-slate-500">
                      Aucun élève inscrit pour le moment.
                    </td>
                  </tr>
                ) : (
                  recentStudents.map((student, idx) => {
                    const initials = `${student.first_name?.[0] || ''}${student.last_name?.[0] || ''}`.toUpperCase()
                    const colors = [
                      'from-blue-500/30 to-indigo-500/20 text-blue-200',
                      'from-violet-500/30 to-fuchsia-500/20 text-violet-200',
                      'from-amber-500/30 to-orange-500/20 text-amber-200',
                      'from-emerald-500/30 to-cyan-500/20 text-emerald-200',
                    ]
                    return (
                      <tr key={student.id} className="transition hover:bg-white/[0.025]">
                        <td className="py-3.5 pr-4">
                          <div className="flex items-center gap-3">
                            <div className={`grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br ${colors[idx % colors.length]} text-[11px] font-black ring-1 ring-white/10`}>
                              {initials}
                            </div>
                            <div>
                              <p className="font-bold text-white">{student.first_name} {student.last_name}</p>
                              <p className="text-[10px] font-semibold text-slate-500">{student.student_code}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 pr-4 text-slate-300">{student.class_name || 'Non affecté'}</td>
                        <td className="py-3.5 pr-4"><StatusPill status={student.status} /></td>
                        <td className="py-3.5 text-slate-400">{displayDate(student.enrolled_at)}</td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </GlassCard>

        <GlassCard className="p-6 lg:col-span-5 animate-fade-up stagger-5">
          <SectionTitle title="Activités récentes" subtitle="Journal des dernières opérations" />
          <div className="max-h-[360px] space-y-4 overflow-y-auto pr-1">
            {activities.length === 0 ? (
              <div className="flex flex-col items-center py-10 text-center">
                <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-white/5 text-slate-500">
                  <Clock size={20} />
                </div>
                <p className="text-sm text-slate-500">Aucune activité enregistrée pour le moment.</p>
              </div>
            ) : (
              activities.map((act, idx) => {
                const icons = {
                  student: { icon: GraduationCap, color: 'from-blue-500/25 to-indigo-500/15 text-blue-300' },
                  payment: { icon: Wallet, color: 'from-emerald-500/25 to-cyan-500/15 text-emerald-300' },
                  attendance: { icon: CalendarCheck, color: 'from-amber-500/25 to-orange-500/15 text-amber-300' },
                  grade: { icon: BookOpen, color: 'from-violet-500/25 to-fuchsia-500/15 text-violet-300' },
                  document: { icon: FileText, color: 'from-sky-500/25 to-blue-500/15 text-sky-300' },
                  class: { icon: Layers, color: 'from-fuchsia-500/25 to-pink-500/15 text-fuchsia-300' },
                  staff: { icon: Users, color: 'from-indigo-500/25 to-violet-500/15 text-indigo-300' },
                }
                const conf = icons[act.resource_type] || { icon: Clock, color: 'from-slate-500/20 to-slate-700/10 text-slate-300' }
                const Icon = conf.icon

                return (
                  <div key={idx} className="group flex items-start gap-3 rounded-2xl border border-transparent p-2 transition hover:border-white/10 hover:bg-white/[0.03]">
                    <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${conf.color} ring-1 ring-white/10`}>
                      <Icon size={15} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-white">{act.action}</p>
                      <p className="mt-0.5 text-[11px] font-semibold capitalize text-slate-500">
                        {act.resource_type === 'student' && 'Élève'}
                        {act.resource_type === 'payment' && 'Paiement'}
                        {act.resource_type === 'attendance' && 'Présence'}
                        {act.resource_type === 'grade' && 'Résultat'}
                        {act.resource_type === 'document' && 'Document'}
                        {act.resource_type === 'class' && 'Classe'}
                        {act.resource_type === 'staff' && 'Personnel'}
                        {!['student', 'payment', 'attendance', 'grade', 'document', 'class', 'staff'].includes(act.resource_type) && act.resource_type}
                      </p>
                      <p className="mt-1 text-[10px] font-medium text-slate-600">
                        {new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(act.created_at.replace(' ', 'T') + 'Z'))}
                      </p>
                    </div>
                    <CheckCircle2 size={14} className="mt-1 text-emerald-400/60 opacity-0 transition group-hover:opacity-100" />
                  </div>
                )
              })
            )}
          </div>
        </GlassCard>
      </div>
    </div>
  )
}
