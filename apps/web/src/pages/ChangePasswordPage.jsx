import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, KeyRound, Loader2, Save } from 'lucide-react'
import { AuthLayout } from '../components/AuthLayout.jsx'
import { useApp } from '../context/AppContext.jsx'
import { api } from '../lib/api.js'

export function ChangePasswordPage() {
  const { user, setUser, showToast } = useApp()
  const navigate = useNavigate()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    if (newPassword !== confirmation) {
      setError('Les deux nouveaux mots de passe ne correspondent pas.')
      return
    }
    setSubmitting(true)
    try {
      const result = await api('account/password', {
        method: 'POST',
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      })
      setUser(result.user)
      showToast('Mot de passe modifié. Votre espace est maintenant accessible.')
      navigate('/dashboard', { replace: true })
    } catch (requestError) {
      setError(requestError.message || 'Impossible de modifier le mot de passe.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      kicker="Sécurisation du compte"
      title="Choisissez votre mot de passe"
      description={`Bonjour ${user?.first_name || ''}, remplacez le mot de passe provisoire avant d’accéder à votre espace.`}
      footerNote="Votre mot de passe est haché avant d’être enregistré dans la base de données."
    >
      <div className="animate-fade-up">
        <div className="mb-7 flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-500/15 text-blue-300 ring-1 ring-blue-400/20">
            <KeyRound size={20} />
          </div>
          <div>
            <h2 className="font-display text-2xl font-extrabold text-white">Première connexion</h2>
            <p className="mt-1 text-xs text-slate-400">12 caractères, majuscule, minuscule, chiffre et symbole.</p>
          </div>
        </div>

        {error && (
          <div role="alert" className="mb-5 flex items-center gap-3 rounded-2xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            <AlertCircle size={17} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="form-group">
            <label htmlFor="current-password" className="form-label">Mot de passe provisoire</label>
            <input
              id="current-password"
              type="password"
              autoComplete="current-password"
              className="form-input"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="new-password" className="form-label">Nouveau mot de passe</label>
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              minLength={12}
              className="form-input"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="confirm-password" className="form-label">Confirmer le nouveau mot de passe</label>
            <input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              minLength={12}
              className="form-input"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              required
            />
          </div>
          <button type="submit" disabled={submitting} className="btn btn-primary w-full justify-center">
            {submitting ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {submitting ? 'Enregistrement…' : 'Sécuriser mon compte'}
          </button>
        </form>
      </div>
    </AuthLayout>
  )
}
