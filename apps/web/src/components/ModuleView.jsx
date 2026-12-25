import React, { useState, useMemo } from 'react'
import {
  Search,
  Plus,
  Download,
  RotateCcw,
  Database,
  GraduationCap,
  Layers,
  Users,
  BarChart3,
  Wallet,
  FolderOpen,
} from 'lucide-react'
import { useApp, PAGE_CONFIG } from '../context/AppContext.jsx'
import { MODULES } from '../config/moduleConfig.js'
import { displayDate, statusLabel, formatMoney, todayString, downloadCsv } from '../lib/api.js'
import { PageHeader, StatusPill, EmptyState } from './ui.jsx'

const PAGE_ICONS = {
  students: GraduationCap,
  classes: Layers,
  teachers: Users,
  grades: BarChart3,
  payments: Wallet,
  documents: FolderOpen,
}

const PAGE_TONES = {
  students: 'blue',
  classes: 'violet',
  teachers: 'emerald',
  grades: 'amber',
  payments: 'emerald',
  documents: 'indigo',
}

export function getModuleRows(page, data, attendanceDate) {
  if (!data) return []
  if (page === 'students') {
    return (data.students || []).map((row) => ({
      id: row.id,
      values: [
        `${row.first_name} ${row.last_name}`,
        row.student_code,
        row.class_name || 'Non affecté',
        row.guardian_name || '—',
        statusLabel(row.status),
      ],
      state: row.status,
      raw: row,
    }))
  }
  if (page === 'classes') {
    return (data.classes || []).map((row) => ({
      id: row.id,
      values: [
        row.name,
        row.level,
        row.titular_name || 'Non affecté',
        `${row.student_count} / ${row.capacity}`,
        row.room || '—',
      ],
      state: row.status,
      raw: row,
    }))
  }
  if (page === 'teachers') {
    return (data.teachers || []).map((row) => ({
      id: row.id,
      values: [
        `${row.first_name} ${row.last_name}`,
        row.job_title,
        row.department || '—',
        row.email || row.phone || '—',
        statusLabel(row.status),
      ],
      state: row.status,
      raw: row,
    }))
  }
  if (page === 'grades') {
    return (data.grades || []).map((row) => ({
      id: row.id,
      values: [
        row.assessment,
        `${row.first_name} ${row.last_name}`,
        row.class_name || 'Non affecté',
        row.subject,
        `${(row.score_hundredths / 100).toLocaleString('fr-FR')} / ${(row.maximum_hundredths / 100).toLocaleString('fr-FR')}`,
        displayDate(row.assessed_at),
      ],
      raw: row,
    }))
  }
  if (page === 'payments') {
    return (data.payments || []).map((row) => ({
      id: row.id,
      values: [
        row.reference,
        `${row.first_name} ${row.last_name}`,
        row.description,
        formatMoney(row.amount_minor, row.currency),
        row.method,
        displayDate(row.paid_at),
        row.reversed ? 'Contrepassé' : 'Confirmé',
      ],
      state: row.reversed ? 'REVERSED' : 'CONFIRMED',
      reversed: Boolean(Number(row.reversed)),
      raw: row,
    }))
  }
  if (page === 'documents') {
    return (data.documents || []).map((row) => ({
      id: row.id,
      values: [
        row.title,
        row.category,
        row.original_name,
        row.mime_type?.split('/').pop()?.toUpperCase() || '—',
        displayDate(row.created_at),
      ],
      raw: row,
    }))
  }
  if (page === 'settings') {
    const s = data.settings || {}
    return [
      ['Organisation', s.organization_name],
      ['Établissement', s.school_name],
      ['Année scolaire', s.academic_year],
      ['Devise', s.currency],
      ['Fuseau horaire', s.timezone],
    ].map((row, i) => ({ id: i, values: row.map((v) => v || '—') }))
  }
  return []
}

export function ModuleView({ page }) {
  const { data, setRecordModal, showToast, refreshAll } = useApp()
  const config = PAGE_CONFIG[page]
  const moduleConfig = MODULES[page]
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const rows = useMemo(() => getModuleRows(page, data, data?.attendanceDate), [page, data])

  const filteredRows = useMemo(() => {
    return rows.filter((row) => {
      const matchSearch = row.values.join(' ').toLowerCase().includes(searchQuery.toLowerCase())
      const matchStatus = !statusFilter || row.state === statusFilter
      return matchSearch && matchStatus
    })
  }, [rows, searchQuery, statusFilter])

  const handleAdd = () => {
    setRecordModal({ open: true, page })
  }

  const handleExportCsv = () => {
    const headers = moduleConfig?.columns || ['Indicateur', 'Valeur']
    const csvRows = filteredRows.map((r) => r.values)
    downloadCsv(`kelasi-${page}-${todayString()}.csv`, [headers, ...csvRows])
    showToast(`Export CSV de ${page} téléchargé.`)
  }

  const handleDownloadDoc = (id) => {
    window.location.assign(`/api/documents/${id}/download`)
  }

  const handleReversePayment = async (id) => {
    const reason = window.prompt('Indiquez le motif de la contrepassation du paiement :')
    if (!reason || !reason.trim()) return
    try {
      await fetch(`/api/payments/${id}/reverse`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: reason.trim() }),
      })
      await refreshAll(page)
      showToast('Paiement contrepassé avec succès.')
    } catch (err) {
      showToast(err.message || 'Erreur lors de la contrepassation.')
    }
  }

  if (!config || !moduleConfig) return null

  return (
    <div className="space-y-7 animate-fade-up">
      <PageHeader
        eyebrow={config.eyebrow}
        title={config.title}
        subtitle={`Consulter, filtrer et gérer les données de ${config.title.toLowerCase()}.`}
        icon={PAGE_ICONS[page]}
        tone={PAGE_TONES[page] || 'blue'}
        actions={
          <>
            <button type="button" onClick={handleExportCsv} className="btn btn-secondary">
              <Download size={16} />
              <span>Exporter CSV</span>
            </button>
            {moduleConfig.action && page !== 'reports' && (
              <button type="button" onClick={handleAdd} className="btn btn-primary">
                <Plus size={16} />
                <span>{moduleConfig.action}</span>
              </button>
            )}
          </>
        }
      />

      {/* Table Panel */}
      <div className="panel-tight animate-fade-up stagger-1">
        {/* Toolbar */}
        <div className="p-4 border-b border-white/5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder={`Rechercher dans ${config.title.toLowerCase()}...`}
              className="form-input pl-10 py-2 text-xs"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            {['students', 'classes', 'teachers', 'payments'].includes(page) && (
              <select
                className="form-select py-2 text-xs w-36"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">Tous les statuts</option>
                <option value="ACTIVE">Actif</option>
                <option value="INACTIVE">Inactif</option>
                <option value="PENDING">En attente</option>
                <option value="REVIEW">À vérifier</option>
                <option value="CONFIRMED">Confirmé</option>
                <option value="REVERSED">Contrepassé</option>
              </select>
            )}
            <span className="text-xs text-slate-400 font-medium">
              {filteredRows.length} élément{filteredRows.length === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/5 bg-white/[0.02]">
                {moduleConfig.columns.map((col, idx) => (
                  <th
                    key={idx}
                    className="px-5 py-3.5 text-xs font-bold text-slate-400 uppercase tracking-wider"
                  >
                    {col}
                  </th>
                ))}
                <th className="px-5 py-3.5 w-24 text-right text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={moduleConfig.columns.length + 1} className="p-0">
                    <EmptyState
                      icon={Search}
                      title="Aucun résultat"
                      description="Aucune donnée ne correspond à votre recherche ou n'a encore été enregistrée."
                    />
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr key={row.id} className="hover:bg-white/[0.02] transition-colors">
                    {row.values.map((val, idx) => {
                      const isLastStatus =
                        idx === row.values.length - 1 &&
                        ['ACTIVE', 'INACTIVE', 'PENDING', 'REVIEW', 'CONFIRMED', 'REVERSED'].includes(row.state)

                      return (
                        <td key={idx} className="px-5 py-3.5 text-slate-300">
                          {idx === 0 ? (
                            <span className="font-semibold text-white">{val}</span>
                          ) : isLastStatus ? (
                            <StatusPill status={row.state} />
                          ) : (
                            val
                          )}
                        </td>
                      )
                    })}
                    <td className="px-5 py-3.5 text-right">
                      {page === 'documents' && (
                        <button
                          type="button"
                          onClick={() => handleDownloadDoc(row.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-blue-400 hover:bg-blue-500/10 transition-colors"
                          title="Télécharger le document"
                        >
                          <Download size={16} />
                        </button>
                      )}
                      {page === 'payments' && !row.reversed && (
                        <button
                          type="button"
                          onClick={() => handleReversePayment(row.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-amber-400 hover:bg-amber-500/10 transition-colors"
                          title="Contrepasser le paiement"
                        >
                          <RotateCcw size={16} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-white/10 bg-white/[0.02] px-5 py-3.5 text-xs text-slate-400">
          <span className="font-semibold">
            Affichage de {filteredRows.length} sur {rows.length} enregistrements
          </span>
          <span className="flex items-center gap-2 font-bold text-emerald-300">
            <span className="grid h-6 w-6 place-items-center rounded-lg bg-emerald-500/10 text-emerald-300">
              <Database size={12} />
            </span>
            Données synchronisées
          </span>
        </div>
      </div>
    </div>
  )
}
