import { type FormEvent, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { login, loginWithOtp, qrGenerate, type QrGenerateResponse, qrPoll } from '../api/auth'
import { useAuth } from '../auth/AuthContext'
import { Button } from '../components/ui/Button'
import { TextField } from '../components/fields/TextField'
import { getOrCreateRoomId } from '../common/hooks/useRemoteControl'
import { setIsTv } from '../common/hooks/useIsTv'
import styles from './login.module.css'

type Mode = 'password' | 'otp' | 'qr'
const modes = { password: 'Password', otp: 'OTP', qr: 'QR Code' }

function QrLogin({ tv }: { tv: boolean }) {
  const { setUser } = useAuth()
  const navigate = useNavigate()
  const [qr, setQr] = useState<QrGenerateResponse | null>(null)
  const [message, setMessage] = useState('')
  const [attempt, setAttempt] = useState(0)
  const regenerate = () => setAttempt(n => n + 1)

  useEffect(() => {
    let active = true
    let timer: ReturnType<typeof setTimeout>
    setMessage('')
    setQr(null)
    qrGenerate(tv ? getOrCreateRoomId() : undefined).then(({ data }) => {
      if (!active) return
      setQr(data)
      const expires = Date.now() + 295_000
      async function poll() {
        if (Date.now() > expires) return setMessage('QR code expired.')
        try {
          const result = await qrPoll(data.pollToken)
          if (!active) return
          if (result.status === 410) return setMessage('QR code expired.')
          if (result.data.done && result.data.token) {
            localStorage.setItem('token', result.data.token)
            setUser({ id: '', username: result.data.username!, role: result.data.role! })
            navigate(tv ? '/streaming' : '/', { replace: true })
            return
          }
        } catch (error) {
          if (active && (error as { response?: { status?: number } }).response?.status === 410) {
            return setMessage('QR code expired.')
          }
        }
        if (active) timer = setTimeout(poll, 2000)
      }
      timer = setTimeout(poll, 2000)
    }).catch(() => { if (active) setMessage('Could not generate QR code') })
    return () => { active = false; clearTimeout(timer) }
  }, [attempt, tv, navigate, setUser])

  return <div className={styles.qrSection}>
    {message ? <>
      <p className={styles.qrExpired} role="alert">{message}</p>
      <Button variant="primary" onClick={regenerate}>Generate New</Button>
    </> : qr ? <>
      <img className={styles.qrImage} src={'data:image/png;base64,' + qr.qrImage} alt="QR code" />
      <div className={styles.qrNumber}>{String(qr.number).padStart(2, '0')}</div>
      <p className={styles.qrHint}>Scan with your phone, then enter the number shown above.</p>
      <div className={styles.qrStatus}><span className={styles.qrStatusDot} />Waiting for confirmation…</div>
      <Button variant="ghost" size="sm" onClick={regenerate}>Regenerate</Button>
    </> : <p className={styles.qrHint}>Generating QR code…</p>}
  </div>
}

export function LoginPage({ tv = false }: { tv?: boolean }) {
  const { setUser } = useAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState<Mode>(tv ? 'qr' : 'password')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  useEffect(() => setIsTv(tv), [tv])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { data } = mode === 'otp' ? await loginWithOtp(otp) : await login(username, password)
      localStorage.setItem('token', data.token)
      setUser({ id: '', username: data.username, role: data.role })
      navigate('/', { replace: true })
    } catch { setError('Invalid credentials') }
    finally { setLoading(false) }
  }

  return <div className={tv ? styles.page + ' ' + styles.tvPage : styles.page}>
    <div className={styles.card}>
      <h1 className={styles.title}>Welcome back</h1>
      <p className={styles.subtitle}>Sign in to My Tools</p>
      {!tv && <div className={styles.tabs}>
        {(Object.keys(modes) as Mode[]).map(key => (
          <Button key={key} type="button" className={styles.tab} aria-pressed={mode === key}
            variant={mode === key ? 'primary' : 'ghost'} onClick={() => { setError(''); setMode(key) }}>
            {modes[key]}
          </Button>
        ))}
      </div>}
      {tv || mode === 'qr' ? <QrLogin tv={tv} /> : (
        <form onSubmit={submit} className={styles.form}>
          {mode === 'password' ? <>
            <TextField label="Username" placeholder="Enter username" value={username}
              onChange={e => setUsername(e.target.value)} autoComplete="username" required />
            <TextField label="Password" type="password" placeholder="Enter password" value={password}
              onChange={e => setPassword(e.target.value)} autoComplete="current-password" required />
          </> : <TextField label="OTP Code" placeholder="Enter OTP code" value={otp}
            onChange={e => setOtp(e.target.value)} autoComplete="one-time-code" required />}
          {error && <div className={styles.error} role="alert">{error}</div>}
          <Button type="submit" variant="primary" className={styles.submitBtn} disabled={loading}>
            {loading ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>
      )}
    </div>
  </div>
}
