import React, { useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  GraduationCap,
  Layers,
  Users,
  CalendarCheck,
  BarChart3,
  Wallet,
  FolderOpen,
  FileBarChart,
  Settings,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  ClipboardCheck,
  ChevronDown,
  Search,
  Database,
  Sparkles,
  FileText,
} from 'lucide-react'
import { useApp } from '../context/AppContext.jsx'
import { BrandLockup } from './BrandLockup.jsx'
import { InstallAppButton } from './InstallAppButton.jsx'

const NAV_ITEMS = [
  {
    section: 'Principal',
    items: [
      { path: '/dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
      { path: '/students', label: 'Élèves', icon: GraduationCap, countKey: 'students' },
      { path: '/classes', label: 'Classes', icon: Layers },
      { path: '/teachers', label: 'Personnel', icon: Users },
    ],
  },
  {
    section: 'Gestion',
    items: [
      { path: '/attendance', label: 'Présences', icon: CalendarCheck },
      { path: '/grades', label: 'Notes & résultats', icon: BarChart3 },
      { path: '/payments', label: 'Paiements', icon: Wallet },
      { path: '/documents', label: 'Documents', icon: FolderOpen },
      { path: '/class-reports', label: 'Comptes rendus', icon: ClipboardCheck, countKey: 'classReports' },
    ],
  },
  {
    section: 'Système',
    items: [
      { path: '/reports', label: 'Rapports', icon: FileBarChart },
      { path: '/settings', label: 'Paramètres', icon: Settings },
    ],
  },
]

const ROUTE_LABELS = NAV_ITEMS.flatMap((group) => group.items)

const MOBILE_ITEMS = [
  { path: '/dashboard', label: 'Accueil', icon: LayoutDashboard },
  { path: '/students', label: 'Élèves', icon: GraduationCap },
  { path: '/attendance', label: 'Présences', icon: CalendarCheck },
  { path: '/grades', label: 'Notes', icon: BarChart3 },
]

function roleLabel(role) {
  return role === 'CLASS_TEACHER' ? 'Titulaire de classe' : 'Directeur'
}

export function Sidebar({ isOpen, onClose }) {
  const { user, data, signOut } = useApp()
  const studentCount = data?.students?.length || 0
  const pendingReports = (data?.classReports || []).filter((report) => report.status === 'SUBMITTED').length
  const displayName = user ? `${user.first_name || ''} ${user.last_name || ''}`.trim() : 'Administrateur'
  const initials = displayName.slice(0, 2).toUpperCase()
  const isDirector = user?.role === 'DIRECTOR'
  const allowedPaths = new Set(['/dashboard', '/students', '/attendance', '/grades', '/documents', '/class-reports'])
  const visibleGroups = NAV_ITEMS
    .map((group) => ({
      ...group,
      items: isDirector ? group.items : group.items.filter((item) => allowedPaths.has(item.path)),
    }))
    .filter((group) => group.items.length > 0)

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#02040a]/70 backdrop-blur-sm animate-[fadeIn_0.2s_ease-out] lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed top-0 left-0 z-50 flex h-full w-[280px] flex-col border-r border-white/10 bg-[#080c18]/90 backdrop-blur-2xl transition-transform duration-300 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0`}
      >
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-20 top-10 h-56 w-56 rounded-full bg-blue-600/15 blur-3xl" />
          <div className="absolute -right-16 bottom-24 h-48 w-48 rounded-full bg-violet-600/15 blur-3xl" />
        </div>

        {/* Brand */}
        <div className="relative flex h-[88px] items-center justify-between border-b border-white/10 px-5">
          <BrandLockup size="sidebar" />
          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/5 text-slate-400 transition hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Fermer le menu"
          >
            <X size={17} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="relative flex-1 space-y-7 overflow-y-auto px-4 py-6">
          {visibleGroups.map((group) => (
            <div key={group.section}>
              <div className="mb-3 flex items-center gap-3 px-3">
                <span className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">
                  {group.section}
                </span>
                <span className="h-px flex-1 bg-gradient-to-r from-white/10 to-transparent" />
              </div>
              <div className="space-y-1.5">
                {group.items.map((item) => {
                  const Icon = item.icon
                  const count = item.countKey === 'students'
                    ? studentCount
                    : item.countKey === 'classReports'
                      ? pendingReports
                      : null
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      onClick={onClose}
                      className={({ isActive }) =>
                        `nav-item group ${isActive ? 'active' : ''}`
                      }
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/5 text-current transition group-hover:bg-white/10">
                        <Icon size={16} />
                      </span>
                      <span className="flex-1 truncate">{item.label}</span>
                      {count !== null && (
                        <span className="rounded-full border border-white/10 bg-white/10 px-2 py-0.5 text-[10px] font-black text-slate-300">
                          {count}
                        </span>
                      )}
                    </NavLink>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer */}
        <div className="relative space-y-3 border-t border-white/10 p-4">
          <div className="rounded-2xl border border-white/10 bg-white/[0.045] p-3.5 backdrop-blur-xl">
            <div className="flex items-center gap-3">
              <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-blue-500/25 to-violet-500/20 text-blue-300 ring-1 ring-blue-400/20">
                <ShieldCheck size={17} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-white">Environnement sécurisé</p>
                <p className="truncate text-[10px] text-slate-500">Données de l’établissement</p>
              </div>
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.9)]" />
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.035] p-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-blue-500 to-violet-600 text-[11px] font-black text-white ring-2 ring-white/10">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-white">{displayName}</p>
              <p className="truncate text-[10px] text-slate-500">{roleLabel(user?.role)}</p>
            </div>
            <button
              type="button"
              onClick={() => signOut()}
              className="grid h-8 w-8 place-items-center rounded-xl text-slate-500 transition hover:bg-rose-500/10 hover:text-rose-300"
              title="Déconnexion"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}

export function Topbar({ onMenuClick }) {
  const { user, signOut, dbStatus } = useApp()
  const navigate = useNavigate()
  const location = useLocation()
  const [profileOpen, setProfileOpen] = useState(false)

  const displayName = user ? `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email : 'Administrateur'
  const initials = displayName.slice(0, 2).toUpperCase()
  const schoolName = user?.school_name || 'Établissement'
  const currentItem = ROUTE_LABELS.find((item) => location.pathname.startsWith(item.path))
  const dbOk = dbStatus?.status === 'success'
  const isDirector = user?.role === 'DIRECTOR'

  const handleSearch = (e) => {
    if (e.key !== 'Enter') return
    const q = e.target.value.trim().toLowerCase()
    if (!q) return
    const routes = [
      { path: '/students', keywords: ['élève', 'eleve', 'student', 'inscription'] },
      { path: '/classes', keywords: ['classe', 'class'] },
      { path: '/teachers', keywords: ['enseignant', 'personnel', 'staff', 'professeur'] },
      { path: '/attendance', keywords: ['présence', 'presence', 'assiduité', 'absent'] },
      { path: '/grades', keywords: ['note', 'résultat', 'résultats', 'évaluation', 'bulletin'] },
      { path: '/payments', keywords: ['paiement', 'frais', 'caisse', 'finance'] },
      { path: '/documents', keywords: ['document', 'fichier', 'archive'] },
      { path: '/reports', keywords: ['rapport', 'statistique', 'indicateur'] },
      { path: '/settings', keywords: ['paramètre', 'parametres', 'config'] },
    ]
    const allowedPaths = new Set(['/dashboard', '/students', '/attendance', '/grades', '/documents'])
    if (!isDirector) routes.push({ path: '/class-reports', keywords: ['compte rendu', 'rapport de classe'] })
    const match = routes.find((r) =>
      (isDirector || allowedPaths.has(r.path) || r.path === '/class-reports') &&
      r.keywords.some((kw) => kw.includes(q) || q.includes(kw))
    )
    if (match) navigate(match.path)
  }

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#070b16]/75 backdrop-blur-2xl">
      <div className="app-topbar-inner flex h-[84px] items-center justify-between gap-2 px-4 sm:gap-4 sm:px-7 lg:px-10">
        <div className="flex min-w-0 items-center gap-4">
          <button
            type="button"
            onClick={onMenuClick}
            className="grid h-11 w-11 place-items-center rounded-2xl border border-white/10 bg-white/5 text-slate-300 transition hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Ouvrir le menu"
          >
            <Menu size={20} />
          </button>

          <div className="min-w-0 md:hidden">
            <p className="truncate text-xs font-bold text-white">{currentItem?.label || 'Tableau de bord'}</p>
            <p className="truncate text-[10px] font-semibold text-slate-500">{schoolName}</p>
          </div>

          <div className="hidden items-center gap-3 md:flex">
            <div className="grid h-10 w-10 place-items-center rounded-2xl border border-blue-400/20 bg-gradient-to-br from-blue-500/20 to-violet-500/15 text-blue-300">
              <Sparkles size={17} />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">Espace actif</p>
              <div className="flex items-center gap-2">
                <span className="max-w-[220px] truncate text-sm font-bold text-white">{currentItem?.label || 'Tableau de bord'}</span>
                <span className="hidden text-slate-600 sm:inline">/</span>
                <span className="hidden max-w-[180px] truncate text-xs font-semibold text-slate-400 sm:inline">{schoolName}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <InstallAppButton />

          <div className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/[0.045] px-3 py-2 text-[11px] font-bold text-slate-300 xl:flex">
            <Database size={13} className={dbOk ? 'text-emerald-400' : 'text-amber-400'} />
            <span>{dbOk ? 'Base synchronisée' : 'Connexion…'}</span>
            <span className={`h-1.5 w-1.5 rounded-full ${dbOk ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'}`} />
          </div>

          <div className="relative hidden md:block">
            <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              onKeyDown={handleSearch}
              placeholder="Rechercher un module…"
              className="h-10 w-56 rounded-2xl border border-white/10 bg-white/[0.045] pl-10 pr-12 text-xs font-semibold text-white outline-none transition placeholder:text-slate-500 focus:border-blue-400/40 focus:bg-white/[0.07] focus:shadow-[0_0_0_4px_rgba(59,130,246,0.12)] lg:w-64"
            />
            <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[9px] font-bold text-slate-500">
              ⌘K
            </kbd>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setProfileOpen((v) => !v)}
              className="flex items-center gap-3 rounded-full border border-white/10 bg-white/[0.045] py-1.5 pl-1.5 pr-3 transition hover:border-white/20 hover:bg-white/[0.08]"
            >
              <div className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-blue-500 to-violet-600 text-[11px] font-black text-white ring-2 ring-white/10">
                {initials}
              </div>
              <div className="hidden text-left sm:block">
                <p className="max-w-[130px] truncate text-xs font-bold leading-none text-white">{displayName}</p>
                <p className="mt-1 text-[10px] font-semibold text-slate-500">{roleLabel(user?.role)}</p>
              </div>
              <ChevronDown size={14} className={`text-slate-500 transition-transform ${profileOpen ? 'rotate-180' : ''}`} />
            </button>

            {profileOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setProfileOpen(false)} />
                <div className="absolute right-0 top-full z-50 mt-3 w-64 animate-scale-in rounded-3xl border border-white/10 bg-[#0c1322]/95 p-2 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)] backdrop-blur-2xl">
                  <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
                    <p className="truncate text-sm font-bold text-white">{displayName}</p>
                    <p className="mt-1 truncate text-[11px] text-slate-500">{user?.email}</p>
                    <p className="mt-2 inline-flex rounded-full border border-blue-400/20 bg-blue-500/10 px-2 py-0.5 text-[10px] font-bold text-blue-300">
                      {schoolName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false)
                      navigate('/settings')
                    }}
                    className="mt-2 flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-xs font-bold text-slate-300 transition hover:bg-white/10 hover:text-white"
                  >
                    <span className="grid h-8 w-8 place-items-center rounded-xl bg-white/5 text-slate-400"><Settings size={15} /></span>
                    Paramètres de l'établissement
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false)
                      signOut()
                    }}
                    className="mt-1 flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-xs font-bold text-rose-300 transition hover:bg-rose-500/10"
                  >
                    <span className="grid h-8 w-8 place-items-center rounded-xl bg-rose-500/10 text-rose-400"><LogOut size={15} /></span>
                    Déconnexion
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}

export function MobileNavigation({ onMenuClick, isMenuOpen }) {
  const location = useLocation()
  const isMoreActive = !MOBILE_ITEMS.some((item) => location.pathname.startsWith(item.path))

  return (
    <nav className="mobile-navigation lg:hidden" aria-label="Navigation principale mobile">
      {MOBILE_ITEMS.map((item) => {
        const Icon = item.icon
        return (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/dashboard'}
            className={({ isActive }) => `mobile-navigation-item ${isActive ? 'active' : ''}`}
          >
            <Icon size={19} aria-hidden="true" />
            <span>{item.label}</span>
          </NavLink>
        )
      })}
      <button
        type="button"
        onClick={onMenuClick}
        className={`mobile-navigation-item ${isMoreActive || isMenuOpen ? 'active' : ''}`}
        aria-label="Ouvrir les autres modules"
        aria-expanded={isMenuOpen}
      >
        <FileText size={19} aria-hidden="true" />
        <span>Modules</span>
      </button>
    </nav>
  )
}
