import React, { useEffect, useState } from 'react';
import {
  IconPlugConnected,
  IconLink,
  IconUnlink,
  IconArrowRight,
  IconCode,
  IconDatabase,
  IconExternalLink,
} from '@tabler/icons-react';

const STORAGE_KEY = 'abarrotec_module_urls';

function loadSavedUrls() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

export default function ModuleSlotPage({ moduleDef, onSelectModule }) {
  const [savedUrls, setSavedUrls] = useState(loadSavedUrls);
  const [urlInput, setUrlInput] = useState('');

  const activeUrl = savedUrls[moduleDef.id] || moduleDef.remoteUrl || '';

  useEffect(() => {
    setUrlInput(activeUrl);
  }, [moduleDef.id, activeUrl]);

  function handleConnectUrl(e) {
    e.preventDefault();
    const cleaned = urlInput.trim();
    if (!cleaned) return;
    const next = { ...savedUrls, [moduleDef.id]: cleaned };
    setSavedUrls(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  function handleDisconnectUrl() {
    const next = { ...savedUrls };
    delete next[moduleDef.id];
    setSavedUrls(next);
    setUrlInput('');
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  if (activeUrl) {
    return (
      <section className="main-card">
        <div className="main-card-header">
          <div>
            <h2>
              {moduleDef.label} ({moduleDef.code}) · Conectado externamente
            </h2>
            <div className="main-card-sub">
              Origen acoplado: <code>{activeUrl}</code>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <a
              href={activeUrl}
              target="_blank"
              rel="noreferrer"
              className="btn btn-soft btn-sm"
            >
              <IconExternalLink size={15} /> Abrir aparte
            </a>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={handleDisconnectUrl}
            >
              <IconUnlink size={15} /> Desconectar URL
            </button>
          </div>
        </div>
        <div style={{ background: '#fff' }}>
          <iframe
            title={`Módulo ${moduleDef.label}`}
            src={activeUrl}
            style={{ width: '100%', height: '72vh', border: 'none', display: 'block' }}
          />
        </div>
      </section>
    );
  }

  const c = moduleDef.contract || {};

  return (
    <>
      <section className="main-card">
        <div className="main-card-header">
          <div>
            <h2>
              Módulo {moduleDef.label} ({moduleDef.code}) — Espacio listo para integración
            </h2>
            <div className="main-card-sub">{moduleDef.subtitle}</div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-purple btn-sm"
              onClick={() => onSelectModule('inventario')}
            >
              Ir a Inventario <IconArrowRight size={15} />
            </button>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => onSelectModule('integracion')}
            >
              <IconPlugConnected size={15} /> Ver capa int_*
            </button>
          </div>
        </div>

        <div className="main-card-body">
          <div className="toast-banner warn" style={{ marginBottom: 18 }}>
            <div>
              <strong>{moduleDef.label}</strong> pertenece a otro equipo del proyecto y no está montado en esta instancia.
              Puedes acoplarlo al instante en esta barra superior sin modificar el código del Módulo de Inventario.
            </div>
          </div>

          <form onSubmit={handleConnectUrl} className="form-grid" style={{ alignItems: 'end' }}>
            <div className="field" style={{ gridColumn: 'span 2' }}>
              <label htmlFor="module-url-input">
                Acoplar interfaz externa por URL (ej. servidor Vite/React de otro equipo)
              </label>
              <input
                id="module-url-input"
                type="url"
                placeholder="http://localhost:5174"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
              />
            </div>
            <div className="field">
              <button type="submit" className="btn btn-blue">
                <IconLink size={16} /> Conectar módulo aquí
              </button>
            </div>
          </form>
        </div>
      </section>

      <div className="dash-two-col">
        <section className="main-card">
          <div className="main-card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <IconCode size={18} color="var(--purple-dark)" />
              <h2>Integración en código React</h2>
            </div>
          </div>
          <div className="main-card-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 13 }}>
              <strong>1. Dentro de esta barra superior:</strong> registra el componente en{' '}
              <code>{c.repoPath}</code> o define <code>VITE_MODULE_{moduleDef.id.toUpperCase()}_URL</code> en <code>.env</code>.
            </div>
            <div style={{ fontSize: 13 }}>
              <strong>2. Dentro de otro frontend:</strong> importa{' '}
              <code>{'<InventarioModule embedded />'}</code> desde <code>frontend/src/InventarioModule.jsx</code> para embeber solo Inventario sin duplicar el header.
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--grey-500)' }}>{c.notes}</p>
          </div>
        </section>

        <section className="main-card">
          <div className="main-card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <IconDatabase size={18} color="var(--blue-dark)" />
              <h2>Contrato API y tablas int_*</h2>
            </div>
          </div>
          <div className="main-card-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--grey-500)', marginBottom: 4 }}>
                Endpoints compartidos
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {(c.apiInbound || []).concat(c.apiOutbound || []).map((ep) => (
                  <span key={ep} className="badge info">{ep}</span>
                ))}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--grey-500)', marginBottom: 4 }}>
                Tablas de enlace / referencia
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {(c.intTables || []).map((tb) => (
                  <code key={tb} style={{ background: 'var(--grey-50)', padding: '3px 8px', borderRadius: 6, border: '1px solid var(--grey-200)' }}>
                    {tb}
                  </code>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
