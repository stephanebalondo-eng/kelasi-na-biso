import React, { useEffect, useState } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useApp } from './context/AppContext.jsx'
import { MobileNavigation, Sidebar, Topbar } from './components/Layout.jsx'
import { RecordModal } from './components/RecordModal.jsx'
import { Toast } from './components/Toast.jsx'
import { LoginPage } from './pages/LoginPage.jsx'
import { RegisterPage } from './pages/RegisterPage.jsx'
import { DashboardPage } from './pages/DashboardPage.jsx'
import { AttendancePage } from './pages/AttendancePage.jsx'
import { StudentsPage } from './pages/StudentsPage.jsx'
import { ClassesPage } from './pages/ClassesPage.jsx'
import { TeachersPage } from './pages/TeachersPage.jsx'
import { GradesPage } from './pages/GradesPage.jsx'
import { PaymentsPage } from './pages/PaymentsPage.jsx'
import { DocumentsPage } from './pages/DocumentsPage.jsx'
import { ReportsPage } from './pages/ReportsPage.jsx'
import { SettingsPage } from './pages/SettingsPage.jsx'
import { ClassReportsPage } from './pages/ClassReportsPage.jsx'
import { ChangePasswordPage } from './pages/ChangePasswordPage.jsx'
import { Loader2 } from 'lucide-react'

export default function App() {
  const { user, authStatus, dbStatus, refreshAll, attendanceState } = useApp()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const location = useLocation()

  // Refresh all data when user is logged in
  useEffect(() => {
    if (user) {
      refreshAll(location.pathname.replace('/', '') || 'dashboard').catch((err) => {
        console.error('Failed to load app data:', err)
      })
    }
  }, [user?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Warn on unsaved attendance changes
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (attendanceState.dirty) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [attendanceState.dirty])

  // Loading initial auth state
  if (authStatus.loading) {
    return (
      <div className="app-shell min-h-screen bg-[#04060f] flex flex-col items-center justify-center text-white px-6">
        <div className="relative mb-8">
          <div className="absolute inset-0 rounded-[28px] bg-gradient-to-br from-blue-500/40 to-violet-600/40 blur-2xl animate-pulse-glow" />
          <div className="relative w-20 h-20 rounded-[28px] bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 flex items-center justify-center font-extrabold text-4xl shadow-2xl shadow-indigo-500/30 ring-1 ring-white/25 font-display">
            K
          </div>
        </div>
        <Loader2 size={30} className="animate-spin text-blue-400" />
        <p className="mt-5 text-sm font-semibold text-slate-400">Initialisation de Kelasi Na Biso…</p>
        <div className="mt-8 h-1.5 w-48 overflow-hidden rounded-full bg-white/10">
          <div className="h-full w-1/2 animate-[shimmer_1.4s_linear_infinite] rounded-full bg-gradient-to-r from-transparent via-blue-400 to-transparent" />
        </div>
      </div>
    )
  }

  // Public Auth Routes
  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  }

  if (Number(user.must_change_password) === 1) {
    return <ChangePasswordPage />
  }

  const isDirector = user.role === 'DIRECTOR'

  // Authenticated Application Shell
  return (
    <div className="app-shell min-h-screen bg-[#04060f] text-slate-100 flex">
      <div aria-hidden className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <div className="absolute -top-40 left-[6%] h-[460px] w-[460px] rounded-full bg-blue-600/20 blur-[130px] animate-float" />
        <div className="absolute -right-32 top-[22%] h-[420px] w-[420px] rounded-full bg-violet-600/20 blur-[130px] animate-float [animation-delay:1.4s]" />
        <div className="absolute -bottom-40 left-[28%] h-[380px] w-[380px] rounded-full bg-emerald-500/10 blur-[120px] animate-float [animation-delay:2.6s]" />
        <div className="absolute left-1/2 top-1/3 h-[560px] w-[560px] -translate-x-1/2 rounded-full ring-conic opacity-[0.08] animate-spin-slow" />
      </div>

      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="relative z-10 flex-1 lg:ml-[280px] flex flex-col min-h-screen">
        <Topbar onMenuClick={() => setSidebarOpen(true)} />

        {/* Database Status Banner */}
        {dbStatus.status !== 'success' && (
          <div className="mx-auto flex max-w-[1600px] items-center gap-2.5 border-b border-amber-400/15 bg-amber-400/[0.07] px-5 py-3 text-xs font-semibold text-amber-200 sm:px-7 lg:px-10">
            <span className="h-2 w-2 rounded-full bg-amber-300 animate-pulse shadow-[0_0_12px_rgba(251,191,36,0.9)]" />
            <span>{dbStatus.text}</span>
          </div>
        )}

        {/* Main Content */}
        <main key={location.pathname} className="app-main mx-auto w-full max-w-[1600px] flex-1 p-5 sm:p-7 lg:p-10 overflow-y-auto">
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/attendance" element={<AttendancePage />} />
            <Route path="/class-reports" element={<ClassReportsPage />} />
            <Route path="/reports" element={isDirector ? <ReportsPage /> : <Navigate to="/dashboard" replace />} />
            <Route path="/settings" element={isDirector ? <SettingsPage /> : <Navigate to="/dashboard" replace />} />

            <Route path="/students" element={<StudentsPage />} />
            <Route path="/classes" element={isDirector ? <ClassesPage /> : <Navigate to="/dashboard" replace />} />
            <Route path="/teachers" element={isDirector ? <TeachersPage /> : <Navigate to="/dashboard" replace />} />
            <Route path="/grades" element={<GradesPage />} />
            <Route path="/payments" element={isDirector ? <PaymentsPage /> : <Navigate to="/dashboard" replace />} />
            <Route path="/documents" element={<DocumentsPage />} />

            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </main>
      </div>

      <MobileNavigation
        onMenuClick={() => setSidebarOpen((open) => !open)}
        isMenuOpen={sidebarOpen}
      />

      {/* Global Modals & Toasts */}
      <RecordModal />
      <Toast />
    </div>
  )
}
