import React, { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  Loader2,
  Send,
} from 'lucide-react'
import { useApp } from '../context/AppContext.jsx'
import { api, displayDate } from '../lib/api.js'
import { EmptyState, GlassCard, PageHeader } from '../components/ui.jsx'

function mondayOf(date = new Date()) {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
  return `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`
}

const EMPTY_FORM = { summary: '', incidents: '', actions_taken: '', needs: '' }

export function ClassReportsPage() {
  const { user, data, refreshAll, showToast } = useApp()
  const isDirector = user?.role === 'DIRECTOR'
  const classes = data?.classes || []
  const reports = data?.classReports || []
  const [classId, setClassId] = useState('')
  const [weekStart, setWeekStart] = useState(mondayOf())
  const [form, setForm] = useState(EMPTY_FORM)
  const [reviewComments, setReviewComments] = useState({})
  const [saving, setSaving] = useState(false)
  const [reviewingId, setReviewingId] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!classId && classes[0]) setClassId(String(classes[0].id))
  }, [classId, classes])

  const currentReport = useMemo(
    () => reports.find((report) => String(report.class_id) === classId && report.week_start === weekStart),
    [reports, classId, weekStart]
  )

  useEffect(() => {
    setForm(currentReport
      ? {
          summary: currentReport.summary || '',
          incidents: currentReport.incidents || '',
          actions_taken: currentReport.actions_taken || '',
          needs: currentReport.needs || '',
        }
      : EMPTY_FORM)
    setError('')
  }, [currentReport])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      await api('class-reports', {
        method: 'POST',
        body: JSON.stringify({
          class_id: Number(classId),
          week_start: weekStart,
          ...form,
        }),
      })
      await refreshAll('class-reports')
      showToast('Compte rendu hebdomadaire transmis au directeur.')
    } catch (requestError) {
      setError(requestError.message || 'Impossible de transmettre le compte rendu.')
    } finally {
      setSaving(false)
    }
  }

  const handleReview = async (reportId) => {
    setReviewingId(reportId)
    setError('')
    try {
      await api(`class-reports/${reportId}/review`, {
        method: 'POST',
        body: JSON.stringify({ director_comment: reviewComments[reportId] || '' }),
      })
      await refreshAll('class-reports')
      showToast('Compte rendu traité. Le titulaire pourra consulter votre retour.')
    } catch (requestError) {
      setError(requestError.message || 'Impossible de traiter ce compte rendu.')
    } finally {
      setReviewingId(null)
    }
  }

  const updateField = (name, value) => setForm((previous) => ({ ...previous, [name]: value }))
  const pendingReports = reports.filter((report) => report.status === 'SUBMITTED')

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow={isDirector ? 'Pilotage pédagogique' : 'Suivi de classe'}
        title={isDirector ? 'Comptes rendus des classes' : 'Compte rendu hebdomadaire'}
        subtitle={isDirector
          ? 'Consultez les bilans transmis par les titulaires, répondez et marquez-les comme traités.'
          : 'Chaque semaine, transmettez au directeur le bilan, les difficultés et les besoins de votre classe.'}
        icon={ClipboardCheck}
        tone="indigo"
      />

      {error && (
        <div role="alert" className="flex items-center gap-3 rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3.5 text-xs font-semibold text-rose-200">
          <AlertCircle size={17} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isDirector ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <GlassCard className="flex items-center gap-4 p-5">
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-amber-500/15 text-amber-300"><Clock3 size={19} /></div>
              <div><p className="text-2xl font-extrabold text-white">{pendingReports.length}</p><p className="text-xs text-slate-400">À traiter</p></div>
            </GlassCard>
            <GlassCard className="flex items-center gap-4 p-5">
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-emerald-500/15 text-emerald-300"><CheckCircle2 size={19} /></div>
              <div><p className="text-2xl font-extrabold text-white">{reports.length - pendingReports.length}</p><p className="text-xs text-slate-400">Déjà traités</p></div>
            </GlassCard>
          </div>
          {reports.length === 0 ? (
            <GlassCard><EmptyState icon={ClipboardCheck} title="Aucun compte rendu reçu" description="Les bilans hebdomadaires des titulaires apparaîtront ici." /></GlassCard>
          ) : (
            <div className="space-y-4">
              {reports.map((report) => {
                const reviewed = report.status === 'REVIEWED'
                return (
                  <GlassCard key={report.id} className="space-y-5 p-5 sm:p-6">
                    <div className="flex flex-col gap-3 border-b border-white/10 pb-4 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="font-display text-lg font-extrabold text-white">{report.class_name}</p>
                        <p className="mt-1 text-xs text-slate-400">
                          {report.titular_name} · semaine du {displayDate(report.week_start)} · transmis le {displayDate(report.created_at)}
                        </p>
                      </div>
                      <span className={reviewed ? 'badge badge-success' : 'badge badge-warning'}>
                        {reviewed ? 'Traité' : 'À traiter'}
                      </span>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                      <ReportField label="Bilan de la semaine" value={report.summary} />
                      <ReportField label="Difficultés ou incidents" value={report.incidents} />
                      <ReportField label="Actions réalisées" value={report.actions_taken} />
                      <ReportField label="Besoins / décisions attendues" value={report.needs} />
                    </div>
                    {reviewed ? (
                      <div className="rounded-2xl border border-emerald-400/15 bg-emerald-500/[0.06] p-4">
                        <p className="text-[10px] font-black uppercase tracking-wider text-emerald-300">Retour du directeur</p>
                        <p className="mt-2 whitespace-pre-wrap text-sm text-slate-200">{report.director_comment || 'Compte rendu traité, sans commentaire.'}</p>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-end">
                        <div className="form-group flex-1">
                          <label className="form-label">Commentaire ou instruction (facultatif)</label>
                          <textarea
                            rows={2}
                            maxLength={2000}
                            value={reviewComments[report.id] || ''}
                            onChange={(event) => setReviewComments((previous) => ({ ...previous, [report.id]: event.target.value }))}
                            className="form-input resize-y"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleReview(report.id)}
                          disabled={reviewingId === report.id}
                          className="btn btn-primary"
                        >
                          {reviewingId === report.id ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                          Marquer comme traité
                        </button>
                      </div>
                    )}
                  </GlassCard>
                )
              })}
            </div>
          )}
        </>
      ) : classes.length === 0 ? (
        <GlassCard>
          <EmptyState icon={ClipboardCheck} title="Aucune classe attribuée" description="Demandez au directeur de vous attribuer une classe pour soumettre vos bilans." />
        </GlassCard>
      ) : (
        <>
          <GlassCard className="p-5 sm:p-7">
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="form-group">
                  <label htmlFor="report-class" className="form-label">Classe</label>
                  <select id="report-class" value={classId} onChange={(event) => setClassId(event.target.value)} className="form-select" required>
                    {classes.map((classItem) => <option key={classItem.id} value={classItem.id}>{classItem.name} · {classItem.level}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label htmlFor="report-week" className="form-label">Semaine (date du lundi)</label>
                  <input id="report-week" type="date" value={weekStart} onChange={(event) => setWeekStart(event.target.value)} className="form-input" required />
                </div>
              </div>
              {currentReport && (
                <div className={currentReport.status === 'REVIEWED'
                  ? 'rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200'
                  : 'rounded-xl border border-amber-400/20 bg-amber-500/10 px-4 py-3 text-xs text-amber-100'}>
                  {currentReport.status === 'REVIEWED'
                    ? `Le directeur a traité ce compte rendu${currentReport.reviewed_at ? ` le ${displayDate(currentReport.reviewed_at)}` : ''}. Il n’est plus modifiable.`
                    : 'Compte rendu transmis. Vous pouvez le compléter tant que le directeur ne l’a pas traité.'}
                  {currentReport.director_comment && <p className="mt-2 whitespace-pre-wrap">{currentReport.director_comment}</p>}
                </div>
              )}
              <div className="form-group">
                <label htmlFor="report-summary" className="form-label">Bilan général de la semaine</label>
                <textarea id="report-summary" rows={4} maxLength={2000} value={form.summary} onChange={(event) => updateField('summary', event.target.value)} className="form-input resize-y" required disabled={currentReport?.status === 'REVIEWED'} />
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <ReportInput id="report-incidents" label="Difficultés / incidents" value={form.incidents} onChange={(value) => updateField('incidents', value)} disabled={currentReport?.status === 'REVIEWED'} />
                <ReportInput id="report-actions" label="Actions réalisées" value={form.actions_taken} onChange={(value) => updateField('actions_taken', value)} disabled={currentReport?.status === 'REVIEWED'} />
                <ReportInput id="report-needs" label="Besoins / décisions" value={form.needs} onChange={(value) => updateField('needs', value)} disabled={currentReport?.status === 'REVIEWED'} />
              </div>
              {currentReport?.status !== 'REVIEWED' && (
                <div className="flex justify-end border-t border-white/10 pt-5">
                  <button type="submit" disabled={saving} className="btn btn-primary">
                    {saving ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                    {saving ? 'Transmission…' : currentReport ? 'Mettre à jour le compte rendu' : 'Transmettre au directeur'}
                  </button>
                </div>
              )}
            </form>
          </GlassCard>

          <div className="space-y-3">
            <h2 className="font-display text-sm font-bold text-white">Historique des comptes rendus</h2>
            {reports.length === 0 ? (
              <GlassCard><EmptyState icon={ClipboardCheck} title="Aucun historique" description="Votre premier compte rendu apparaîtra ici après transmission." /></GlassCard>
            ) : reports.map((report) => (
              <GlassCard key={report.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-bold text-white">{report.class_name} · semaine du {displayDate(report.week_start)}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-400">{report.summary}</p>
                  {report.director_comment && <p className="mt-2 text-xs text-emerald-200">Retour du directeur : {report.director_comment}</p>}
                </div>
                <span className={report.status === 'REVIEWED' ? 'badge badge-success' : 'badge badge-warning'}>
                  {report.status === 'REVIEWED' ? 'Traité' : 'En attente'}
                </span>
              </GlassCard>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function ReportField({ label, value }) {
  return (
    <div>
      <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">{label}</p>
      <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-200">{value || '—'}</p>
    </div>
  )
}

function ReportInput({ id, label, value, onChange, disabled }) {
  return (
    <div className="form-group">
      <label htmlFor={id} className="form-label">{label}</label>
      <textarea id={id} rows={4} maxLength={3000} value={value} onChange={(event) => onChange(event.target.value)} className="form-input resize-y" disabled={disabled} />
    </div>
  )
}
