import React from 'react'

const BRAND_SIZES = {
  sidebar: {
    icon: 'h-11 w-11 rounded-2xl',
    title: 'text-[17px]',
    subtitle: 'text-[9px] tracking-[0.22em]',
  },
  auth: {
    icon: 'h-12 w-12 rounded-2xl',
    title: 'text-lg',
    subtitle: 'text-[10px] tracking-[0.24em]',
  },
  mobile: {
    icon: 'h-10 w-10 rounded-2xl',
    title: 'text-base',
    subtitle: 'text-[9px] tracking-[0.22em]',
  },
}

export function BrandLockup({ size = 'sidebar', className = '' }) {
  const dimensions = BRAND_SIZES[size]

  return (
    <div className={`flex min-w-0 items-center gap-3.5 ${className}`}>
      <div className={`relative grid ${dimensions.icon} shrink-0 place-items-center overflow-hidden bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 shadow-[0_18px_40px_-16px_rgba(99,102,241,0.95)] ring-1 ring-white/20`}>
        <img src="/images/logo.jpg" alt="" className="h-full w-full object-cover" />
      </div>
      <div className="min-w-0">
        <p className={`truncate font-display ${dimensions.title} font-extrabold leading-none tracking-tight text-white`}>
          <span>Kelasi</span>
          {' '}
          <span className="text-blue-200">Na Biso</span>
        </p>
        <p className={`mt-1.5 ${dimensions.subtitle} font-black uppercase text-slate-400`}>
          Gestion scolaire
        </p>
      </div>
    </div>
  )
}
