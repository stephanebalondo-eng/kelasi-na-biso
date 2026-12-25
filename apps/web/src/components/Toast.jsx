import React from 'react'
import { CheckCircle2, AlertTriangle, X } from 'lucide-react'
import { useApp } from '../context/AppContext.jsx'

export function Toast() {
  const { toast } = useApp()

  if (!toast.visible) return null

  const isError = /erreur|impossible|échec|échoué|injoignable/i.test(toast.message || '')
  const Icon = isError ? AlertTriangle : CheckCircle2

  return (
    <div className="toast-container">
      <div className={`toast ${isError ? '!border-l-rose-400' : 'toast-success'} animate-scale-in`}>
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${isError ? 'bg-rose-500/15 text-rose-300' : 'bg-emerald-500/15 text-emerald-300'}`}>
          <Icon size={17} />
        </span>
        <span className="flex-1 leading-snug">{toast.message}</span>
      </div>
    </div>
  )
}
