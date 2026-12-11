import { useRef, useState } from 'react'
import {
  signIn, signUp, confirmSignUp, resendSignUpCode, confirmSignIn, autoSignIn,
} from 'aws-amplify/auth'
import { Eye, EyeOff, CircleAlert, CircleCheck, Mail, ArrowLeft, Sparkles, Camera, Lock } from 'lucide-react'
import { BrandMark } from './Header'
import '../lib/amplify'

// step: 'form'          email + password
//       'confirmSignUp' 6-digit code emailed after creating an account
//       'otp'           6-digit sign-in code (passwordless)
export default function AuthScreen() {
  const [mode, setMode]         = useState('signin')
  const [step, setStep]         = useState('form')
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [code, setCode]         = useState('')
  const [errors, setErrors]     = useState({}) // { email, password, code, form }
  const [notice, setNotice]     = useState('')
  const [loading, setLoading]   = useState(false)
  const emailRef = useRef(null)
  const passwordRef = useRef(null)
  const codeRef = useRef(null)

  function reset(nextMode = mode) {
    setMode(nextMode)
    setStep('form')
    setCode('')
    setErrors({})
    setNotice('')
  }

  function goToCode(nextStep, message) {
    setStep(nextStep)
    setCode('')
    setErrors({})
    setNotice(message)
    setTimeout(() => codeRef.current?.focus(), 0)
  }

  // Signed-in state is picked up by the Hub listener in App.
  async function handleSignInStep(nextStep) {
    switch (nextStep.signInStep) {
      case 'DONE':
        return
      case 'CONFIRM_SIGN_UP':
        await resendSignUpCode({ username: email.trim() })
        goToCode('confirmSignUp', `Confirm your email first. We sent a new code to ${email.trim()}.`)
        return
      case 'CONFIRM_SIGN_IN_WITH_EMAIL_CODE':
        goToCode('otp', `We sent a 6-digit code to ${email.trim()}.`)
        return
      default:
        setErrors({ form: `This sign-in step isn’t supported yet (${nextStep.signInStep}).` })
    }
  }

  async function run(fn) {
    if (loading) return
    setLoading(true)
    try { await fn() }
    catch (e) { setErrors({ form: friendly(e) }) }
    setLoading(false)
  }

  function validate({ needPassword }) {
    const next = {}
    if (!email.trim()) next.email = 'Enter your email address.'
    else if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = 'Enter an email address like name@example.com.'
    if (needPassword && !password) next.password = mode === 'signup' ? 'Choose a password.' : 'Enter your password.'
    setErrors(next)
    if (next.email) emailRef.current?.focus()
    else if (next.password) passwordRef.current?.focus()
    return !Object.keys(next).length
  }

  function submitAuth(e) {
    e.preventDefault()
    if (!validate({ needPassword: true })) return
    run(async () => {
      if (mode === 'signin') {
        const { nextStep } = await signIn({ username: email.trim(), password })
        await handleSignInStep(nextStep)
        return
      }
      const { nextStep } = await signUp({
        username: email.trim(),
        password,
        options: { userAttributes: { email: email.trim() }, autoSignIn: true },
      })
      if (nextStep.signUpStep === 'CONFIRM_SIGN_UP') {
        goToCode('confirmSignUp', `Account created. We sent a 6-digit code to ${email.trim()}.`)
      } else if (nextStep.signUpStep === 'COMPLETE_AUTO_SIGN_IN') {
        await handleSignInStep((await autoSignIn()).nextStep)
      }
    })
  }

  async function requestLoginCode() {
    const { nextStep } = await signIn({
      username: email.trim(),
      options: { authFlowType: 'USER_AUTH', preferredChallenge: 'EMAIL_OTP' },
    })
    await handleSignInStep(nextStep)
  }

  function sendLoginCode() {
    if (!validate({ needPassword: false })) return
    run(requestLoginCode)
  }

  function submitCode(e) {
    e.preventDefault()
    const clean = code.replace(/\D/g, '')
    if (clean.length !== 6) { setErrors({ code: 'Enter the 6-digit code from the email.' }); codeRef.current?.focus(); return }
    run(async () => {
      if (step === 'otp') {
        const { nextStep } = await confirmSignIn({ challengeResponse: clean })
        await handleSignInStep(nextStep)
        return
      }
      const { nextStep } = await confirmSignUp({ username: email.trim(), confirmationCode: clean })
      if (nextStep.signUpStep === 'COMPLETE_AUTO_SIGN_IN') {
        await handleSignInStep((await autoSignIn()).nextStep)
      } else {
        reset('signin')
        setNotice('Email confirmed. Sign in to continue.')
      }
    })
  }

  function resendCode() {
    run(async () => {
      if (step === 'otp') { await requestLoginCode(); return }
      await resendSignUpCode({ username: email.trim() })
      setNotice(`New code sent to ${email.trim()}.`)
    })
  }

  const fieldError = (id, msg) => msg && (
    <div id={`${id}-err`} className="field-error" role="alert"><CircleAlert size={16} aria-hidden="true" />{msg}</div>
  )

  return (
    <div className="auth">
      <aside className="auth-aside" aria-hidden="true">
        <BrandMark />
        <div className="auth-quote">
          <div className="eyebrow" style={{ color: '#d4af37' }}>Private watch catalogue</div>
          <h1 style={{ marginTop: 'var(--space-4)' }}>Every watch you own, and every one you’re after.</h1>
          <p>Catalogue your collection, keep a wishlist, and let AI fill in the specifications.</p>
        </div>
        <ul className="auth-points">
          <li><Sparkles size={18} /> Specs found for you, even for new releases</li>
          <li><Camera size={18} /> Your own photos, stored privately</li>
          <li><Lock size={18} /> Only you can see your vault</li>
        </ul>
      </aside>

      <main className="auth-panel">
        <div className="auth-form">
          <div className="mobile-brand"><BrandMark /></div>

          {step === 'form' ? (
            <>
              <h2>{mode === 'signin' ? 'Welcome back' : 'Create your vault'}</h2>
              <p className="intro">
                {mode === 'signin' ? 'Sign in to open your collection.' : 'It takes a minute. We’ll email you a code to confirm.'}
              </p>

              <div className="segmented segmented-full" role="radiogroup" aria-label="Sign in or create an account">
                <button type="button" role="radio" className="segmented-option" aria-checked={mode === 'signin'} onClick={() => reset('signin')}>Sign in</button>
                <button type="button" role="radio" className="segmented-option" aria-checked={mode === 'signup'} onClick={() => reset('signup')}>Create account</button>
              </div>

              {notice && <div className="alert alert-info" role="status"><CircleCheck size={18} aria-hidden="true" />{notice}</div>}
              {errors.form && <div className="alert alert-error" role="alert"><CircleAlert size={18} aria-hidden="true" />{errors.form}</div>}

              <form onSubmit={submitAuth} noValidate>
                <div className="field">
                  <label className="label" htmlFor="auth-email">Email</label>
                  <input
                    ref={emailRef}
                    id="auth-email"
                    className="input"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    value={email}
                    onChange={e => { setEmail(e.target.value); if (errors.email) setErrors(x => ({ ...x, email: undefined })) }}
                    aria-invalid={errors.email ? 'true' : undefined}
                    aria-describedby={errors.email ? 'auth-email-err' : undefined}
                  />
                  {fieldError('auth-email', errors.email)}
                </div>

                <div className="field">
                  <label className="label" htmlFor="auth-password">Password</label>
                  <div className="input-wrap">
                    <input
                      ref={passwordRef}
                      id="auth-password"
                      className="input"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={e => { setPassword(e.target.value); if (errors.password) setErrors(x => ({ ...x, password: undefined })) }}
                      aria-invalid={errors.password ? 'true' : undefined}
                      aria-describedby={[mode === 'signup' && 'auth-password-help', errors.password && 'auth-password-err'].filter(Boolean).join(' ') || undefined}
                    />
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => setShowPassword(v => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                    >
                      {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                    </button>
                  </div>
                  {mode === 'signup' && (
                    <div id="auth-password-help" className="helper">
                      At least 8 characters, with upper and lower case letters, a number and a symbol.
                    </div>
                  )}
                  {fieldError('auth-password', errors.password)}
                </div>

                <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
                  {loading ? <><span className="spinner" aria-hidden="true" /> Please wait…</> : mode === 'signin' ? 'Sign in' : 'Create account'}
                </button>
              </form>

              {mode === 'signin' && (
                <>
                  <div className="auth-alt">or</div>
                  <button type="button" className="btn btn-secondary btn-block" onClick={sendLoginCode} disabled={loading}>
                    <Mail size={18} aria-hidden="true" /> Email me a sign-in code
                  </button>
                </>
              )}
            </>
          ) : (
            <>
              <h2>Check your email</h2>
              <p className="intro">{notice}</p>
              {errors.form && <div className="alert alert-error" role="alert"><CircleAlert size={18} aria-hidden="true" />{errors.form}</div>}

              <form onSubmit={submitCode} noValidate>
                <div className="field">
                  <label className="label" htmlFor="auth-code">{step === 'otp' ? 'Sign-in code' : 'Verification code'}</label>
                  <input
                    ref={codeRef}
                    id="auth-code"
                    className="input tabular"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={12}
                    value={code}
                    onChange={e => { setCode(e.target.value); if (errors.code) setErrors(x => ({ ...x, code: undefined })) }}
                    aria-invalid={errors.code ? 'true' : undefined}
                    aria-describedby={errors.code ? 'auth-code-err' : 'auth-code-help'}
                    style={{ fontSize: 22, letterSpacing: '0.3em' }}
                  />
                  {errors.code ? fieldError('auth-code', errors.code) : <div id="auth-code-help" className="helper">The code expires after a few minutes.</div>}
                </div>
                <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
                  {loading ? <><span className="spinner" aria-hidden="true" /> Checking…</> : step === 'otp' ? 'Sign in' : 'Confirm email'}
                </button>
              </form>

              <div className="code-actions">
                <button type="button" className="btn-link" onClick={() => reset()} disabled={loading}>
                  <ArrowLeft size={16} aria-hidden="true" /> Use a different email
                </button>
                <button type="button" className="btn-link" onClick={resendCode} disabled={loading}>Send a new code</button>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  )
}

// Cognito's messages are mostly fine; a few common ones get a clearer recovery path.
function friendly(e) {
  const name = e?.name || ''
  if (name === 'NotAuthorizedException') return 'That email and password don’t match. Check them, or sign in with an email code instead.'
  if (name === 'UserNotFoundException') return 'There’s no account with that email. Create one instead.'
  if (name === 'UsernameExistsException') return 'An account with that email already exists. Sign in instead.'
  if (name === 'CodeMismatchException') return 'That code isn’t right. Check the email, or send a new code.'
  if (name === 'ExpiredCodeException') return 'That code has expired. Send a new code.'
  if (name === 'InvalidPasswordException') return e.message.replace(/^Password did not conform with policy: /, 'Password needs: ')
  if (name === 'LimitExceededException' || name === 'TooManyRequestsException') return 'Too many attempts. Wait a few minutes and try again.'
  return e?.message || 'Something went wrong. Try again.'
}
