import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { api } from '../utils/api'
import { useSession } from '../store'

export default function Account({ mode }) {
  const { user, setUser, login } = useSession()
  const { state } = useLocation()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(state?.notice)
  const [busy, setBusy] = useState(false)
  const profile = mode === 'profile'
  const register = mode === 'register'
  const verify = mode === 'verify-email'
  const title = profile
    ? 'Your profile'
    : verify
      ? 'Verify your email'
      : register
        ? 'Create account'
        : 'Log in'
  const from = state?.from || '/'

  if (user && !profile) return <Navigate to={from} replace />

  async function submit(e) {
    e.preventDefault()
    const fields = Object.fromEntries(new FormData(e.currentTarget))
    const resend = e.nativeEvent.submitter?.value === 'resend'
    if (resend && !e.currentTarget.elements.email.reportValidity()) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (profile) {
        setUser(await api.patch('/users/me', fields))
        setNotice('Name updated.')
      } else if (resend) {
        await api.post('/auth/resend-otp', { email: fields.email })
        setNotice('If your account is awaiting verification, a new code is on its way.')
      } else {
        const result = await api.post('/auth/' + mode, fields)
        if (register) navigate('/verify', { state: { email: fields.email, from } })
        else if (verify)
          navigate('/login', {
            state: { email: fields.email, from, notice: 'Email verified. Please log in.' },
          })
        else login(result)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="panel form-card">
      <h1>{title}</h1>
      {verify && <p>Enter the six-digit code sent to your email. It expires in five minutes.</p>}
      <form onSubmit={submit}>
        {(register || profile) && (
          <label>
            Name
            <input
              name="name"
              defaultValue={user?.name}
              autoComplete="name"
              required
              maxLength={100}
            />
          </label>
        )}
        <label>
          Email
          <input
            type="email"
            name="email"
            autoComplete="email"
            defaultValue={user?.email || state?.email}
            disabled={profile}
            required
            maxLength={254}
          />
        </label>
        {verify && (
          <label>
            Verification code
            <input
              name="otp"
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              required
            />
          </label>
        )}
        {!profile && !verify && (
          <label>
            Password
            <input
              type="password"
              name="password"
              autoComplete={register ? 'new-password' : 'current-password'}
              required
              minLength={8}
              maxLength={72}
              placeholder={register ? 'At least 8 characters' : ''}
            />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        <button disabled={busy}>
          {busy ? 'Please wait…' : profile ? 'Save changes' : verify ? 'Verify email' : title}
        </button>
        {verify && (
          <button className="secondary" value="resend" formNoValidate disabled={busy}>
            Resend code
          </button>
        )}
      </form>
      {!profile && (
        <div className="form-links">
          {mode === 'login' ? (
            <p>
              New to Encore?{' '}
              <Link to="/register" state={{ from }}>
                Sign up
              </Link>
            </p>
          ) : (
            <Link to="/login" state={{ from }}>
              Back to login
            </Link>
          )}
          {!verify && (
            <Link to="/verify" state={{ from }}>
              Verify an existing account
            </Link>
          )}
        </div>
      )}
    </section>
  )
}
