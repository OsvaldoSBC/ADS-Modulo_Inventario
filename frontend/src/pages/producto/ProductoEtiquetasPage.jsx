import React, { useState } from 'react';
import { IconBarcode, IconPlus, IconTrash, IconPrinter } from '@tabler/icons-react';
import { api } from '../../api.js';
import ToastBanner from '../../components/ToastBanner.jsx';

export default function ProductoEtiquetasPage({ productos }) {
  const [prodId, setProdId] = useState(String(productos[0]?.id_producto || ''));
  const [copias, setCopias] = useState('2');
  const [forzar290, setForzar290] = useState(false);
  const [formato, setFormato] = useState('ADHESIVA_58');
  const [incluirPrecio, setIncluirPrecio] = useState(true);
  const [incluirUnidad, setIncluirUnidad] = useState(true);
  const [cola, setCola] = useState([]);
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);

  const selectedId = prodId || String(productos[0]?.id_producto || '');

  function agregar() {
    const p = productos.find((x) => String(x.id_producto) === String(selectedId));
    const numCopias = Number(copias);
    if (!p) return;
    if (!(numCopias >= 1)) {
      setToast({ type: 'err', message: 'msj2: La cantidad de copias debe ser mayor o igual a 1.' });
      return;
    }
    setCola([
      ...cola,
      {
        uid: Date.now() + Math.random(),
        id_producto: p.id_producto,
        codigo: p.codigo_barras_principal || p.sku,
        descripcion: p.descripcion,
        precio_venta: p.precio_venta,
        unidad_venta: p.unidad_venta,
        copias: Math.floor(numCopias),
        forzar_290: forzar290,
      },
    ]);
    setToast(null);
  }

  async function generarPdf() {
    setBusy(true);
    setToast(null);
    try {
      await api.producto.generarEtiquetasPdf({
        items: cola.map((c) => ({
          id_producto: c.id_producto,
          copias: c.copias,
          forzar_290: c.forzar_290,
        })),
        formato,
        incluir_precio: incluirPrecio,
        incluir_unidad: incluirUnidad,
      });
      setToast({ type: 'ok', message: 'msj18: Operación realizada correctamente en el catálogo de productos.' });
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
            <h2>Etiquetas de código de barras (Prefijo 290)</h2>
            <div className="main-card-sub">Impresión térmica 58 mm / 80 mm y cenefa de anaquel en PDF</div>
          </div>
          <span className="badge purple">
            <IconBarcode size={13} /> MP-CU17
          </span>
        </div>

        <div className="main-card-body">
          <div className="form-grid" style={{ marginBottom: 14 }}>
            <div className="field" style={{ gridColumn: 'span 2' }}>
              <label htmlFor="et-prod">Producto</label>
              <select id="et-prod" value={selectedId} onChange={(e) => setProdId(e.target.value)}>
                {productos.filter((p) => p.activo).map((p) => (
                  <option key={p.id_producto} value={p.id_producto}>
                    {p.codigo_barras_principal || p.sku} · {p.descripcion} (${Number(p.precio_venta).toFixed(2)})
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="et-copias">Copias (&gt;= 1)</label>
              <input
                id="et-copias"
                type="number"
                min="1"
                value={copias}
                onChange={(e) => setCopias(e.target.value)}
              />
            </div>

            <div className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <input
                id="et-290"
                type="checkbox"
                checked={forzar290}
                onChange={(e) => setForzar290(e.target.checked)}
                style={{ width: 'auto' }}
              />
              <label htmlFor="et-290" style={{ margin: 0 }}>Asignar prefijo 290</label>
            </div>

            <div className="field">
              <button type="button" className="btn btn-soft" onClick={agregar}>
                <IconPlus size={16} /> Agregar a cola
              </button>
            </div>
          </div>

          <div className="form-grid" style={{ marginBottom: 16 }}>
            <div className="field">
              <label htmlFor="et-fmt">Formato de impresión</label>
              <select id="et-fmt" value={formato} onChange={(e) => setFormato(e.target.value)}>
                <option value="ADHESIVA_58">Adhesiva térmica 58 mm</option>
                <option value="ADHESIVA_80">Adhesiva térmica 80 mm</option>
                <option value="CENEFA">Cenefa de anaquel (Carta PDF)</option>
              </select>
            </div>

            <div className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, margin: 0 }}>
                <input
                  type="checkbox"
                  checked={incluirPrecio}
                  onChange={(e) => setIncluirPrecio(e.target.checked)}
                  style={{ width: 'auto' }}
                />
                Mostrar precio
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, margin: 0 }}>
                <input
                  type="checkbox"
                  checked={incluirUnidad}
                  onChange={(e) => setIncluirUnidad(e.target.checked)}
                  style={{ width: 'auto' }}
                />
                Mostrar unidad
              </label>
            </div>

            <div className="field">
              <button type="button" className="btn btn-purple" onClick={generarPdf} disabled={busy}>
                <IconPrinter size={16} /> Generar etiquetas PDF
              </button>
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Producto</th>
                  <th>Precio</th>
                  <th>Copias</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {cola.map((it) => (
                  <tr key={it.uid}>
                    <td><code>{it.forzar_290 ? '290... (auto)' : it.codigo}</code></td>
                    <td><strong>{it.descripcion}</strong></td>
                    <td>${Number(it.precio_venta).toFixed(2)} ({it.unidad_venta})</td>
                    <td>{it.copias}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => setCola(cola.filter((x) => x.uid !== it.uid))}
                      >
                        <IconTrash size={14} /> Quitar
                      </button>
                    </td>
                  </tr>
                ))}
                {!cola.length && (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: 18, color: 'var(--grey-500)' }}>
                      La cola está vacía. Agregue productos arriba para generar el archivo PDF.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </>
  );
}
