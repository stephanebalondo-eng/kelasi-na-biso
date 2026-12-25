import React, { useState, useEffect } from 'react'
import { X, Save, Loader2 } from 'lucide-react'
import { useApp } from '../context/AppContext.jsx'
import { api, todayString } from '../lib/api.js'
import { MODULES } from '../config/moduleConfig.js'
import { IconTile } from './ui.jsx'

export function RecordModal() {
  const { recordModal, setRecordModal, data, refreshAll, refreshCurrentUser, showToast, user } = useApp()
  const [formData, setFormData] = useState({})
  const [file, setFile] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const page = recordModal.page
  const moduleConfig = page ? MODULES[page] : null

  useEffect(() => {
    if (recordModal.open && moduleConfig) {
      const initial = {}
      if (page === 'settings' && data?.settings) {
        Object.assign(initial, data.settings)
      }
      moduleConfig.fields?.forEach((f) => {
        if (f.value !== undefined) initial[f.name] = f.value
        else if (initial[f.name] === undefined) initial[f.name] = ''
      })
      if (
        user?.role === 'CLASS_TEACHER' &&
        ['students', 'documents'].includes(page) &&
        data?.classes?.[0]
      ) {
        initial.class_id = String(data.classes[0].id)
      }
      if (page === 'attendance') initial.date = todayString()
      if (page === 'grades') initial.assessed_at = todayString()
      if (page === 'payments') initial.paid_at = todayString()
      setFormData(initial)
      setFile(null)
      setError('')
    }
  }, [recordModal.open, page, moduleConfig, data])

  if (!recordModal.open || !moduleConfig || !moduleConfig.fields) return null

  const handleChange = (name, value) => {
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      let result
      if (page === 'documents') {
        if (!file) throw new Error('Veuillez sélectionner un fichier à importer.')
        const fd = new FormData()
        fd.append('title', formData.title)
        fd.append('category', formData.category)
        if (formData.class_id) fd.append('class_id', formData.class_id)
        fd.append('file', file)
        result = await api('documents', { method: 'POST', body: fd })
      } else {
        const payload = { ...formData }
        if (page === 'payments') {
          payload.currency = user?.currency || 'USD'
          payload.amount_minor = Math.round(Number(payload.amount || 0) * 100)
          delete payload.amount
        }
        result = await api(moduleConfig.endpoint, {
          method: 'POST',
          body: JSON.stringify(payload),
        })
      }

      if (page === 'settings') {
        await refreshCurrentUser()
      }
      await refreshAll(page)
      setRecordModal({ open: false, page: null })
      showToast(
        page === 'payments'
          ? `Paiement ${result.reference || ''} enregistré.`
          : 'Enregistrement effectué dans la base de données.'
      )
    } catch (err) {
      setError(err.message || 'Une erreur est survenue.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={() => setRecordModal({ open: false, page: null })}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="flex items-start gap-4">
            <IconTile icon={Save} tone="indigo" size="md" className="hidden sm:grid" />
            <div>
              <h3 className="modal-title">{moduleConfig.action}</h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Renseignez les informations pour enregistrer dans la base de données de l’établissement.
              </p>
            </div>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={() => setRecordModal({ open: false, page: null })}
          >
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="modal-body">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {moduleConfig.fields.map((field) => {
              const halfWidth = [
                'first_name',
                'last_name',
                'capacity',
                'room',
                'gender',
                'date_of_birth',
                'score',
                'maximum',
                'method',
                'paid_at',
              ].includes(field.name)

              return (
                <div key={field.name} className={halfWidth ? '' : 'md:col-span-2'}>
                  <label className="form-label block mb-1.5">
                    {field.label}
                    {field.required && <span className="text-rose-400 ml-1">*</span>}
                  </label>

                  {field.type === 'select' ? (
                    <select
                      required={field.required}
                      className="form-select"
                      value={formData[field.name] || ''}
                      onChange={(e) => handleChange(field.name, e.target.value)}
                    >
                      <option value="">Sélectionner</option>
                      {field.optionsSource ? (
                        (data?.[field.optionsSource] || [])
                          .filter((item) => !field.optionsFilter || field.optionsFilter(item))
                          .map((item) => (
                          <option key={item.id} value={item.id}>
                            {field.optionLabel(item)}
                          </option>
                          ))
                      ) : (
                        field.options?.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))
                      )}
                    </select>
                  ) : field.type === 'file' ? (
                    <input
                      type="file"
                      required={field.required}
                      accept={field.accept}
                      className="form-input file:mr-4 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:bg-blue-500/20 file:text-blue-300 hover:file:bg-blue-500/30"
                      onChange={(e) => setFile(e.target.files?.[0] || null)}
                    />
                  ) : (
                    <input
                      type={field.type || 'text'}
                      required={field.required}
                      min={field.min}
                      max={field.max}
                      step={field.step}
                      list={field.suggestions?.length ? `${page}-${field.name}-suggestions` : undefined}
                      className="form-input"
                      value={formData[field.name] ?? ''}
                      onChange={(e) => handleChange(field.name, e.target.value)}
                    />
                  )}
                  {field.suggestions?.length > 0 && (
                    <datalist id={`${page}-${field.name}-suggestions`}>
                      {field.suggestions.map((suggestion) => (
                        <option key={suggestion} value={suggestion} />
                      ))}
                    </datalist>
                  )}
                </div>
              )
            })}
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setRecordModal({ open: false, page: null })}
            >
              Annuler
            </button>
            <button type="submit" disabled={submitting} className="btn btn-primary">
              {submitting ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              {submitting ? 'Enregistrement…' : moduleConfig.action}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
