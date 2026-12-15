import React, { useState } from 'react';
import { IconLock, IconUser, IconSun, IconMoon } from '@tabler/icons-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import ToastBanner from './ToastBanner.jsx';

const QUICK_USERS = [
  { username: 'admin', pass: 'admin123', label: 'Administrador', rol: 'Acceso total' },
  { username: 'confianza', pass: 'confianza123', label: 'Confianza', rol: 'Operación' },
  { username: 'empleado', pass: 'empleado123', label: 'Empleado', rol: 'Caja y consulta' },
];

export default function LoginPage({ subtitle = 'Punto de Venta · Producto', description = 'Catálogo maestro, tarifas, promociones y etiquetas' }) {
  const { login } = useAuth();
  const { theme, toggleTheme } = useTheme();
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
      <div className="login-card" style={{ position: 'relative' }}>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={toggleTheme}
          style={{ position: 'absolute', top: 16, right: 16 }}
          aria-label="Cambiar tema"
        >
          {theme === 'light' ? <IconMoon size={15} /> : <IconSun size={15} />}
          <span>{theme === 'light' ? 'Oscuro' : 'Claro'}</span>
        </button>

        <div className="login-brand">
          <div className="brand-logo">A</div>
          <div>
            <div className="brand-name">Abarrotec</div>
            <div className="brand-tag">{subtitle}</div>
          </div>
        </div>

        <h1 className="login-title">Iniciar sesión</h1>
        <p className="login-sub">{description}</p>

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
          <div className="quick-roles-title">Acceso rápido</div>
          <div className="quick-role-grid">
            {QUICK_USERS.map((u) => (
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
