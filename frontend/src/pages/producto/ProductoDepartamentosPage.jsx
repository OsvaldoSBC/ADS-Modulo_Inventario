import React, { useCallback, useEffect, useState } from 'react';
import { IconFolder, IconPlus, IconTrash, IconSearch, IconShieldLock } from '@tabler/icons-react';
import { api } from '../../api.js';
import ToastBanner from '../../components/ToastBanner.jsx';
import { Modal } from '../../components/Modal.jsx';

export default function ProductoDepartamentosPage({ onChanged }) {
  const [busqueda, setBusqueda] = useState('');
  const [items, setItems] = useState([]);
  const [aviso, setAviso] = useState('');
  const [toast, setToast] = useState(null);

  const [nombre, setNombre] = useState('');
  const [codigo, setCodigo] = useState('');
  const [margen, setMargen] = useState('20');
  const [guardando, setGuardando] = useState(false);

  const [confirmDepto, setConfirmDepto] = useState(null);

  const cargar = useCallback(async () => {
    try {
      const res = await api.departamentos.listar(busqueda);
      setItems(res.items || []);
      setAviso(res.mensaje || '');
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    }
  }, [busqueda]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  async function crear(e) {
    e.preventDefault();
    setGuardando(true);
    setToast(null);
    try {
      const res = await api.departamentos.crear({
        nombre,
        codigo,
        margen_utilidad_sugerido: Number(margen || 20),
      });
      setToast({ type: 'ok', message: res.mensaje });
      setNombre('');
      setCodigo('');
      await cargar();
      onChanged?.();
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    } finally {
      setGuardando(false);
    }
  }

  async function confirmarEliminar() {
    if (!confirmDepto) return;
    try {
      const res = await api.departamentos.eliminar(confirmDepto.id_departamento);
      setToast({
        type: 'ok',
        message: `${res.mensaje} (${res.reasignados} artículo(s) reasignados a '- Sin Departamento -').`,
      });
      setConfirmDepto(null);
      await cargar();
      onChanged?.();
    } catch (err) {
      setToast({ type: 'err', message: err.message });
      setConfirmDepto(null);
    }
  }

  return (
    <>
      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      <section className="main-card">
        <div className="main-card-header">
          <div>
            <h2>Nuevo departamento</h2>
            <div className="main-card-sub">Clasificación del catálogo con protección de la categoría predeterminada</div>
          </div>
          <span className="badge purple">
            <IconFolder size={13} /> Categorías
          </span>
        </div>
        <div className="main-card-body">
          <form onSubmit={crear} className="form-grid">
            <div className="field" style={{ gridColumn: 'span 2' }}>
              <label htmlFor="dep-nombre">Nombre del departamento *</label>
              <input
                id="dep-nombre"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. Limpieza y Hogar"
              />
            </div>
            <div className="field">
              <label htmlFor="dep-codigo">Código (opcional)</label>
              <input
                id="dep-codigo"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                placeholder="Ej. LIMP"
              />
            </div>
            <div className="field">
              <label htmlFor="dep-margen">Margen sugerido (%)</label>
              <input
                id="dep-margen"
                type="number"
                step="0.01"
                value={margen}
                onChange={(e) => setMargen(e.target.value)}
              />
            </div>
            <div className="field">
              <button type="submit" className="btn btn-purple" disabled={guardando}>
                <IconPlus size={16} /> Guardar departamento
              </button>
            </div>
          </form>
        </div>
      </section>

      <section className="main-card">
        <div className="main-card-header">
          <h2>Departamentos registrados</h2>
          <div style={{ position: 'relative', width: 260, maxWidth: '100%' }}>
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar departamento..."
              style={{
                width: '100%',
                padding: '7px 10px 7px 32px',
                borderRadius: 8,
                border: '1px solid var(--grey-300)',
                background: 'var(--grey-50)',
                color: 'var(--grey-900)',
              }}
            />
            <IconSearch size={15} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--grey-500)' }} />
          </div>
        </div>
        <div className="main-card-body">
          {aviso && <div className="toast-banner warn">{aviso}</div>}
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Código</th>
                  <th>Departamento</th>
                  <th>Margen sugerido</th>
                  <th>Productos</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {items.map((d) => (
                  <tr key={d.id_departamento}>
                    <td>{d.id_departamento}</td>
                    <td><code>{d.codigo}</code></td>
                    <td><strong style={{ color: 'var(--grey-900)' }}>{d.nombre}</strong></td>
                    <td>{Number(d.margen_utilidad_sugerido).toFixed(2)}%</td>
                    <td>{d.total_productos}</td>
                    <td>
                      {d.es_predeterminado ? (
                        <span className="badge warn">
                          <IconShieldLock size={13} /> Protegido
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => setConfirmDepto(d)}
                        >
                          <IconTrash size={14} /> Eliminar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <Modal
        open={Boolean(confirmDepto)}
        title="Confirmar eliminación de departamento"
        onClose={() => setConfirmDepto(null)}
        footer={
          <>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirmDepto(null)}>
              Cancelar
            </button>
            <button type="button" className="btn btn-purple btn-sm" onClick={confirmarEliminar}>
              Confirmar eliminación
            </button>
          </>
        }
      >
        {confirmDepto && (
          <p style={{ margin: 0, lineHeight: 1.5 }}>
            Se eliminará el departamento <strong>{confirmDepto.nombre}</strong>. Los{' '}
            <strong>{confirmDepto.total_productos}</strong> producto(s) asignados se reasignarán automáticamente a{' '}
            <code>- Sin Departamento -</code> de forma automática y segura.
          </p>
        )}
      </Modal>
    </>
  );
}
