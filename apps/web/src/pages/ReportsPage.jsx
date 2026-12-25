import React, { useMemo } from 'react'
import {
  Download,
  Printer,
  BarChart3,
  TrendingUp,
  GraduationCap,
  Users,
  Layers,
  Wallet,
  CalendarCheck,
  BookOpen,
  FileBarChart,
  Database,
} from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from 'recharts'
import { useApp } from '../context/AppContext.jsx'
import { formatMoney, todayString, downloadCsv } from '../lib/api.js'
import { buildInstitutionalReport, calculateAttendanceRate } from '../lib/reportPdf.js'
import { PageHeader, StatCard, GlassCard, SectionTitle, StatusPill, ProgressBar } from '../components/ui.jsx'

export function ReportsPage() {
  const { data, user, showToast } = useApp()
  const report = data?.reports || {}
  const gradeSummary = report.grade_summary || {}
  const gradesBySubject = report.grades_by_subject || []
  const paymentsByCurrency = report.payments_by_currency || []
  const enrollmentsByMonth = report.enrollments_by_month || []
  const attendanceHistory = report.attendance_history || {}
  const attendanceByMonth = attendanceHistory.by_month || []

  const activeStudents = (data?.students || []).filter((s) => s.status === 'ACTIVE').length
  const activeClasses = (data?.classes || []).filter((c) => c.status === 'ACTIVE').length
  const activeStaff = (data?.teachers || []).filter((s) => s.status === 'ACTIVE').length

  const attendanceRate = calculateAttendanceRate(attendanceHistory)

  const enrollmentChartData = useMemo(() => {
    return enrollmentsByMonth.slice(-8).map((item) => ({
      name: item.month,
      total: Number(item.total || 0),
    }))
  }, [enrollmentsByMonth])

  const attendanceChartData = useMemo(() => {
    return attendanceByMonth.slice(-8).map((item) => ({
      name: item.month,
      total: Number(item.total || 0),
      present: Number(item.present || 0),
      absent: Number(item.absent || 0),
    }))
  }, [attendanceByMonth])

  const handleExportPdf = () => {
    const printWindow = window.open('', '_blank')
    if (!printWindow) {
      showToast('Autorisez les fenêtres pop-up pour préparer le rapport PDF.')
      return
    }
    try {
      printWindow.opener = null
      printWindow.document.open()
      printWindow.document.write(buildInstitutionalReport({
        schoolName: user?.school_name,
        academicYear: user?.academic_year,
        report,
        activeStudents,
        activeClasses,
        activeStaff,
        classes: data?.classes || [],
      }))
      printWindow.document.close()
      showToast('Rapport préparé. Dans l’impression, choisissez « Enregistrer au format PDF ».')
    } catch (error) {
      console.error('Impossible de préparer le rapport PDF :', error)
      printWindow.close()
      showToast('Impossible de préparer le rapport PDF. Réessayez ou consultez la console.')
    }
  }

  const handleExportCsv = () => {
    const rows = [
      ['Indicateur', 'Valeur'],
      ['Élèves actifs', activeStudents],
      ['Classes actives', activeClasses],
      ['Personnel actif', activeStaff],
      ['Taux de présence', `${attendanceRate.toFixed(1)}%`],
      ['Moyenne générale', `${gradeSummary.average_percent || 0}%`],
      ...paymentsByCurrency.map((p) => [
        `Recettes confirmées (${p.currency})`,
        formatMoney(p.confirmed_minor, p.currency),
      ]),
    ]
    downloadCsv(`kelasi-rapport-${todayString()}.csv`, rows)
    showToast('Indicateurs exportés au format CSV.')
  }

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Rapports & analyses"
        title="Tableau de bord analytique"
        subtitle="Synthèse complète des indicateurs de performance de votre établissement."
        icon={FileBarChart}
        tone="indigo"
        actions={
          <>
            <button type="button" onClick={handleExportCsv} className="btn btn-secondary">
              <Download size={16} />
              <span>Exporter CSV</span>
            </button>
            <button type="button" onClick={handleExportPdf} className="btn btn-primary">
              <Printer size={16} />
              <span>Générer le PDF</span>
            </button>
          </>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={GraduationCap} tone="blue" label="Élèves actifs" value={activeStudents.toLocaleString('fr-FR')} hint={`${(data?.students || []).length} dossiers au total`} badge={<span className="badge badge-success"><Database size={10} /> Live</span>} delay="animate-fade-up stagger-1" />
        <StatCard icon={Layers} tone="violet" label="Classes actives" value={activeClasses.toLocaleString('fr-FR')} hint={`${(data?.classes || []).length} classes au total`} delay="animate-fade-up stagger-2" />
        <StatCard icon={Users} tone="emerald" label="Personnel actif" value={activeStaff.toLocaleString('fr-FR')} hint={`${(data?.teachers || []).length} dossiers du personnel`} delay="animate-fade-up stagger-3" />
        <StatCard icon={BookOpen} tone="amber" label="Moyenne générale" value={`${Number(gradeSummary.average_percent || 0).toLocaleString('fr-FR', { maximumFractionDigits: 1 })}%`} hint={`${gradeSummary.total || 0} évaluations actives`} delay="animate-fade-up stagger-4" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <GlassCard className="p-6 animate-fade-up stagger-2">
          <SectionTitle title="Évolution des inscriptions" subtitle="Nouvelles inscriptions par mois" action={<TrendingUp size={20} className="text-blue-300" />} />
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={enrollmentChartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="barFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#60a5fa" stopOpacity={0.95} />
                    <stop offset="100%" stopColor="#818cf8" stopOpacity={0.45} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: 'rgba(13,20,38,0.95)', border: '1px solid rgba(148,163,184,0.2)', borderRadius: '14px', color: '#fff', fontSize: '12px' }}
                  formatter={(value) => [`${value} inscription(s)`, 'Total']}
                />
                <Bar dataKey="total" fill="url(#barFill)" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard className="p-6 animate-fade-up stagger-3">
          <SectionTitle title="Tendance des présences" subtitle="Historique mensuel des présences" action={<CalendarCheck size={20} className="text-emerald-300" />} />
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={attendanceChartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: 'rgba(13,20,38,0.95)', border: '1px solid rgba(148,163,184,0.2)', borderRadius: '14px', color: '#fff', fontSize: '12px' }} />
                <Line type="monotone" dataKey="present" stroke="#34d399" strokeWidth={2.5} dot={{ r: 3, fill: '#fff', stroke: '#34d399', strokeWidth: 2 }} name="Présents" />
                <Line type="monotone" dataKey="absent" stroke="#fb7185" strokeWidth={2.5} dot={{ r: 3, fill: '#fff', stroke: '#fb7185', strokeWidth: 2 }} name="Absents" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>
      </div>

      {/* Detailed tables */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <GlassCard className="p-6 animate-fade-up stagger-4">
          <SectionTitle title="Résultats par matière" subtitle="Moyennes des évaluations" action={<BookOpen size={18} className="text-amber-300" />} />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-[11px] font-black uppercase tracking-[0.12em] text-slate-500">
                  <th className="pb-3 pr-4">Matière</th>
                  <th className="pb-3 pr-4">Évaluations</th>
                  <th className="pb-3">Moyenne</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {gradesBySubject.length === 0 ? (
                  <tr><td colSpan={3} className="py-8 text-center text-sm text-slate-500">Aucune évaluation enregistrée.</td></tr>
                ) : (
                  gradesBySubject.map((g, idx) => (
                    <tr key={idx} className="transition hover:bg-white/[0.025]">
                      <td className="py-3.5 pr-4 font-bold text-white">{g.subject}</td>
                      <td className="py-3.5 pr-4 text-slate-300">{g.total}</td>
                      <td className="py-3.5"><span className="badge badge-success">{g.average_percent}%</span></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </GlassCard>

        <GlassCard className="p-6 animate-fade-up stagger-5">
          <SectionTitle title="Synthèse financière" subtitle="Paiements confirmés et contrepassés" action={<Wallet size={18} className="text-emerald-300" />} />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-[11px] font-black uppercase tracking-[0.12em] text-slate-500">
                  <th className="pb-3 pr-4">Devise</th>
                  <th className="pb-3 pr-4">Confirmés</th>
                  <th className="pb-3 pr-4">Montant</th>
                  <th className="pb-3">Contrepassés</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {paymentsByCurrency.length === 0 ? (
                  <tr><td colSpan={4} className="py-8 text-center text-sm text-slate-500">Aucun paiement enregistré.</td></tr>
                ) : (
                  paymentsByCurrency.map((p, idx) => (
                    <tr key={idx} className="transition hover:bg-white/[0.025]">
                      <td className="py-3.5 pr-4 font-bold text-white">{p.currency}</td>
                      <td className="py-3.5 pr-4 text-slate-300">{p.confirmed_count}</td>
                      <td className="py-3.5 pr-4 font-bold text-emerald-300">{formatMoney(p.confirmed_minor, p.currency)}</td>
                      <td className="py-3.5 text-slate-400">{p.reversed_count}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </GlassCard>
      </div>

      {/* Class occupancy */}
      <GlassCard className="p-6 animate-fade-up stagger-6">
        <SectionTitle title="Occupation des classes" subtitle="Effectifs par rapport à la capacité" action={<BarChart3 size={18} className="text-violet-300" />} />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-[11px] font-black uppercase tracking-[0.12em] text-slate-500">
                <th className="pb-3 pr-4">Classe</th>
                <th className="pb-3 pr-4">Niveau</th>
                <th className="pb-3 pr-4">Effectif / Capacité</th>
                <th className="pb-3 pr-4 w-56">Occupation</th>
                <th className="pb-3">État</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {(data?.classes || []).map((c) => {
                const capacity = Number(c.capacity || 0)
                const count = Number(c.student_count || 0)
                const percent = capacity ? Math.round((count / capacity) * 100) : 0
                const tone = percent > 90 ? 'rose' : percent > 70 ? 'amber' : 'emerald'
                return (
                  <tr key={c.id} className="transition hover:bg-white/[0.025]">
                    <td className="py-3.5 pr-4 font-bold text-white">{c.name}</td>
                    <td className="py-3.5 pr-4 text-slate-300">{c.level}</td>
                    <td className="py-3.5 pr-4 text-slate-300">{count} / {capacity}</td>
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-3">
                        <ProgressBar value={percent} tone={tone} className="flex-1" />
                        <span className="w-10 text-right text-[11px] font-bold text-slate-400">{percent}%</span>
                      </div>
                    </td>
                    <td className="py-3.5"><StatusPill status={c.status} /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  )
}
