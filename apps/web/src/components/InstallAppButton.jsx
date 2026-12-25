import React, { useEffect, useState } from 'react'
import { Download, Share, Smartphone, X } from 'lucide-react'

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
}

function isAppleMobileDevice() {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

export function InstallAppButton() {
  const [installPrompt, setInstallPrompt] = useState(null)
  const [installed, setInstalled] = useState(isStandalone)
  const [helpOpen, setHelpOpen] = useState(false)
  const [promptError, setPromptError] = useState('')
  const appleDevice = isAppleMobileDevice()

  useEffect(() => {
    const updateStandaloneState = () => setInstalled(isStandalone())
    const displayMode = window.matchMedia('(display-mode: standalone)')
    const handleBeforeInstall = (event) => {
      event.preventDefault()
      setInstallPrompt(event)
    }
    const handleInstalled = () => {
      setInstalled(true)
      setInstallPrompt(null)
      setHelpOpen(false)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstall)
    window.addEventListener('appinstalled', handleInstalled)
    displayMode.addEventListener('change', updateStandaloneState)

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall)
      window.removeEventListener('appinstalled', handleInstalled)
      displayMode.removeEventListener('change', updateStandaloneState)
    }
  }, [])

  if (installed) return null

  const handleInstall = async () => {
    setPromptError('')
    if (!installPrompt) {
      setHelpOpen(true)
      return
    }

    try {
      await installPrompt.prompt()
      const choice = await installPrompt.userChoice
      setInstallPrompt(null)
      if (choice.outcome === 'accepted') setInstalled(true)
      else setHelpOpen(true)
    } catch (error) {
      console.error('Impossible de lancer l’installation de Kelasi Na Biso :', error)
      setPromptError('Le navigateur n’a pas pu ouvrir la fenêtre d’installation. Essayez depuis le menu du navigateur.')
      setHelpOpen(true)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleInstall}
        className="pwa-install-button"
        aria-label="Installer Kelasi Na Biso"
        title="Installer Kelasi Na Biso"
      >
        <Download size={17} aria-hidden="true" />
        <span>Installer</span>
      </button>

      {helpOpen && (
        <div
          className="pwa-install-backdrop"
          onClick={() => setHelpOpen(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-app-title"
            className="pwa-install-dialog"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="pwa-install-heading">
              <div className="pwa-install-title">
                <span className="pwa-install-icon">
                  <Smartphone size={20} aria-hidden="true" />
                </span>
                <div>
                  <h2 id="install-app-title">Installer Kelasi Na Biso</h2>
                  <p>Accès rapide depuis l’écran d’accueil</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="pwa-install-close"
                aria-label="Fermer"
              >
                <X size={18} />
              </button>
            </div>

            {promptError && <p className="pwa-install-error">{promptError}</p>}

            <div className="pwa-install-steps">
              {appleDevice ? (
                <p>
                  <Share size={17} aria-hidden="true" />
                  Dans Safari, touchez <strong className="text-white">Partager</strong>, puis <strong className="text-white">Sur l’écran d’accueil</strong> et enfin <strong className="text-white">Ajouter</strong>.
                </p>
              ) : (
                <p>Dans le menu de votre navigateur, choisissez <strong className="text-white">Installer l’application</strong> ou <strong className="text-white">Ajouter à l’écran d’accueil</strong>.</p>
              )}
            </div>

            <p className="pwa-install-note">
              L’installation nécessite une connexion HTTPS, sauf sur l’ordinateur qui ouvre l’adresse locale. Pour installer l’application sur un autre appareil, elle doit être publiée sur un serveur HTTPS.
            </p>
            <button type="button" onClick={() => setHelpOpen(false)} className="pwa-install-dismiss">
              Compris
            </button>
          </section>
        </div>
      )}
    </>
  )
}
