import React, { useState } from 'react';
import { IconLock, IconUser } from '@tabler/icons-react';
import { useAuth } from '../context/AuthContext.jsx';
import ToastBanner from './ToastBanner.jsx';

const DEMO_USERS = [
  { username: 'admin', pass: 'admin123', label: 'Osvaldo', rol: 'Administrador' },
  { username: 'ana', pass: 'ana123', label: 'Ana', rol: 'Emp. Confianza' },
  { username: 'carlos', pass: 'carlos123', label: 'Carlos', rol: 'Empleado' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(username, password);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-shell">
      <div className="login-card">
        <div className="login-brand">
          <div className="brand-logo">A</div>
          <div>
            <div className="brand-name">Abarrotec</div>
            <div className="brand-tag">Módulo de Inventario · ESCOM 5CM1</div>
          </div>
        </div>

        <h1 className="login-title">Iniciar sesión</h1>
        <p className="login-sub">Control multialmacén, lotes PEPS y Kardex inmutable</p>

        {error && <ToastBanner toast={{ type: 'err', message: error }} onClose={() => setError('')} />}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="field">
            <label htmlFor="login-username">Usuario</label>
            <div style={{ position: 'relative' }}>
              <input
                id="login-username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Ej. admin"
                style={{ paddingLeft: 36 }}
              />
              <IconUser size={16} style={{ position: 'absolute', left: 11, top: 11, color: 'var(--grey-500)' }} />
            </div>
          </div>

          <div className="field">
            <label htmlFor="login-password">Contraseña</label>
            <div style={{ position: 'relative' }}>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                style={{ paddingLeft: 36 }}
              />
              <IconLock size={16} style={{ position: 'absolute', left: 11, top: 11, color: 'var(--grey-500)' }} />
            </div>
          </div>

          <button type="submit" className="btn btn-purple" style={{ marginTop: 6, padding: '11px 16px' }} disabled={busy}>
            {busy ? 'Validando...' : 'Entrar al sistema'}
          </button>
        </form>

        <div className="quick-roles">
          <div className="quick-roles-title">Cuentas rápidas de prueba (RBAC)</div>
          <div className="quick-role-grid">
            {DEMO_USERS.map((u) => (
              <button
                key={u.username}
                type="button"
                className="quick-role-btn"
                onClick={() => {
                  setUsername(u.username);
                  setPassword(u.pass);
                }}
              >
                <div className="quick-role-name">{u.label}</div>
                <div className="quick-role-tag">{u.rol}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
