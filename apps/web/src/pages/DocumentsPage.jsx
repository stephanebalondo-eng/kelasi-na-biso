import React, { useMemo, useState } from 'react'
import {
  FolderOpen,
  Download,
  Upload,
  Search,
  FileText,
  FileSpreadsheet,
  Image,
  File,
  CalendarDays,
  Layers,
} from 'lucide-react'
import { useApp } from '../context/AppContext.jsx'
import { MODULES } from '../config/moduleConfig.js'
import { getModuleRows } from '../components/ModuleView.jsx'
import { displayDate, todayString, downloadCsv } from '../lib/api.js'
import { PageHeader, StatCard, GlassCard, EmptyState } from '../components/ui.jsx'

const DOC_TONES = [
  'from-blue-500/30 to-indigo-500/20 text-blue-100',
  'from-violet-500/30 to-fuchsia-500/20 text-violet-100',
  'from-emerald-500/30 to-cyan-500/20 text-emerald-100',
  'from-amber-500/30 to-orange-500/20 text-amber-100',
  'from-rose-500/30 to-pink-500/20 text-rose-100',
]

function docIcon(mime = '', name = '') {
  const type = `${mime} ${name}`.toLowerCase()
  if (type.includes('pdf')) return FileText
  if (type.includes('sheet') || type.includes('excel') || type.includes('xlsx') || type.includes('csv')) return FileSpreadsheet
  if (type.includes('image') || type.includes('jpg') || type.includes('jpeg') || type.includes('png')) return Image
  if (type.includes('word') || type.includes('doc')) return FileText
  return File
}

export function DocumentsPage() {
  const { data, setRecordModal, showToast } = useApp()
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')

  const documents = data?.documents || []
  const rows = useMemo(() => getModuleRows('documents', data), [data])

  const stats = useMemo(() => {
    const categories = new Set(documents.map((d) => d.category).filter(Boolean)).size
    const formats = new Set(documents.map((d) => d.mime_type?.split('/').pop()?.toUpperCase()).filter(Boolean)).size
    return { total: documents.length, categories, formats }
  }, [documents])

  const categories = useMemo(() => [...new Set(documents.map((d) => d.category).filter(Boolean))], [documents])

  const filtered = useMemo(() => {
    return documents.filter((d) => {
      const q = search.trim().toLowerCase()
      const matchSearch = !q || `${d.title} ${d.category} ${d.original_name} ${d.mime_type || ''}`.toLowerCase().includes(q)
      const matchCategory = !categoryFilter || d.category === categoryFilter
      return matchSearch && matchCategory
    })
  }, [documents, search, categoryFilter])

  const handleExport = () => {
    const headers = MODULES.documents.columns
    const csvRows = rows.map((r) => r.values)
    downloadCsv(`kelasi-documents-${todayString()}.csv`, [headers, ...csvRows])
    showToast(`${rows.length} document(s) exporté(s) en CSV.`)
  }

  const handleDownload = (id) => {
    window.location.assign(`/api/documents/${id}/download`)
  }

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Archives de l'établissement"
        title="Documents"
        subtitle="PDF, images et fichiers officiels centralisés en toute sécurité."
        icon={FolderOpen}
        tone="indigo"
        actions={
          <>
            <button type="button" onClick={handleExport} className="btn btn-secondary">
              <Download size={16} /> Export CSV
            </button>
            <button type="button" onClick={() => setRecordModal({ open: true, page: 'documents' })} className="btn btn-primary">
              <Upload size={16} /> Importer un document
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={FolderOpen} tone="indigo" label="Documents" value={stats.total} hint="Fichiers archivés" delay="animate-fade-up stagger-1" />
        <StatCard icon={Layers} tone="violet" label="Catégories" value={stats.categories} hint="Types de documents" delay="animate-fade-up stagger-2" />
        <StatCard icon={FileText} tone="blue" label="Formats" value={stats.formats} hint="Extensions présentes" delay="animate-fade-up stagger-3" />
        <StatCard icon={CalendarDays} tone="emerald" label="Dernier import" value={documents[0] ? displayDate(documents[0].created_at) : '—'} hint="Ajout le plus récent" delay="animate-fade-up stagger-4" />
      </div>

      <GlassCard className="panel-tight animate-fade-up stagger-2">
        <div className="flex flex-col gap-4 border-b border-white/10 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher un document, catégorie, fichier…" className="form-input w-full py-2.5 pl-10 text-xs" />
          </div>
          <div className="flex items-center gap-3">
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="form-select w-44 py-2.5 text-xs">
              <option value="">Toutes catégories</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <span className="chip"><FolderOpen size={12} /> {filtered.length} fichier{filtered.length > 1 ? 's' : ''}</span>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon={FolderOpen} title="Aucun document" description="Importez un document ou modifiez vos filtres." />
        ) : (
          <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((d, idx) => {
              const Icon = docIcon(d.mime_type, d.original_name)
              const format = d.mime_type?.split('/').pop()?.toUpperCase() || '—'
              return (
                <div key={d.id} className={`group relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.035] p-5 transition duration-300 hover:-translate-y-1 hover:border-white/20 hover:bg-white/[0.055] animate-fade-up stagger-${Math.min(idx + 1, 6)}`}>
                  <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br from-indigo-500/15 to-blue-500/10 blur-2xl transition group-hover:scale-125" />
                  <div className="relative">
                    <div className="flex items-start justify-between gap-3">
                      <div className={`grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br ${DOC_TONES[idx % DOC_TONES.length]} ring-1 ring-white/10`}>
                        <Icon size={20} />
                      </div>
                      <span className="badge badge-neutral">{format}</span>
                    </div>
                    <h3 className="mt-4 truncate font-display text-base font-extrabold text-white" title={d.title}>{d.title}</h3>
                    <p className="mt-1 truncate text-xs text-slate-500" title={d.original_name}>{d.original_name}</p>
                    <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-[11px] font-semibold text-slate-500">
                      <span>{d.category}</span>
                      <span>{displayDate(d.created_at)}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDownload(d.id)}
                      className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2.5 text-xs font-bold text-slate-200 transition hover:border-blue-400/30 hover:bg-blue-500/10 hover:text-blue-200"
                    >
                      <Download size={14} /> Télécharger
                    </button>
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
