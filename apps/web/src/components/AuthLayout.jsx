import React from 'react'
import { ShieldCheck, Star, GraduationCap, Wallet, CalendarCheck, Lock, Database, Globe, Fingerprint } from 'lucide-react'
import { BrandLockup } from './BrandLockup.jsx'
import { InstallAppButton } from './InstallAppButton.jsx'

const FEATURES = [
  { icon: GraduationCap, label: 'Élèves, classes & personnel', text: 'Dossiers centralisés et historiques complètes.' },
  { icon: CalendarCheck, label: 'Présences & évaluations', text: 'Feuilles rapides, notes et bulletins suivis.' },
  { icon: Wallet, label: 'Finances & documents', text: 'Paiements, reçus et archives organisés.' },
]

export function AuthLayout({ children, kicker, title, description, footerNote }) {
  const currentYear = new Date().getFullYear()

  return (
    <div className="grid min-h-screen bg-[#04060f] text-slate-100 lg:grid-cols-[1.02fr_0.98fr]">
      {/* Left immersive panel */}
      <div className="relative hidden overflow-hidden lg:flex lg:flex-col lg:justify-between lg:p-14 xl:p-16 bg-gradient-to-br from-[#0a1430] via-[#101b45] to-[#1c1245]">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -left-28 top-8 h-[28rem] w-[28rem] rounded-full bg-blue-600/25 blur-3xl animate-float" />
          <div className="absolute -right-24 top-1/3 h-[24rem] w-[24rem] rounded-full bg-violet-600/25 blur-3xl animate-float [animation-delay:1.2s]" />
          <div className="absolute bottom-0 left-1/3 h-[20rem] w-[20rem] rounded-full bg-cyan-500/15 blur-3xl animate-float [animation-delay:2.1s]" />
          <div className="absolute inset-0 surface-grid opacity-60 [mask-image:radial-gradient(circle_at_30%_20%,black,transparent_75%)]" />
          <div className="absolute left-10 top-1/2 h-40 w-40 rounded-full border border-white/10" />
          <div className="absolute left-10 top-1/2 h-56 w-56 rounded-full border border-white/10" />
          <div className="absolute right-16 bottom-24 h-32 w-32 rounded-full border border-white/10" />
        </div>

        {/* Floating proof cards */}
        <div className="absolute right-8 top-32 hidden xl:flex items-center gap-3 rounded-2xl border border-white/12 bg-white/[0.07] px-4 py-3 shadow-2xl backdrop-blur-xl animate-float">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-300/20">
            <CalendarCheck size={16} />
          </div>
          <div>
            <p className="text-[11px] font-black uppercase tracking-wider text-emerald-200">Présences</p>
            <p className="text-xs font-semibold text-white">Feuille synchronisée</p>
          </div>
        </div>
        <div className="absolute bottom-32 left-8 hidden xl:flex items-center gap-3 rounded-2xl border border-white/12 bg-white/[0.07] px-4 py-3 shadow-2xl backdrop-blur-xl animate-float [animation-delay:1.6s]">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-blue-400/15 text-blue-200 ring-1 ring-blue-300/20">
            <Wallet size={16} />
          </div>
          <div>
            <p className="text-[11px] font-black uppercase tracking-wider text-blue-200">Caisse</p>
            <p className="text-xs font-semibold text-white">Paiements sécurisés</p>
          </div>
        </div>

        {/* Brand */}
        <BrandLockup size="auth" className="relative z-10" />

        {/* Pitch */}
        <div className="relative z-10 max-w-2xl my-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-bold text-blue-100 backdrop-blur-xl">
            <Star size={14} className="fill-yellow-300 text-yellow-300" />
            {kicker || 'Espace de gestion scolaire premium'}
          </div>
          <h1 className="mt-7 font-display text-5xl font-extrabold leading-[1.05] tracking-tight text-white xl:text-6xl">
            {title || 'Une école moderne,\nsimplement et sereinement.'}
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-300/90 xl:text-lg">
            {description ||
              "Centralisez les inscriptions, les classes, les présences, les notes, les paiements et les rapports de votre établissement dans une interface fluide, sécurisée et élégante."}
          </p>

          <div className="mt-10 grid gap-3 sm:grid-cols-3">
            {FEATURES.map((feature) => {
              const Icon = feature.icon
              return (
                <div key={feature.label} className="rounded-2xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur-xl">
                  <div className="mb-3 grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-white ring-1 ring-white/15">
                    <Icon size={16} />
                  </div>
                  <p className="text-xs font-bold text-white">{feature.label}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{feature.text}</p>
                </div>
              )
            })}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            {[
              { icon: Database, label: 'Base de données' },
              { icon: Lock, label: 'Accès contrôlé' },
              { icon: Globe, label: 'Interface FR' },
              { icon: Fingerprint, label: 'Prêt pour production' },
            ].map(({ icon: Icon, label }) => (
              <span key={label} className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-[11px] font-semibold text-slate-300">
                <Icon size={12} className="text-blue-300" />
                {label}
              </span>
            ))}
          </div>
        </div>

        {/* Bottom */}
        <div className="relative z-10 flex flex-col gap-4 border-t border-white/10 pt-6 text-xs text-slate-300 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-300/20">
              <ShieldCheck size={15} />
            </span>
            <span className="font-semibold">Accès réservé aux comptes autorisés</span>
          </div>
          <span className="text-slate-400">© {currentYear} Kelasi Na Biso — Tous droits réservés</span>
        </div>
      </div>

      {/* Right form column */}
      <div className="relative flex flex-col justify-between overflow-y-auto p-5 sm:p-8 lg:p-12">
        <div className="pointer-events-none absolute inset-0 lg:hidden">
          <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-blue-600/20 blur-3xl" />
          <div className="absolute -left-20 bottom-0 h-64 w-64 rounded-full bg-violet-600/15 blur-3xl" />
        </div>

        {/* Mobile brand */}
        <div className="relative z-10 flex items-center justify-between gap-3 lg:justify-end">
          <div className="flex min-w-0 items-center gap-3 lg:hidden">
            <BrandLockup size="mobile" />
            <div className="chip">
              <Lock size={12} className="text-emerald-400" />
              Sécurisé
            </div>
          </div>
          <InstallAppButton />
        </div>

        <div className="relative z-10 mx-auto my-auto w-full max-w-[560px]">
          <div className="glass animate-scale-in rounded-[30px] border-white/10 p-6 shadow-[0_40px_120px_-50px_rgba(2,6,23,1)] sm:p-8">
            {children}
          </div>
        </div>

        <div className="relative z-10 mt-8 text-center text-xs text-slate-500">
          {footerNote || "Besoin d'assistance ? Contactez votre administrateur."}
          <span className="mx-2 text-slate-700">•</span>
          <a href="#" className="font-semibold text-slate-400 transition hover:text-blue-300">Centre d'aide</a>
        </div>
      </div>
    </div>
  )
}
