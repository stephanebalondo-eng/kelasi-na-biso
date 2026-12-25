import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CalendarCheck,
  Users,
  CheckCircle2,
  Clock,
  XCircle,
  HelpCircle,
  Save,
  Loader2,
  CheckCheck,
  AlertCircle,
  Layers,
} from 'lucide-react'
import { useApp } from '../context/AppContext.jsx'
import { api, todayString } from '../lib/api.js'
import { PageHeader, GlassCard, EmptyState, ProgressBar } from '../components/ui.jsx'

const STATUS_OPTIONS = [
  { value: 'PRESENT', label: 'Présent', icon: CheckCircle2, active: 'border-blue-400/60 bg-blue-500/20 text-blue-200 shadow-[0_0_20px_rgba(59,130,246,0.25)]', idle: 'border-white/10 bg-white/[0.03] text-slate-500 hover:text-blue-200 hover:border-blue-400/30' },
  { value: 'LATE', label: 'Retard', icon: Clock, active: 'border-amber-400/60 bg-amber-500/20 text-amber-200 shadow-[0_0_20px_rgba(251,191,36,0.25)]', idle: 'border-white/10 bg-white/[0.03] text-slate-500 hover:text-amber-200 hover:border-amber-400/30' },
  { value: 'ABSENT', label: 'Absent', icon: XCircle, active: 'border-rose-400/60 bg-rose-500/20 text-rose-200 shadow-[0_0_20px_rgba(251,113,133,0.25)]', idle: 'border-white/10 bg-white/[0.03] text-slate-500 hover:text-rose-200 hover:border-rose-400/30' },
  { value: 'EXCUSED', label: 'Excusé', icon: HelpCircle, active: 'border-violet-400/60 bg-violet-500/20 text-violet-200 shadow-[0_0_20px_rgba(167,139,250,0.25)]', idle: 'border-white/10 bg-white/[0.03] text-slate-500 hover:text-violet-200 hover:border-violet-400/30' },
]

export function AttendancePage() {
  const { data, attendanceState, setAttendanceState, showToast, refreshAll } = useApp()
  const navigate = useNavigate()
  const [loadingDate, setLoadingDate] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const classes = useMemo(
    () => (data?.classes || []).filter((c) => c.status === 'ACTIVE'),
    [data?.classes]
  )

  const currentClassId = attendanceState.classId || (classes[0]?.id ? String(classes[0].id) : '')
  const currentDate = attendanceState.date || todayString()

  const students = useMemo(() => {
    return (attendanceState.records || []).filter(
      (s) => String(s.class_id) === String(currentClassId)
    )
  }, [attendanceState.records, currentClassId])

  useEffect(() => {
    if (!attendanceState.classId && classes.length > 0) {
      setAttendanceState((prev) => ({ ...prev, classId: String(classes[0].id) }))
    }
  }, [classes, attendanceState.classId, setAttendanceState])

  const counts = useMemo(() => {
    const c = { PRESENT: 0, LATE: 0, ABSENT: 0, EXCUSED: 0, UNRECORDED: 0 }
    students.forEach((s) => {
      const status = s.status || 'UNRECORDED'
      c[status] = (c[status] || 0) + 1
    })
    return c
  }, [students])

  const totalStudents = students.length
  const recordedCount = totalStudents - counts.UNRECORDED
  const completion = totalStudents ? Math.round((recordedCount / totalStudents) * 100) : 0

  const handleStatusChange = (studentId, status) => {
    setAttendanceState((prev) => ({
      ...prev,
      dirty: true,
      records: prev.records.map((r) =>
        String(r.student_id) === String(studentId) ? { ...r, status } : r
      ),
    }))
  }

  const handleNoteChange = (studentId, note) => {
    setAttendanceState((prev) => ({
      ...prev,
      dirty: true,
      records: prev.records.map((r) =>
        String(r.student_id) === String(studentId) ? { ...r, note } : r
      ),
    }))
  }

  const handleMarkAllPresent = () => {
    setAttendanceState((prev) => ({
      ...prev,
      dirty: true,
      records: prev.records.map((r) =>
        String(r.class_id) === String(currentClassId) && !r.status
          ? { ...r, status: 'PRESENT' }
          : r
      ),
    }))
    showToast('Tous les élèves non renseignés ont été marqués présents.')
  }

  const confirmDiscard = () => {
    if (!attendanceState.dirty) return true
    return window.confirm('Les modifications non enregistrées seront perdues. Continuer ?')
  }

  const handleClassChange = async (e) => {
    const newClassId = e.target.value
    if (!confirmDiscard()) {
      e.target.value = currentClassId
      return
    }
    setAttendanceState((prev) => ({ ...prev, classId: newClassId, dirty: false }))
    await loadDate(currentDate)
  }

  const handleDateChange = async (e) => {
    const newDate = e.target.value
    if (!newDate || !confirmDiscard()) {
      e.target.value = currentDate
      return
    }
    await loadDate(newDate)
  }

  const loadDate = async (date) => {
    setLoadingDate(true)
    setError('')
    try {
      const res = await api(`attendance?date=${encodeURIComponent(date)}`)
      setAttendanceState((prev) => ({
        ...prev,
        date: res.date,
        records: res.records,
        dirty: false,
      }))
    } catch (err) {
      setError(err.message)
    } finally {
      setLoadingDate(false)
    }
  }

  const handleSaveSheet = async () => {
    setError('')
    const classStudents = students
    if (classStudents.length === 0) {
      setError('Cette classe ne contient aucun élève actif à enregistrer.')
      return
    }
    const incomplete = classStudents.filter((s) => !s.status)
    if (incomplete.length > 0) {
      setError(`Veuillez renseigner le statut des ${incomplete.length} élève(s) restant(s) avant d'enregistrer.`)
      return
    }

    setSaving(true)
    try {
      const payloadRecords = classStudents.map((s) => ({
        student_id: Number(s.student_id),
        status: s.status,
        note: (s.note || '').trim(),
      }))
      const result = await api('attendance/bulk', {
        method: 'POST',
        body: JSON.stringify({
          class_id: Number(currentClassId),
          date: currentDate,
          records: payloadRecords,
        }),
      })
      await loadDate(currentDate)
      await refreshAll('attendance')
      showToast(`${result.saved} présence(s) enregistrée(s) avec succès.`)
    } catch (err) {
      setError(err.message || 'Erreur lors de l’enregistrement de la feuille.')
    } finally {
      setSaving(false)
    }
  }

  const selectedClass = classes.find((c) => String(c.id) === String(currentClassId))

  if (classes.length === 0) {
    return (
      <div className="mx-auto max-w-xl animate-fade-up">
        <GlassCard className="p-10">
          <EmptyState
            icon={CalendarCheck}
            title="Aucune classe active"
            description="Créez ou réactivez une classe depuis le module Classes avant de pouvoir établir une feuille de présence."
            action={
              <button type="button" className="btn btn-primary" onClick={() => navigate('/classes')}>
                <Layers size={16} /> Gérer les classes
              </button>
            }
          />
        </GlassCard>
      </div>
    )
  }

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Feuille quotidienne"
        title={selectedClass?.name || 'Présences'}
        subtitle={`${selectedClass?.level || 'Classe'} · ${totalStudents} élève${totalStudents > 1 ? 's' : ''} · ${currentDate}`}
        icon={CalendarCheck}
        tone="amber"
        actions={
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="form-group">
              <label className="form-label text-[11px]">Classe</label>
              <select className="form-select w-52 py-2.5 text-xs" value={currentClassId} onChange={handleClassChange}>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} · {c.level}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label text-[11px]">Date</label>
              <input type="date" className="form-input w-40 py-2.5 text-xs" value={currentDate} onChange={handleDateChange} disabled={loadingDate} />
            </div>
          </div>
        }
      />

      {error && (
        <div className="flex animate-fade-up items-center gap-3 rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3.5 text-xs font-semibold text-rose-200">
          <AlertCircle size={18} className="shrink-0 text-rose-300" />
          <span>{error}</span>
        </div>
      )}

      {/* Completion + summary */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <GlassCard className="p-5 xl:col-span-4 animate-fade-up stagger-1">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-500">Progression</p>
              <p className="mt-2 font-display text-3xl font-extrabold text-white">{completion}%</p>
            </div>
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/20">
              <CheckCheck size={20} />
            </div>
          </div>
          <ProgressBar value={completion} tone="emerald" className="mt-4" />
          <p className="mt-3 text-xs text-slate-500">{recordedCount} / {totalStudents} élèves renseignés</p>
        </GlassCard>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 xl:col-span-8">
          {[
            { label: 'Présents', value: counts.PRESENT, icon: CheckCircle2, tone: 'text-blue-300 bg-blue-500/10 border-blue-400/20', bar: 'primary' },
            { label: 'Retards', value: counts.LATE, icon: Clock, tone: 'text-amber-300 bg-amber-500/10 border-amber-400/20', bar: 'amber' },
            { label: 'Absents', value: counts.ABSENT, icon: XCircle, tone: 'text-rose-300 bg-rose-500/10 border-rose-400/20', bar: 'rose' },
            { label: 'Excusés', value: counts.EXCUSED, icon: HelpCircle, tone: 'text-violet-300 bg-violet-500/10 border-violet-400/20', bar: 'primary' },
          ].map((item, idx) => {
            const Icon = item.icon
            return (
              <GlassCard key={item.label} className={`p-4 animate-fade-up stagger-${idx + 2}`}>
                <div className={`mb-3 grid h-10 w-10 place-items-center rounded-xl border ${item.tone}`}>
                  <Icon size={18} />
                </div>
                <p className="font-display text-2xl font-extrabold text-white">{item.value}</p>
                <p className="mt-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">{item.label}</p>
              </GlassCard>
            )
          })}
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.035] px-4 py-3.5 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs font-medium text-slate-400">
          Les statuts déjà enregistrés sont conservés. Complétez les élèves non renseignés avant la validation.
        </p>
        <button
          type="button"
          onClick={handleMarkAllPresent}
          disabled={totalStudents === 0 || counts.UNRECORDED === 0}
          className="btn btn-secondary btn-sm"
        >
          <CheckCheck size={15} />
          <span>Marquer les non renseignés présents</span>
        </button>
      </div>

      {/* Roster */}
      <div className="panel-tight animate-fade-up stagger-5">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h3 className="font-display text-base font-bold text-white">Feuille de présence</h3>
            <p className="mt-0.5 text-xs text-slate-500">{selectedClass?.name} · {currentDate}</p>
          </div>
          <span className="chip"><Users size={12} /> {totalStudents} élèves</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.02] text-[11px] font-black uppercase tracking-[0.12em] text-slate-500">
                <th className="px-5 py-3.5 w-14">#</th>
                <th className="px-5 py-3.5">Élève</th>
                <th className="px-5 py-3.5">Identifiant</th>
                <th className="px-5 py-3.5 w-[430px]">Statut</th>
                <th className="px-5 py-3.5">Observation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {students.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-0">
                    <EmptyState icon={Users} title="Aucun élève actif" description="Aucun élève actif n'est affecté à cette classe." />
                  </td>
                </tr>
              ) : (
                students.map((student, idx) => (
                  <tr key={student.student_id} className="transition hover:bg-white/[0.025]">
                    <td className="px-5 py-4 font-mono text-xs text-slate-500">{String(idx + 1).padStart(2, '0')}</td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-blue-500/25 to-violet-500/15 text-[11px] font-black text-blue-100 ring-1 ring-white/10">
                          {`${student.first_name?.[0] || ''}${student.last_name?.[0] || ''}`.toUpperCase()}
                        </div>
                        <span className="font-bold text-white">{student.first_name} {student.last_name}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-slate-400">{student.student_code}</td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap gap-1.5">
                        {STATUS_OPTIONS.map((opt) => {
                          const Icon = opt.icon
                          const active = student.status === opt.value
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => handleStatusChange(student.student_id, opt.value)}
                              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition ${active ? opt.active : opt.idle}`}
                            >
                              <Icon size={13} />
                              {opt.label}
                            </button>
                          )
                        })}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <input
                        type="text"
                        placeholder="Observation facultative"
                        className="form-input w-full py-2 text-xs"
                        value={student.note || ''}
                        onChange={(e) => handleNoteChange(student.student_id, e.target.value)}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-4 border-t border-white/10 bg-white/[0.02] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-white">{recordedCount} / {totalStudents} élèves renseignés</p>
            <p className="mt-0.5 text-xs text-slate-500">
              {attendanceState.dirty
                ? 'Modifications non enregistrées.'
                : counts.UNRECORDED === 0 && totalStudents > 0
                ? 'La feuille est complète et enregistrée.'
                : 'Enregistrez la feuille pour valider.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSaveSheet}
            disabled={saving || totalStudents === 0 || counts.UNRECORDED > 0}
            className="btn btn-primary"
          >
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            <span>{saving ? 'Enregistrement…' : 'Enregistrer la feuille'}</span>
          </button>
        </div>
      </div>
    </div>
  )
}
