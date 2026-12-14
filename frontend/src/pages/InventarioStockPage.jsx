import React, { useEffect, useState } from 'react';
import {
  IconPackages,
  IconPackageImport,
  IconAlertTriangle,
  IconShoppingCartDiscount,
  IconFileSpreadsheet,
} from '@tabler/icons-react';
import { api, downloadFile } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import ToastBanner from '../components/ToastBanner.jsx';

export default function InventarioStockPage({
  productos,
  almacenes,
  catalogos,
  searchQuery,
  onChanged,
}) {
  const { can } = useAuth();
  const puedeEscribir = can('ADMINISTRADOR', 'EMPLEADO_CONFIANZA');
  const esEmpleado = !puedeEscribir;

  const [subTab, setSubTab] = useState('existencias');
  const [toast, setToast] = useState(null);

  // Existencias
  const [almacenFiltro, setAlmacenFiltro] = useState('');
  const [stock, setStock] = useState([]);

  // Entrada de mercancía (MI-CU1)
  const [entForm, setEntForm] = useState({
    id_almacen: '',
    id_producto: '',
    cantidad: '',
    costo_unitario: '',
    numero_lote: '',
    fecha_caducidad: '',
    motivo: '',
  });
  const [prodRef, setProdRef] = useState(null);
  const [enviandoEnt, setEnviandoEnt] = useState(false);

  // Productos bajos (MI-CU3)
  const [bajoAlm, setBajoAlm] = useState('');
  const [bajoDep, setBajoDep] = useState('');
  const [bajos, setBajos] = useState([]);

  // Simulador descuento venta PEPS / Kit (MI-CU8)
  const [ventaForm, setVentaForm] = useState({ id_almacen: '1', id_producto: '', cantidad: '1', folio_venta: '' });
  const [enviandoVenta, setEnviandoVenta] = useState(false);

  async function cargarStock() {
    try {
      const rows = await api.inventario.stock({ id_almacen: almacenFiltro });
      setStock(rows);
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    }
  }

  async function cargarBajos() {
    try {
      const rows = await api.inventario.bajoMinimo({ id_almacen: bajoAlm, id_departamento: bajoDep });
      setBajos(rows);
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    }
  }

  useEffect(() => {
    cargarStock();
  }, [almacenFiltro]);

  useEffect(() => {
    cargarBajos();
  }, [bajoAlm, bajoDep]);

  useEffect(() => {
    const defAlm = String(almacenes[0]?.id_almacen || '');
    const defProd = String(productos[0]?.id_producto || '');
    setEntForm((f) => ({ ...f, id_almacen: f.id_almacen || defAlm, id_producto: f.id_producto || defProd }));
    setVentaForm((f) => ({ ...f, id_almacen: f.id_almacen || defAlm, id_producto: f.id_producto || defProd }));
  }, [almacenes, productos]);

  useEffect(() => {
    if (!entForm.id_producto) {
      setProdRef(null);
      return;
    }
    api
      .productoDetalle(entForm.id_producto)
      .then((d) => setProdRef(d))
      .catch(() => setProdRef(null));
  }, [entForm.id_producto]);

  const qNorm = searchQuery.trim().toLowerCase().replace(/%/g, '');
  const stockFiltrado = qNorm
    ? stock.filter(
        (s) =>
          s.sku.toLowerCase().includes(qNorm) ||
          s.producto.toLowerCase().includes(qNorm) ||
          s.departamento.toLowerCase().includes(qNorm)
      )
    : stock;

  const stockEnAlmacenRef = prodRef?.stock_por_almacen?.find(
    (s) => String(s.id_almacen) === String(entForm.id_almacen)
  );

  async function handleRegistrarEntrada(e) {
    e.preventDefault();
    setToast(null);
    setEnviandoEnt(true);
    try {
      const res = await api.inventario.registrarEntrada({
        id_almacen: Number(entForm.id_almacen),
        id_producto: Number(entForm.id_producto),
        cantidad: Number(entForm.cantidad),
        costo_unitario: Number(entForm.costo_unitario || 0),
        numero_lote: entForm.numero_lote || null,
        fecha_caducidad: entForm.fecha_caducidad || null,
        motivo: entForm.motivo,
      });
      setToast({ type: 'ok', message: res.mensaje });
      setEntForm((f) => ({ ...f, cantidad: '', costo_unitario: '', numero_lote: '', fecha_caducidad: '', motivo: '' }));
      await Promise.all([cargarStock(), cargarBajos(), onChanged()]);
      const d = await api.productoDetalle(entForm.id_producto);
      setProdRef(d);
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    } finally {
      setEnviandoEnt(false);
    }
  }

  async function handleSimularVenta(e) {
    e.preventDefault();
    setToast(null);
    setEnviandoVenta(true);
    try {
      const res = await api.inventario.descuentoVenta({
        id_almacen: Number(ventaForm.id_almacen),
        folio_venta: ventaForm.folio_venta || null,
        items: [{ id_producto: Number(ventaForm.id_producto), cantidad: Number(ventaForm.cantidad) }],
      });
      setToast({ type: res.alertas_minimo > 0 ? 'warn' : 'ok', message: res.mensaje });
      setVentaForm((f) => ({ ...f, cantidad: '1', folio_venta: '' }));
      await Promise.all([cargarStock(), cargarBajos(), onChanged()]);
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    } finally {
      setEnviandoVenta(false);
    }
  }

  async function handleExportBajos(formato) {
    setToast(null);
    try {
      const qs = new URLSearchParams({
        ...(bajoAlm ? { id_almacen: bajoAlm } : {}),
        ...(bajoDep ? { id_departamento: bajoDep } : {}),
        formato,
      });
      await downloadFile(`/inventario/bajo-minimo/export?${qs}`, `productos_bajo_minimo.${formato}`);
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    }
  }

  return (
    <>
      <div className="subtabs">
        <button type="button" className={`subtab-btn ${subTab === 'existencias' ? 'active' : ''}`} onClick={() => setSubTab('existencias')}>
          <IconPackages size={16} /> Existencias
        </button>
        {puedeEscribir && (
          <button type="button" className={`subtab-btn ${subTab === 'entrada' ? 'active' : ''}`} onClick={() => setSubTab('entrada')}>
            <IconPackageImport size={16} /> Entrada de mercancía (MI-CU1)
          </button>
        )}
        <button type="button" className={`subtab-btn ${subTab === 'bajo_minimo' ? 'active' : ''}`} onClick={() => setSubTab('bajo_minimo')}>
          <IconAlertTriangle size={16} /> Productos bajos (MI-CU3)
        </button>
        <button type="button" className={`subtab-btn ${subTab === 'venta_peps' ? 'active' : ''}`} onClick={() => setSubTab('venta_peps')}>
          <IconShoppingCartDiscount size={16} /> Descuento PEPS / Kit (MI-CU8)
        </button>
      </div>

      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      {subTab === 'existencias' && (
        <section className="main-card">
          <div className="main-card-header">
            <div>
              <h2>Existencias por almacén</h2>
              <div className="main-card-sub">Fuente única de stock por almacén, con umbrales mínimo y máximo</div>
            </div>
            <div className="field" style={{ minWidth: 220 }}>
              <select value={almacenFiltro} onChange={(e) => setAlmacenFiltro(e.target.value)}>
                <option value="">Todos los almacenes</option>
                {almacenes.map((a) => (
                  <option key={a.id_almacen} value={a.id_almacen}>{a.nombre}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Producto</th>
                  <th>Departamento</th>
                  <th>Almacén</th>
                  <th>Existencia</th>
                  <th>Mín / Máx</th>
                  {!esEmpleado && <th>Costo prom.</th>}
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {stockFiltrado.map((s) => (
                  <tr key={s.id_inventario}>
                    <td><code>{s.sku}</code></td>
                    <td><strong>{s.producto}</strong></td>
                    <td>{s.departamento}</td>
                    <td>{s.almacen}</td>
                    <td><strong>{s.stock_actual}</strong></td>
                    <td>{s.stock_minimo} / {s.stock_maximo}</td>
                    {!esEmpleado && <td>${Number(s.costo_promedio).toFixed(2)}</td>}
                    <td>
                      {s.bajo_minimo ? (
                        <span className="badge warn">Bajo mínimo (msj4)</span>
                      ) : (
                        <span className="badge ok">Óptimo</span>
                      )}
                    </td>
                  </tr>
                ))}
                {!stockFiltrado.length && (
                  <tr>
                    <td colSpan={esEmpleado ? 7 : 8} style={{ color: 'var(--grey-500)' }}>
                      msj9: No se encontraron existencias con ese criterio de búsqueda.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {subTab === 'entrada' && puedeEscribir && (
        <section className="main-card">
          <div className="main-card-header">
            <div>
              <h2>Registrar entrada de mercancía (MI-CU1)</h2>
              <div className="main-card-sub">Incrementa existencias, crea lote PEPS si aplica y audita en Kardex</div>
            </div>
          </div>
          <div className="main-card-body">
            <div className="form-grid">
              <div className="field">
                <label>Almacén destino</label>
                <select value={entForm.id_almacen} onChange={(e) => setEntForm({ ...entForm, id_almacen: e.target.value })}>
                  {almacenes.map((a) => (
                    <option key={a.id_almacen} value={a.id_almacen}>{a.nombre}</option>
                  ))}
                </select>
              </div>
              <div className="field" style={{ gridColumn: 'span 2' }}>
                <label>Producto (SKU / Descripción)</label>
                <select value={entForm.id_producto} onChange={(e) => setEntForm({ ...entForm, id_producto: e.target.value })}>
                  {productos.map((p) => (
                    <option key={p.id_producto} value={p.id_producto}>
                      {p.sku} · {p.descripcion} ({p.modalidad_venta})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {prodRef && (
              <div className="ref-strip">
                <div>
                  <div className="ref-item-lbl">Modalidad</div>
                  <div className="ref-item-val">{prodRef.modalidad_venta} ({prodRef.unidad_venta})</div>
                </div>
                <div>
                  <div className="ref-item-lbl">Control de inventario</div>
                  <div className="ref-item-val">{prodRef.usa_inventario ? 'Habilitado' : 'No aplica (Servicio)'}</div>
                </div>
                <div>
                  <div className="ref-item-lbl">Existencia en almacén</div>
                  <div className="ref-item-val">{stockEnAlmacenRef ? stockEnAlmacenRef.stock_actual : 0}</div>
                </div>
                <div>
                  <div className="ref-item-lbl">Precio público</div>
                  <div className="ref-item-val">${Number(prodRef.precio_venta).toFixed(2)}</div>
                </div>
              </div>
            )}

            {prodRef && !prodRef.usa_inventario ? (
              <ToastBanner toast={{ type: 'err', message: 'msj7: Este producto no tiene habilitado el control de inventario.' }} />
            ) : (
              <form className="form-grid" onSubmit={handleRegistrarEntrada}>
                <div className="field">
                  <label>Cantidad a ingresar *</label>
                  <input
                    type="number"
                    step="0.001"
                    min="0.001"
                    required
                    value={entForm.cantidad}
                    onChange={(e) => setEntForm({ ...entForm, cantidad: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Costo unitario ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder={prodRef?.precio_costo ?? '0.00'}
                    value={entForm.costo_unitario}
                    onChange={(e) => setEntForm({ ...entForm, costo_unitario: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Número de lote {prodRef?.maneja_lotes_caducidad ? '*' : '(opcional)'}</label>
                  <input
                    required={Boolean(prodRef?.maneja_lotes_caducidad)}
                    placeholder="Ej. LOT-2026-01"
                    value={entForm.numero_lote}
                    onChange={(e) => setEntForm({ ...entForm, numero_lote: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Fecha de caducidad {prodRef?.maneja_lotes_caducidad ? '(> hoy)' : '(opcional)'}</label>
                  <input
                    type="date"
                    value={entForm.fecha_caducidad}
                    onChange={(e) => setEntForm({ ...entForm, fecha_caducidad: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Motivo / Referencia</label>
                  <input
                    placeholder="Ej. Recepción de proveedor"
                    value={entForm.motivo}
                    onChange={(e) => setEntForm({ ...entForm, motivo: e.target.value })}
                  />
                </div>
                <button type="submit" className="btn btn-purple" disabled={enviandoEnt}>
                  {enviandoEnt ? 'Guardando...' : 'Agregar inventario'}
                </button>
              </form>
            )}
          </div>
        </section>
      )}

      {subTab === 'bajo_minimo' && (
        <section className="main-card">
          <div className="main-card-header">
            <div>
              <h2>Productos bajo en inventario (MI-CU3)</h2>
              <div className="main-card-sub">Existencia vigente ≤ mínimo (excluyendo lotes caducados)</div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                value={bajoAlm}
                onChange={(e) => setBajoAlm(e.target.value)}
                style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid var(--grey-300)' }}
              >
                <option value="">Todos los almacenes</option>
                {almacenes.map((a) => <option key={a.id_almacen} value={a.id_almacen}>{a.nombre}</option>)}
              </select>
              <select
                value={bajoDep}
                onChange={(e) => setBajoDep(e.target.value)}
                style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid var(--grey-300)' }}
              >
                <option value="">Todos los departamentos</option>
                {(catalogos.departamentos || []).map((d) => <option key={d.id_departamento} value={d.id_departamento}>{d.nombre}</option>)}
              </select>
              {puedeEscribir && (
                <>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => handleExportBajos('xlsx')} disabled={!bajos.length}>
                    <IconFileSpreadsheet size={16} /> Excel
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => handleExportBajos('csv')} disabled={!bajos.length}>
                    CSV
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Código Barras</th>
                  <th>Producto</th>
                  <th>Almacén</th>
                  <th>Departamento</th>
                  <th>Vigente</th>
                  <th>Mín / Máx</th>
                  <th>Sugerencia Pedido</th>
                </tr>
              </thead>
              <tbody>
                {bajos.map((b) => (
                  <tr key={b.id_inventario}>
                    <td><code>{b.sku}</code></td>
                    <td>{b.codigo_barras || '—'}</td>
                    <td><strong>{b.descripcion}</strong></td>
                    <td>{b.almacen}</td>
                    <td>{b.departamento}</td>
                    <td><span className="badge err">{b.stock_actual}</span></td>
                    <td>{b.stock_minimo} / {b.stock_maximo}</td>
                    <td><strong style={{ color: 'var(--purple-dark)' }}>+{b.sugerencia_pedido}</strong></td>
                  </tr>
                ))}
                {!bajos.length && (
                  <tr>
                    <td colSpan={8} style={{ color: 'var(--grey-500)' }}>
                      msj9: No existen productos por debajo de su stock mínimo en este filtro.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {subTab === 'venta_peps' && (
        <section className="main-card">
          <div className="main-card-header">
            <div>
              <h2>Descuento automático de stock por venta (MI-CU8 / MI-CU33)</h2>
              <div className="main-card-sub">
                Aplica método PEPS por caducidad próxima (excluyendo vencidos) y desglosa componentes en productos KIT
              </div>
            </div>
          </div>
          <div className="main-card-body">
            <form className="form-grid" onSubmit={handleSimularVenta}>
              <div className="field">
                <label>Almacén</label>
                <select value={ventaForm.id_almacen} onChange={(e) => setVentaForm({ ...ventaForm, id_almacen: e.target.value })}>
                  {almacenes.map((a) => <option key={a.id_almacen} value={a.id_almacen}>{a.nombre}</option>)}
                </select>
              </div>
              <div className="field" style={{ gridColumn: 'span 2' }}>
                <label>Producto (prueba LEC-001 PEPS o KIT-DES-01)</label>
                <select value={ventaForm.id_producto} onChange={(e) => setVentaForm({ ...ventaForm, id_producto: e.target.value })}>
                  {productos.map((p) => (
                    <option key={p.id_producto} value={p.id_producto}>
                      {p.sku} · {p.descripcion} [{p.modalidad_venta}] (Disp: {p.stock_total ?? 'N/A'})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Cantidad vendida *</label>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  required
                  value={ventaForm.cantidad}
                  onChange={(e) => setVentaForm({ ...ventaForm, cantidad: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Folio venta (opcional)</label>
                <input
                  placeholder="Ej. V-000100"
                  value={ventaForm.folio_venta}
                  onChange={(e) => setVentaForm({ ...ventaForm, folio_venta: e.target.value })}
                />
              </div>
              <button type="submit" className="btn btn-blue" disabled={enviandoVenta}>
                {enviandoVenta ? 'Descontando...' : 'Ejecutar descuento PEPS'}
              </button>
            </form>
          </div>
        </section>
      )}
    </>
  );
}
