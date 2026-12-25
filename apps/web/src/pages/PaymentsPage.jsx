import React, { useMemo, useState } from 'react'
import {
  Wallet,
  Download,
  Plus,
  Search,
  Banknote,
  RotateCcw,
  CalendarDays,
  TrendingUp,
  AlertCircle,
} from 'lucide-react'
import { useApp } from '../context/AppContext.jsx'
import { MODULES } from '../config/moduleConfig.js'
import { getModuleRows } from '../components/ModuleView.jsx'
import { displayDate, formatMoney, todayString, downloadCsv } from '../lib/api.js'
import { PageHeader, StatCard, GlassCard, StatusPill, EmptyState } from '../components/ui.jsx'

export function PaymentsPage() {
  const { data, setRecordModal, showToast, refreshAll } = useApp()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [methodFilter, setMethodFilter] = useState('')
  const [reversingId, setReversingId] = useState(null)

  const payments = data?.payments || []
  const report = data?.reports || {}
  const paymentsByCurrency = report.payments_by_currency || []
  const rows = useMemo(() => getModuleRows('payments', data), [data])

  const stats = useMemo(() => {
    const confirmed = payments.filter((p) => !Number(p.reversed))
    const reversed = payments.length - confirmed.length
    const methods = new Set(payments.map((p) => p.method).filter(Boolean)).size
    return { total: payments.length, confirmed: confirmed.length, reversed, methods }
  }, [payments])

  const methods = useMemo(() => [...new Set(payments.map((p) => p.method).filter(Boolean))], [payments])

  const filtered = useMemo(() => {
    return payments.filter((p) => {
      const q = search.trim().toLowerCase()
      const matchSearch = !q || `${p.reference} ${p.first_name} ${p.last_name} ${p.description} ${p.method}`.toLowerCase().includes(q)
      const state = p.reversed ? 'REVERSED' : 'CONFIRMED'
      const matchStatus = !statusFilter || state === statusFilter
      const matchMethod = !methodFilter || p.method === methodFilter
      return matchSearch && matchStatus && matchMethod
    })
  }, [payments, search, statusFilter, methodFilter])

  const handleExport = () => {
    const headers = MODULES.payments.columns
    const csvRows = rows.map((r) => r.values)
    downloadCsv(`kelasi-paiements-${todayString()}.csv`, [headers, ...csvRows])
    showToast(`${rows.length} paiement(s) exporté(s) en CSV.`)
  }

  const handleReverse = async (id) => {
    const reason = window.prompt('Indiquez le motif de la contrepassation du paiement :')
    if (!reason || !reason.trim()) return
    setReversingId(id)
    try {
      await fetch(`/api/payments/${id}/reverse`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: reason.trim() }),
      })
      await refreshAll('payments')
      showToast('Paiement contrepassé avec succès.')
    } catch (err) {
      showToast(err.message || 'Erreur lors de la contrepassation.')
    } finally {
      setReversingId(null)
    }
  }

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Caisse & encaissements"
        title="Paiements"
        subtitle="Frais scolaires, moyens de paiement et contrepassations."
        icon={Wallet}
        tone="emerald"
        actions={
          <>
            <button type="button" onClick={handleExport} className="btn btn-secondary">
              <Download size={16} /> Export CSV
            </button>
            <button type="button" onClick={() => setRecordModal({ open: true, page: 'payments' })} className="btn btn-primary">
              <Plus size={16} /> Enregistrer un paiement
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Wallet} tone="emerald" label="Paiements" value={stats.total} hint="Transactions enregistrées" delay="animate-fade-up stagger-1" />
        <StatCard icon={Banknote} tone="blue" label="Confirmés" value={stats.confirmed} hint="Encaissés valides" onClick={() => setStatusFilter('CONFIRMED')} delay="animate-fade-up stagger-2" />
        <StatCard icon={RotateCcw} tone="rose" label="Contrepassés" value={stats.reversed} hint="Annulations validées" onClick={() => setStatusFilter('REVERSED')} delay="animate-fade-up stagger-3" />
        <StatCard icon={TrendingUp} tone="amber" label="Moyens" value={stats.methods} hint="Canaux de paiement" delay="animate-fade-up stagger-4" />
      </div>

      {paymentsByCurrency.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {paymentsByCurrency.slice(0, 4).map((p, idx) => (
            <GlassCard key={p.currency} className={`p-5 animate-fade-up stagger-${idx + 1}`}>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-500">{p.currency}</span>
                <Wallet size={16} className="text-emerald-300" />
              </div>
              <p className="mt-3 font-display text-2xl font-extrabold text-white">{formatMoney(p.confirmed_minor, p.currency)}</p>
              <p className="mt-1 text-xs text-slate-500">{p.confirmed_count} confirmé(s) · {p.reversed_count} contrepassé(s)</p>
            </GlassCard>
          ))}
        </div>
      )}

      <GlassCard className="panel-tight animate-fade-up stagger-3">
        <div className="flex flex-col gap-4 border-b border-white/10 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher référence, élève, motif…" className="form-input w-full py-2.5 pl-10 text-xs" />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="form-select w-40 py-2.5 text-xs">
              <option value="">Tous états</option>
              <option value="CONFIRMED">Confirmé</option>
              <option value="REVERSED">Contrepassé</option>
            </select>
            <select value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)} className="form-select w-40 py-2.5 text-xs">
              <option value="">Tous moyens</option>
              {methods.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
            <span className="chip"><Wallet size={12} /> {filtered.length} paiement{filtered.length > 1 ? 's' : ''}</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.02] text-[11px] font-black uppercase tracking-[0.12em] text-slate-500">
                <th className="px-5 py-3.5">Référence</th>
                <th className="px-5 py-3.5">Élève</th>
                <th className="px-5 py-3.5">Motif</th>
                <th className="px-5 py-3.5">Montant</th>
                <th className="px-5 py-3.5">Moyen</th>
                <th className="px-5 py-3.5">Date</th>
                <th className="px-5 py-3.5">État</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-0">
                    <EmptyState icon={Wallet} title="Aucun paiement" description="Enregistrez un paiement ou modifiez vos filtres." />
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const reversed = Boolean(Number(p.reversed))
                  return (
                    <tr key={p.id} className={`transition hover:bg-white/[0.025] ${reversed ? 'opacity-60' : ''}`}>
                      <td className="px-5 py-4">
                        <p className="font-mono text-xs font-bold text-white">{p.reference}</p>
                      </td>
                      <td className="px-5 py-4 text-slate-300">{p.first_name} {p.last_name}</td>
                      <td className="px-5 py-4 max-w-[220px] truncate text-slate-400">{p.description}</td>
                      <td className="px-5 py-4 font-display font-extrabold text-emerald-300">{formatMoney(p.amount_minor, p.currency)}</td>
                      <td className="px-5 py-4"><span className="chip">{p.method}</span></td>
                      <td className="px-5 py-4 text-slate-400"><span className="inline-flex items-center gap-1.5"><CalendarDays size={13} /> {displayDate(p.paid_at)}</span></td>
                      <td className="px-5 py-4"><StatusPill status={reversed ? 'REVERSED' : 'CONFIRMED'} /></td>
                      <td className="px-5 py-4 text-right">
                        {!reversed && (
                          <button
                            type="button"
                            onClick={() => handleReverse(p.id)}
                            disabled={reversingId === p.id}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/20 bg-amber-500/10 px-3 py-2 text-[11px] font-bold text-amber-200 transition hover:bg-amber-500/20 disabled:opacity-50"
                          >
                            <RotateCcw size={13} className={reversingId === p.id ? 'animate-spin' : ''} />
                            Contrepasser
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-white/10 bg-white/[0.02] px-5 py-3.5 text-xs text-slate-400">
          <span>{filtered.length} paiement(s) affiché(s) sur {payments.length}</span>
          <span className="inline-flex items-center gap-1.5 font-bold text-emerald-300"><AlertCircle size={12} className="text-slate-500" /> Contrepassation motivée requise</span>
        </div>
      </GlassCard>
    </div>
  )
}
