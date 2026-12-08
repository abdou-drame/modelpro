import { useState, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, EyeSlash, CheckCircle } from '@phosphor-icons/react'
import { authApi } from '@/lib/api'
import { useAuthStore } from '@/store/authStore'

type Step = 'credentials' | 'otp'
type ErrorType = null | 'invalid' | 'suspended'

const BRAND_FEATURES = [
  'CRM & pipeline commercial',
  'Devis, commandes et factures en FCFA',
  'Suivi des stocks et alertes de rupture',
  'Analyse de santé financière',
  'Accès par rôle — Admin, Commercial, Finance, Stock',
]

export default function LoginPage() {
  const navigate = useNavigate()
  const setAuth = useAuthStore((s) => s.setAuth)

  const [step, setStep] = useState<Step>('credentials')
  const [telephone, setTelephone] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [otp, setOtp] = useState(['', '', '', '', '', ''])
  const [pendingTempToken, setPendingTempToken] = useState<string | null>(null)
  const [errorType, setErrorType] = useState<ErrorType>(null)
  const [loading, setLoading] = useState(false)
  const otpRefs = useRef<(HTMLInputElement | null)[]>([])

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErrorType(null)
    setLoading(true)
    try {
      const { data } = await authApi.login(telephone, password)
      if (data.requiresTwoFactor && data.tempToken) {
        setPendingTempToken(data.tempToken)
        setStep('otp')
      } else {
        setAuth(data.token, data.user, data.company)
        navigate('/dashboard')
      }
    } catch (err: any) {
      const status = err?.response?.status
      setErrorType(status === 403 ? 'suspended' : 'invalid')
    } finally {
      setLoading(false)
    }
  }

  function handleOtpChange(index: number, value: string) {
    if (!/^\d?$/.test(value)) return
    const next = [...otp]
    next[index] = value
    setOtp(next)
    if (value && index < 5) otpRefs.current[index + 1]?.focus()
  }

  function handleOtpKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus()
    }
  }

  async function handleOtpSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!pendingTempToken) return
    setErrorType(null)
    setLoading(true)
    try {
      const { data } = await authApi.verifyOtp(pendingTempToken, otp.join(''))
      setAuth(data.token, data.user, data.company)
      navigate('/dashboard')
    } catch {
      setErrorType('invalid')
    } finally {
      setLoading(false)
    }
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '11px 14px',
    borderRadius: '10px',
    border: '1px solid var(--color-border)',
    background: 'var(--color-surface)',
    color: 'var(--color-text)',
    fontSize: '14px',
    outline: 'none',
    transition: 'border-color 0.15s',
    boxSizing: 'border-box',
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', fontFamily: 'var(--font-sans)' }}>
      <style>{`
        .login-brand-panel { display: none; }
        .login-mobile-logo { display: flex; }
        @media(min-width: 1024px) {
          .login-brand-panel { display: flex !important; }
          .login-mobile-logo { display: none !important; }
        }
        @media(max-width: 400px) {
          .login-otp-input { width: 38px !important; height: 46px !important; font-size: 18px !important; }
        }
      `}</style>

      {/* Left brand panel */}
      <div className="login-brand-panel" style={{
        width: '420px', flexShrink: 0, background: 'var(--color-sidebar-bg)',
        flexDirection: 'column', justifyContent: 'space-between',
        padding: '40px 40px 32px',
      }}>
        {/* Logo — cliquable → landing */}
        <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '12px', textDecoration: 'none' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'var(--color-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <svg width="20" height="20" viewBox="0 0 32 32" fill="none">
              <path d="M7 24V8L16 17L25 8V24" stroke="white" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div>
            <div style={{ color: '#fff', fontWeight: 700, fontSize: '18px', lineHeight: 1 }}>Naatalix</div>
            <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '11px', marginTop: '2px' }}>par ATAABA</div>
          </div>
        </Link>

        {/* Tagline + features */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div>
            <h2 style={{ color: '#fff', fontSize: '28px', fontWeight: 800, lineHeight: 1.2, marginBottom: '12px', letterSpacing: '-0.4px' }}>
              Pilotez votre PME<br />en toute sérénité.
            </h2>
            <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '14px', lineHeight: 1.65 }}>
              La plateforme de gestion pensée pour les entreprises d'Afrique de l'Ouest.
            </p>
          </div>

          <ul style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: 0, listStyle: 'none' }}>
            {BRAND_FEATURES.map((f, i) => (
              <li key={i} style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', color: 'rgba(255,255,255,0.65)' }}>
                <CheckCircle size={14} weight="fill" color="var(--color-primary)" style={{ flexShrink: 0 }} />
                {f}
              </li>
            ))}
          </ul>
        </div>

        <div style={{ color: 'rgba(255,255,255,0.25)', fontSize: '12px' }}>
          © {new Date().getFullYear()} ATAABA · Dakar, Sénégal
        </div>
      </div>

      {/* Right form panel */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 'clamp(24px, 5vw, 48px)', background: 'var(--color-background)', overflowY: 'auto', minHeight: '100vh' }}>

        {/* Mobile logo — cliquable → landing */}
        <Link to="/" className="login-mobile-logo" style={{ alignItems: 'center', gap: '10px', marginBottom: '32px', textDecoration: 'none' }}>
          <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: 'var(--color-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="17" height="17" viewBox="0 0 32 32" fill="none">
              <path d="M7 24V8L16 17L25 8V24" stroke="white" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <span style={{ fontWeight: 700, fontSize: '17px', color: 'var(--color-text)' }}>Naatalix</span>
        </Link>

        <div style={{ width: '100%', maxWidth: '400px' }}>

          {step === 'credentials' ? (
            <form onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div>
                <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--color-text)', marginBottom: '6px', letterSpacing: '-0.3px' }}>
                  Connexion
                </h1>
                <p style={{ fontSize: '14px', color: 'var(--color-text-secondary)' }}>
                  Accédez à votre espace professionnel
                </p>
              </div>

              {errorType === 'invalid' && (
                <div style={{ padding: '12px 14px', borderRadius: '10px', background: 'var(--color-danger-bg)', border: '1px solid var(--color-danger)', color: 'var(--color-danger-text)', fontSize: '13px', lineHeight: 1.5 }}>
                  <strong>Identifiants incorrects.</strong> Vérifiez votre numéro et votre mot de passe.
                </div>
              )}
              {errorType === 'suspended' && (
                <div style={{ padding: '12px 14px', borderRadius: '10px', background: 'var(--color-warning-bg)', border: '1px solid var(--color-warning)', color: 'var(--color-warning-text)', fontSize: '13px', lineHeight: 1.5 }}>
                  <strong>Compte suspendu.</strong> Contactez votre administrateur ou le support ATAABA.
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text)' }}>Numéro de téléphone</span>
                  <input
                    type="tel"
                    required
                    value={telephone}
                    onChange={(e) => setTelephone(e.target.value)}
                    placeholder="+221 77 000 00 00"
                    style={inputStyle}
                    onFocus={(e) => (e.target.style.borderColor = 'var(--color-primary)')}
                    onBlur={(e) => (e.target.style.borderColor = 'var(--color-border)')}
                  />
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text)' }}>Mot de passe</span>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      style={{ ...inputStyle, paddingRight: '44px' }}
                      onFocus={(e) => (e.target.style.borderColor = 'var(--color-primary)')}
                      onBlur={(e) => (e.target.style.borderColor = 'var(--color-border)')}
                    />
                    <button type="button" onClick={() => setShowPassword((v) => !v)}
                      style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', display: 'flex', padding: '2px' }}>
                      {showPassword ? <EyeSlash size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </label>
              </div>

              <button type="submit" disabled={loading}
                style={{ width: '100%', padding: '13px', borderRadius: '11px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '15px', fontWeight: 600, cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.75 : 1, transition: 'opacity 0.2s' }}>
                {loading ? 'Connexion...' : 'Se connecter'}
              </button>

              <p style={{ textAlign: 'center', fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                Pas encore de compte ?{' '}
                <Link to="/register" style={{ color: 'var(--color-primary)', fontWeight: 600, textDecoration: 'none' }}>
                  Créer un espace entreprise
                </Link>
              </p>
            </form>

          ) : (
            <form onSubmit={handleOtpSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <div>
                <h1 style={{ fontSize: '22px', fontWeight: 800, color: 'var(--color-text)', marginBottom: '6px' }}>
                  Vérification en deux étapes
                </h1>
                <p style={{ fontSize: '14px', color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
                  Un code à 6 chiffres a été envoyé à votre numéro de téléphone.
                </p>
              </div>

              {errorType === 'invalid' && (
                <div style={{ padding: '12px 14px', borderRadius: '10px', background: 'var(--color-danger-bg)', border: '1px solid var(--color-danger)', color: 'var(--color-danger-text)', fontSize: '13px' }}>
                  Code incorrect. Vérifiez et réessayez.
                </div>
              )}

              <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'nowrap' }}>
                {otp.map((digit, i) => (
                  <input key={i} className="login-otp-input"
                    ref={(el) => { otpRefs.current[i] = el }}
                    type="text" inputMode="numeric" maxLength={1}
                    value={digit}
                    onChange={(e) => handleOtpChange(i, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(i, e)}
                    style={{
                      width: '46px', height: '54px',
                      textAlign: 'center', fontSize: '20px', fontWeight: 700,
                      borderRadius: '12px', border: '1.5px solid var(--color-border)',
                      background: 'var(--color-surface)', color: 'var(--color-text)',
                      outline: 'none', transition: 'border-color 0.15s',
                      caretColor: 'var(--color-primary)', flexShrink: 0,
                    }}
                    onFocus={(e) => (e.target.style.borderColor = 'var(--color-primary)')}
                    onBlur={(e) => (e.target.style.borderColor = 'var(--color-border)')}
                  />
                ))}
              </div>

              <button type="submit" disabled={loading || otp.some((d) => !d)}
                style={{ width: '100%', padding: '13px', borderRadius: '11px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '15px', fontWeight: 600, cursor: (loading || otp.some((d) => !d)) ? 'not-allowed' : 'pointer', opacity: (loading || otp.some((d) => !d)) ? 0.65 : 1, transition: 'opacity 0.2s' }}>
                {loading ? 'Vérification...' : 'Confirmer'}
              </button>

              <button type="button" onClick={() => { setStep('credentials'); setOtp(['', '', '', '', '', '']); setErrorType(null) }}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-secondary)', fontSize: '13px', textDecoration: 'underline' }}>
                Retour à la connexion
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
