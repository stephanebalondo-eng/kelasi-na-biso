import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { api } from '../lib/api.js'

const AppContext = createContext(null)

export const PAGE_CONFIG = {
  dashboard: { title: 'Tableau de bord', eyebrow: "Vue d'ensemble", icon: 'LayoutDashboard' },
  students: { title: 'Élèves', eyebrow: 'Suivi des inscriptions et dossiers scolaires', icon: 'GraduationCap' },
  classes: { title: 'Classes', eyebrow: 'Organisation des classes et effectifs', icon: 'Layers' },
  teachers: { title: 'Personnel', eyebrow: 'Équipe pédagogique et administrative', icon: 'Users' },
  attendance: { title: 'Présences', eyebrow: 'Feuille quotidienne de présence par classe', icon: 'CalendarCheck' },
  grades: { title: 'Notes & résultats', eyebrow: 'Évaluations et résultats scolaires', icon: 'BarChart3' },
  payments: { title: 'Paiements', eyebrow: 'Suivi des frais et encaissements', icon: 'Wallet' },
  documents: { title: 'Documents', eyebrow: "Documents de l'établissement", icon: 'FolderOpen' },
  reports: { title: 'Rapports', eyebrow: 'Indicateurs calculés depuis les données enregistrées', icon: 'FileBarChart' },
  'class-reports': { title: 'Comptes rendus', eyebrow: 'Suivi hebdomadaire des classes', icon: 'ClipboardCheck' },
  settings: { title: 'Paramètres', eyebrow: "Configuration de l'établissement", icon: 'Settings' },
}

export function AppProvider({ children }) {
  const [user, setUser] = useState(null)
  const [authStatus, setAuthStatus] = useState({ loading: true, setupRequired: false, message: '', serverDown: false })
  const [data, setData] = useState({})
  const [dashboard, setDashboard] = useState(null)
  const [dbStatus, setDbStatus] = useState({ status: 'loading', text: 'Connexion au serveur de données…' })
  const [toast, setToast] = useState({ message: '', visible: false })
  const [accountCredentials, setAccountCredentials] = useState(null)
  const [recordModal, setRecordModal] = useState({ open: false, page: null, fields: {}, defaults: {} })
  const [attendanceState, setAttendanceState] = useState({
    classId: '',
    date: '',
    records: [],
    dirty: false,
  })

  const showToast = useCallback((message) => {
    setToast({ message, visible: true })
    setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }))
    }, 3500)
  }, [])

  const refreshDashboard = useCallback(async () => {
    const dash = await api('dashboard')
    setDashboard(dash)
    return dash
  }, [])

  const refreshAll = useCallback(async (currentPage = 'dashboard') => {
    setDbStatus({ status: 'loading', text: 'Chargement des données de l’établissement…' })
    const today = new Date()
    const yyyy = today.getFullYear()
    const mm = String(today.getMonth() + 1).padStart(2, '0')
    const dd = String(today.getDate()).padStart(2, '0')
    const defaultDate = `${yyyy}-${mm}-${dd}`

    const isDirector = user?.role === 'DIRECTOR'
    const [
      dashData,
      students,
      classes,
      staff,
      attendance,
      grades,
      payments,
      documents,
      reports,
      settings,
      classReports,
    ] = await Promise.all([
      api('dashboard'),
      api('students'),
      api('classes'),
      isDirector ? api('staff') : Promise.resolve([]),
      api(`attendance?date=${encodeURIComponent(attendanceState.date || defaultDate)}`),
      api('grades'),
      isDirector ? api('payments') : Promise.resolve([]),
      api('documents'),
      api('reports'),
      isDirector ? api('settings') : Promise.resolve(null),
      api('class-reports'),
    ])

    setDashboard(dashData)
    setAttendanceState((prev) => ({
      ...prev,
      date: attendance.date,
      records: attendance.records,
      dirty: false,
    }))

    setData({
      students,
      classes,
      teachers: staff,
      attendance: attendance.records,
      attendanceDate: attendance.date,
      grades,
      payments,
      documents,
      reports,
      settings,
      classReports,
    })

    setDbStatus({
      status: 'success',
      text: `Base de données connectée — ${user?.school_name || ''}.`,
    })
    return true
  }, [user, attendanceState.date])

  const refreshCurrentUser = useCallback(async () => {
    const res = await api('me')
    setUser(res.user)
  }, [])

  const signOut = useCallback(async (callApi = true) => {
    if (attendanceState.dirty) {
      const confirm = window.confirm('Les changements de présence non enregistrés seront perdus. Continuer ?')
      if (!confirm) return
    }
    if (callApi) {
      try {
        await api('logout', { method: 'POST', body: '{}' })
      } catch (e) {
        console.error(e)
      }
    }
    setUser(null)
    setData({})
    setDashboard(null)
    setAttendanceState({ classId: '', date: '', records: [], dirty: false })
    setDbStatus({ status: 'loading', text: "Connectez-vous pour accéder aux données de l'établissement." })
  }, [attendanceState.dirty])

  useEffect(() => {
    async function initAuth() {
      try {
        const status = await api('auth/status')
        setAuthStatus({
          loading: false,
          setupRequired: status.setup_required,
          message: status.setup_required
            ? "Le service est prêt. Inscrivez votre établissement pour créer le premier compte."
            : '',
          serverDown: false,
        })
        if (!status.setup_required) {
          try {
            const meRes = await api('me')
            setUser(meRes.user)
          } catch (err) {
            setDbStatus({ status: 'success', text: 'Base de données prête — connectez-vous pour continuer.' })
          }
        } else {
          setDbStatus({ status: 'success', text: "Aucun compte configuré — créez le premier espace administrateur." })
        }
      } catch (error) {
        const fileProtocol = window.location.protocol === 'file:'
        const serverDown = fileProtocol || error instanceof TypeError
        const msg = serverDown
          ? 'Le serveur de données ne répond pas. Vérifiez votre connexion et réessayez.'
          : error.message
        setAuthStatus({ loading: false, setupRequired: false, message: msg, serverDown: true })
        setDbStatus({ status: 'error', text: msg })
      }
    }
    initAuth()
  }, [])

  return (
    <AppContext.Provider
      value={{
        user,
        setUser,
        authStatus,
        setAuthStatus,
        data,
        setData,
        dashboard,
        setDashboard,
        dbStatus,
        setDbStatus,
        toast,
        showToast,
        accountCredentials,
        setAccountCredentials,
        recordModal,
        setRecordModal,
        attendanceState,
        setAttendanceState,
        refreshDashboard,
        refreshAll,
        refreshCurrentUser,
        signOut,
      }}
    >
      {children}
    </AppContext.Provider>
  )
}

export function useApp() {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp must be used within AppProvider')
  return context
}
