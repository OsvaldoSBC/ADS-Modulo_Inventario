import React, { useState } from 'react';
import { IconUpload, IconDownload, IconCheck } from '@tabler/icons-react';
import { api, downloadFile } from '../../api.js';
import ToastBanner from '../../components/ToastBanner.jsx';

export default function ProductoImportarPage({ onChanged }) {
  const [modo, setModo] = useState('ACTUALIZAR_Y_AGREGAR');
  const [archivo, setArchivo] = useState(null);
  const [preview, setPreview] = useState(null);
  const [pinAdmin, setPinAdmin] = useState('');
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);

  async function descargarPlantilla() {
    try {
      await downloadFile('/productos/importar/plantilla', 'plantilla_productos_abarrotec.xlsx');
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    }
  }

  async function prevalidar(e) {
    e.preventDefault();
    if (!archivo) {
      setToast({ type: 'err', message: 'msj2: Seleccione un archivo .xlsx para prevalidar.' });
      return;
    }
    setBusy(true);
    setToast(null);
    try {
      const fd = new FormData();
      fd.append('archivo', archivo);
      fd.append('modo', modo);
      const res = await api.producto.prevalidarExcel(fd);
      setPreview(res);
      setToast({
        type: res.con_error > 0 ? 'warn' : 'ok',
        message: `Prevalidación lista en ${res.tiempo_ms} ms: ${res.validas} válida(s), ${res.con_error} con conflicto.`,
      });
    } catch (err) {
      setPreview(null);
      setToast({ type: 'err', message: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function confirmar() {
    if (!preview) return;
    setBusy(true);
    setToast(null);
    try {
      const res = await api.producto.confirmarExcel({
        filas: preview.filas,
        modo: preview.modo,
        pin_admin: pinAdmin,
      });
      setToast({ type: 'ok', message: res.mensaje });
      setPreview(null);
      setPinAdmin('');
      setArchivo(null);
      await onChanged?.();
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      <section className="main-card">
        <div className="main-card-header">
          <div>
            <h2>Importar catálogo desde Excel (.xlsx)</h2>
            <div className="main-card-sub">Validación previa de estructura, duplicados, departamentos y márgenes en transacción ACID</div>
          </div>
          <button type="button" className="btn btn-soft btn-sm" onClick={descargarPlantilla}>
            <IconDownload size={15} /> Descargar plantilla oficial
          </button>
        </div>

        <div className="main-card-body">
          <form onSubmit={prevalidar} className="form-grid">
            <div className="field">
              <label htmlFor="imp-modo">Modo de importación</label>
              <select id="imp-modo" value={modo} onChange={(e) => setModo(e.target.value)}>
                <option value="ACTUALIZAR_Y_AGREGAR">Actualizar existentes y agregar nuevos</option>
                <option value="SOLO_AGREGAR">Solo agregar nuevos</option>
              </select>
            </div>

            <div className="field" style={{ gridColumn: 'span 2' }}>
              <label htmlFor="imp-file">Archivo Excel (.xlsx / .xls)</label>
              <input
                id="imp-file"
                type="file"
                accept=".xlsx,.xls"
                onChange={(e) => setArchivo(e.target.files?.[0] || null)}
              />
            </div>

            <div className="field">
              <button type="submit" className="btn btn-purple" disabled={busy}>
                <IconUpload size={16} /> 1. Prevalidar archivo
              </button>
            </div>
          </form>
        </div>
      </section>

      {preview && (
        <section className="main-card">
          <div className="main-card-header">
            <div>
              <h2>Vista previa de importación</h2>
              <div className="main-card-sub">
                Válidas: <strong>{preview.validas}</strong> · Con error: <strong>{preview.con_error}</strong>
              </div>
            </div>
            {preview.validas > 0 && (
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                {preview.requiere_pin && (
                  <input
                    type="password"
                    value={pinAdmin}
                    onChange={(e) => setPinAdmin(e.target.value)}
                    placeholder="PIN Admin (filas bajo costo)"
                    style={{
                      padding: '7px 10px',
                      borderRadius: 8,
                      border: '1px solid var(--error-main)',
                      background: 'var(--grey-50)',
                      color: 'var(--grey-900)',
                    }}
                  />
                )}
                <button type="button" className="btn btn-purple btn-sm" onClick={confirmar} disabled={busy}>
                  <IconCheck size={15} /> 2. Confirmar importación
                </button>
              </div>
            )}
          </div>
          <div className="table-wrap">
            <table className="table-compact">
              <thead>
                <tr>
                  <th>Fila</th>
                  <th>Acción</th>
                  <th>Código</th>
                  <th>Descripción</th>
                  <th>Departamento</th>
                  <th>Costo</th>
                  <th>Venta</th>
                  <th>Validación</th>
                </tr>
              </thead>
              <tbody>
                {preview.filas.map((f) => (
                  <tr key={f.fila}>
                    <td>{f.fila}</td>
                    <td><span className="badge blue">{f.accion}</span></td>
                    <td><code>{f.codigo_barras}</code></td>
                    <td>{f.descripcion}</td>
                    <td>{f.departamento}</td>
                    <td>${Number(f.precio_costo).toFixed(2)}</td>
                    <td><strong>${Number(f.precio_venta).toFixed(2)}</strong></td>
                    <td>
                      <span className={`badge ${!f.ok ? 'err' : f.bajo_costo ? 'warn' : 'ok'}`}>
                        {f.mensaje}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
