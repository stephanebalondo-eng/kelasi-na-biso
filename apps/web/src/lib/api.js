/**
 * API helper for Kelasi Na Biso
 */
export async function api(path, options = {}) {
  const isFormData = options.body instanceof FormData
  const headers = {
    Accept: 'application/json',
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  }

  const response = await fetch(`/api/${path}`, {
    credentials: 'same-origin',
    ...options,
    headers,
  })

  const contentType = response.headers.get('content-type') || ''
  const body = contentType.includes('application/json') ? await response.json() : null

  if (!response.ok) {
    const errorMsg = body?.error || `Erreur du serveur (${response.status}).`
    throw new Error(errorMsg)
  }

  return body
}

export function todayString() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

export function fullName(record) {
  return `${record?.first_name || ''} ${record?.last_name || ''}`.trim()
}

export function displayDate(value) {
  if (!value) return '—'
  const dateStr = String(value).slice(0, 10)
  const date = new Date(`${dateStr}T00:00:00`)
  if (Number.isNaN(date.getTime())) return String(value)
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export function formatMoney(minor, currency = 'USD') {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: currency || 'USD',
  }).format((Number(minor) || 0) / 100)
}

export function statusLabel(value) {
  return ({
    ACTIVE: 'Actif',
    INACTIVE: 'Inactif',
    ARCHIVED: 'Archivé',
    PENDING: 'En attente',
    REVIEW: 'À vérifier',
    PRESENT: 'Présent',
    LATE: 'En retard',
    ABSENT: 'Absent',
    EXCUSED: 'Excusé',
    REVERSED: 'Contrepassé',
    CONFIRMED: 'Confirmé',
  })[value] || value || 'Non renseigné'
}

export function downloadCsv(filename, rows) {
  const csv = rows
    .map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(';'))
    .join('\r\n')
  const blob = new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
