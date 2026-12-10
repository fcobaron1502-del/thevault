import { useState } from 'react'
import {
  signIn, signUp, confirmSignUp, resendSignUpCode, confirmSignIn, autoSignIn,
} from 'aws-amplify/auth'
import '../lib/amplify'

// step: 'form'          email + password
//       'confirmSignUp' 6-digit code emailed after creating an account
//       'otp'           6-digit sign-in code (passwordless, replaces the magic link)
export default function AuthScreen() {
  const [mode, setMode]         = useState('signin')
  const [step, setStep]         = useState('form')
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode]         = useState('')
  const [status, setStatus]     = useState(null) // { msg, type }
  const [loading, setLoading]   = useState(false)

  function showStatus(msg, type) { setStatus({ msg, type }) }
  function clearStatus()         { setStatus(null) }

  function switchTab(m) {
    setMode(m)
    setStep('form')
    setCode('')
    clearStatus()
  }

  // Signed-in state is picked up by the Hub listener in App.
  async function handleSignInStep(nextStep) {
    switch (nextStep.signInStep) {
      case 'DONE':
        return
      case 'CONFIRM_SIGN_UP':
        await resendSignUpCode({ username: email })
        setStep('confirmSignUp')
        setCode('')
        showStatus('Confirm your email first. We sent you a new code.', 'ok')
        return
      case 'CONFIRM_SIGN_IN_WITH_EMAIL_CODE':
        setStep('otp')
        setCode('')
        showStatus('✓ Code sent! Check your email.', 'ok')
        return
      default:
        showStatus(`Unsupported sign-in step: ${nextStep.signInStep}`, 'error')
    }
  }

  async function run(fn) {
    if (loading) return
    setLoading(true)
    try { await fn() }
    catch (e) { showStatus(e.message, 'error') }
    setLoading(false)
  }

  function submitAuth() {
    if (!email || !password) { showStatus('Please enter email and password.', 'error'); return }
    run(async () => {
      if (mode === 'signin') {
        const { nextStep } = await signIn({ username: email, password })
        await handleSignInStep(nextStep)
        return
      }
      const { nextStep } = await signUp({
        username: email,
        password,
        options: { userAttributes: { email }, autoSignIn: true },
      })
      if (nextStep.signUpStep === 'CONFIRM_SIGN_UP') {
        setStep('confirmSignUp')
        setCode('')
        showStatus('✓ Account created! We emailed you a 6-digit code.', 'ok')
      } else if (nextStep.signUpStep === 'COMPLETE_AUTO_SIGN_IN') {
        await handleSignInStep((await autoSignIn()).nextStep)
      }
    })
  }

  function submitCode() {
    if (!code.trim()) { showStatus('Enter the code from your email.', 'error'); return }
    run(async () => {
      if (step === 'otp') {
        const { nextStep } = await confirmSignIn({ challengeResponse: code.trim() })
        await handleSignInStep(nextStep)
        return
      }
      const { nextStep } = await confirmSignUp({ username: email, confirmationCode: code.trim() })
      if (nextStep.signUpStep === 'COMPLETE_AUTO_SIGN_IN') {
        await handleSignInStep((await autoSignIn()).nextStep)
      } else {
        switchTab('signin')
        showStatus('✓ Email confirmed. You can sign in now.', 'ok')
      }
    })
  }

  async function requestLoginCode() {
    const { nextStep } = await signIn({
      username: email,
      options: { authFlowType: 'USER_AUTH', preferredChallenge: 'EMAIL_OTP' },
    })
    await handleSignInStep(nextStep)
  }

  function sendLoginCode() {
    if (!email) { showStatus('Enter your email first.', 'error'); return }
    run(requestLoginCode)
  }

  function resendCode() {
    run(async () => {
      if (step === 'otp') { await requestLoginCode(); return }
      await resendSignUpCode({ username: email })
      showStatus('✓ New code sent.', 'ok')
    })
  }

  const linkStyle = { background:'none', border:'none', color:'var(--text-dim)', fontSize:'11px', cursor:'pointer', letterSpacing:'.05em', textDecoration:'underline' }

  return (
    <div id="authScreen">
      <div className="auth-box">
        <div className="auth-logo">
          <div className="auth-logo-text">The Vault</div>
          <div className="auth-logo-sub">Watch Collection</div>
        </div>
        <div className="auth-body">
          <div className="auth-tabs">
            <button className={`auth-tab${mode === 'signin' ? ' active' : ''}`} onClick={() => switchTab('signin')}>Sign In</button>
            <button className={`auth-tab${mode === 'signup' ? ' active' : ''}`} onClick={() => switchTab('signup')}>Create Account</button>
          </div>

          {status && (
            <div className={`auth-status status-${status.type}`}>{status.msg}</div>
          )}

          {step === 'form' && (
            <>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input
                  className="form-input"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && submitAuth()}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Password</label>
                <input
                  className="form-input"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && submitAuth()}
                />
                {mode === 'signup' && (
                  <div style={{ fontSize:'11px', color:'var(--text-dim)', marginTop:'6px', letterSpacing:'.05em' }}>
                    At least 8 characters, with upper and lower case letters, a number and a symbol.
                  </div>
                )}
              </div>

              <button
                className="btn-submit"
                style={{ width: '100%', justifyContent: 'center', marginTop: '8px' }}
                onClick={submitAuth}
                disabled={loading}
              >
                {loading ? 'Please wait…' : mode === 'signin' ? 'Sign In' : 'Create Account'}
              </button>

              {mode === 'signin' && (
                <div style={{ textAlign: 'center', marginTop: '16px' }}>
                  <button onClick={sendLoginCode} style={linkStyle} disabled={loading}>
                    Email me a sign-in code instead
                  </button>
                </div>
              )}
            </>
          )}

          {step !== 'form' && (
            <>
              <div className="form-group">
                <label className="form-label">
                  {step === 'otp' ? 'Sign-in code' : 'Verification code'}
                </label>
                <input
                  className="form-input"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="123456"
                  value={code}
                  onChange={e => setCode(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && submitCode()}
                  autoFocus
                />
                <div style={{ fontSize:'11px', color:'var(--text-dim)', marginTop:'6px', letterSpacing:'.05em' }}>
                  Sent to {email}
                </div>
              </div>

              <button
                className="btn-submit"
                style={{ width: '100%', justifyContent: 'center', marginTop: '8px' }}
                onClick={submitCode}
                disabled={loading}
              >
                {loading ? 'Please wait…' : step === 'otp' ? 'Sign In' : 'Confirm Email'}
              </button>

              <div style={{ display:'flex', justifyContent:'space-between', marginTop: '16px' }}>
                <button onClick={() => switchTab(mode)} style={linkStyle} disabled={loading}>← Back</button>
                <button onClick={resendCode} style={linkStyle} disabled={loading}>Send a new code</button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
