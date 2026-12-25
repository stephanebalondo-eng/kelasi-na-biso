import React from 'react'
import { statusLabel } from '../lib/api.js'

const TONES = {
  blue: 'from-blue-500/25 to-indigo-500/10 text-blue-300 border-blue-400/25',
  indigo: 'from-indigo-500/25 to-violet-500/10 text-indigo-300 border-indigo-400/25',
  violet: 'from-violet-500/25 to-fuchsia-500/10 text-violet-300 border-violet-400/25',
  emerald: 'from-emerald-500/25 to-cyan-500/10 text-emerald-300 border-emerald-400/25',
  amber: 'from-amber-500/25 to-orange-500/10 text-amber-300 border-amber-400/25',
  rose: 'from-rose-500/25 to-pink-500/10 text-rose-300 border-rose-400/25',
  slate: 'from-slate-500/20 to-slate-700/10 text-slate-300 border-slate-400/20',
}

export function IconTile({ icon: Icon, tone = 'blue', size = 'md', className = '' }) {
  const sizes = {
    sm: 'w-10 h-10 rounded-xl [&_svg]:w-4 [&_svg]:h-4',
    md: 'w-12 h-12 rounded-2xl [&_svg]:w-5 [&_svg]:h-5',
    lg: 'w-14 h-14 rounded-2xl [&_svg]:w-6 [&_svg]:h-6',
  }
  return (
    <div className={`icon-tile bg-gradient-to-br ${TONES[tone] || TONES.blue} ${sizes[size]} ${className}`}>
      {Icon ? <Icon size={size === 'sm' ? 16 : size === 'lg' ? 24 : 20} /> : null}
    </div>
  )
}

export function PageHeader({ eyebrow, title, subtitle, icon, tone = 'blue', actions }) {
  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between animate-fade-up">
      <div className="flex items-start gap-4 min-w-0">
        {icon && <IconTile icon={icon} tone={tone} size="lg" className="hidden sm:grid shrink-0" />}
        <div className="min-w-0">
          {eyebrow && <span className="eyebrow">{eyebrow}</span>}
          <h1 className="page-title mt-2 truncate">{title}</h1>
          {subtitle && <p className="page-subtitle mt-2 max-w-2xl">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3 shrink-0">{actions}</div>}
    </div>
  )
}

export function StatCard({ icon, label, value, hint, tone = 'blue', badge, onClick, className = '', delay = '' }) {
  const content = (
    <div className={`card card-hover p-5 h-full ${onClick ? 'cursor-pointer' : ''} ${className}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">{label}</p>
          <div className="mt-3 text-[28px] leading-none font-extrabold text-white font-display truncate">
            {value}
          </div>
          {hint && <p className="mt-2 text-xs text-slate-500 truncate">{hint}</p>}
        </div>
        <div className="flex flex-col items-end gap-2 shrink-0">
          <IconTile icon={icon} tone={tone} />
          {badge}
        </div>
      </div>
    </div>
  )

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={`text-left ${delay}`}>
        {content}
      </button>
    )
  }
  return <div className={delay}>{content}</div>
}

export function GlassCard({ children, className = '', hover = false, delay = '' }) {
  return (
    <div className={`${hover ? 'card card-hover' : 'card'} ${className} ${delay}`}>
      {children}
    </div>
  )
}

export function SectionTitle({ title, subtitle, action }) {
  return (
    <div className="flex items-start justify-between gap-4 mb-5">
      <div>
        <h3 className="text-base font-bold text-white font-display">{title}</h3>
        {subtitle && <p className="text-xs text-slate-400 mt-1">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6">
      {Icon && (
        <div className="w-16 h-16 rounded-3xl icon-tile bg-gradient-to-br from-slate-500/20 to-slate-700/10 text-slate-300 mb-5">
          <Icon size={26} />
        </div>
      )}
      <h3 className="text-lg font-bold text-white font-display">{title}</h3>
      {description && <p className="text-sm text-slate-400 mt-2 max-w-md leading-relaxed">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}

const STATUS_TONES = {
  ACTIVE: 'badge-success',
  CONFIRMED: 'badge-success',
  INACTIVE: 'badge-neutral',
  ARCHIVED: 'badge-neutral',
  PENDING: 'badge-warning',
  REVIEW: 'badge-warning',
  LATE: 'badge-warning',
  EXCUSED: 'badge-purple',
  ABSENT: 'badge-danger',
  REVERSED: 'badge-danger',
}

export function StatusPill({ status }) {
  return <span className={`badge ${STATUS_TONES[status] || 'badge-neutral'}`}>{statusLabel(status)}</span>
}

export function ProgressBar({ value = 0, tone = 'primary', className = '' }) {
  const fills = {
    primary: 'bg-gradient-to-r from-blue-500 to-violet-500',
    emerald: 'bg-gradient-to-r from-emerald-400 to-cyan-400',
    amber: 'bg-gradient-to-r from-amber-400 to-orange-400',
    rose: 'bg-gradient-to-r from-rose-400 to-pink-400',
  }
  return (
    <div className={`progress-track ${className}`}>
      <div className={`progress-fill ${fills[tone] || fills.primary}`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  )
}
