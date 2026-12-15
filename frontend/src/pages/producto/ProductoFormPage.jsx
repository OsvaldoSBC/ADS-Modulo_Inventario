import React, { useEffect, useState } from 'react';
import { IconPlus, IconTrash, IconBarcode, IconSearch, IconCheck } from '@tabler/icons-react';
import { api } from '../../api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import ToastBanner from '../../components/ToastBanner.jsx';
import { Modal } from '../../components/Modal.jsx';

function calcPrecioVentaLocal(costo, gan, regla) {
  const c = Number(costo || 0);
  const g = Number(gan || 0);
  const base = Math.round((c * (1 + g / 100) + Number.EPSILON) * 100) / 100;
  const entero = Math.floor(base);
  const frac = Math.round((base - entero + Number.EPSILON) * 100) / 100;
  if (regla === '00') return frac === 0 ? entero : entero + 1;
  if (regla === '50') return frac === 0 ? entero : frac <= 0.5 ? entero + 0.5 : entero + 1;
  if (regla === '90') return frac <= 0.9 ? entero + 0.9 : entero + 1.9;
  return base;
}

const EMPTY_FORM = {
  id_producto: null,
  codigo_barras_principal: '',
  sku: '',
  descripcion: '',
  nombre_corto_ticket: '',
  modalidad_venta: 'UNIDAD',
  id_unidad_venta: '1',
  id_departamento: '1',
  id_proveedor_principal: '',
  id_impuesto: '1',
  precio_costo: '0.00',
  porcentaje_ganancia: '20.00',
  regla_redondeo: 'SIN_REDONDEO',
  precio_venta: '0.00',
  usa_inventario: true,
  maneja_lotes_caducidad: false,
  dias_alerta_caducidad: '30',
  disponible_venta: true,
  requiere_mayoria_edad: false,
  activo: true,
  stock_inicial: '0',
  stock_minimo: '5',
  stock_maximo: '0',
  motivo: '',
};

export default function ProductoFormPage({ catalogos, productos, editingId, onSelectEdit, onChanged }) {
  const { can } = useAuth();
  const esAdmin = can('ADMINISTRADOR');

  const [form, setForm] = useState(EMPTY_FORM);
  const [alternos, setAlternos] = useState([]);
  const [escalas, setEscalas] = useState([]);
  const [componentes, setComponentes] = useState([]);
  const [historial, setHistorial] = useState([]);
  const [similaresMsg, setSimilaresMsg] = useState('');
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);

  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [bajaModalOpen, setBajaModalOpen] = useState(false);
  const [bajaModo, setBajaModo] = useState('ELIMINAR');

  async function cargarHistorialGlobal() {
    try {
      setHistorial(await api.producto.historialTarifas(editingId || ''));
    } catch {
      setHistorial([]);
    }
  }

  useEffect(() => {
    cargarHistorialGlobal();
  }, [editingId]);

  useEffect(() => {
    if (!editingId) {
      setForm(EMPTY_FORM);
      setAlternos([]);
      setEscalas([]);
      setComponentes([]);
      setSimilaresMsg('');
      return;
    }

    api
      .productoDetalle(editingId)
      .then((d) => {
        const stockRow = (d.stock_por_almacen || [])[0];
        setForm({
          id_producto: d.id_producto,
          codigo_barras_principal: d.codigo_barras_principal || d.sku,
          sku: d.sku,
          descripcion: d.descripcion,
          nombre_corto_ticket: d.nombre_corto_ticket || '',
          modalidad_venta: d.modalidad_venta,
          id_unidad_venta: String(d.id_unidad_venta || 1),
          id_departamento: String(d.id_departamento || 1),
          id_proveedor_principal: d.id_proveedor_principal ? String(d.id_proveedor_principal) : '',
          id_impuesto: String(d.id_impuesto || 1),
          precio_costo: String(d.precio_costo ?? 0),
          porcentaje_ganancia: String(d.porcentaje_ganancia ?? 20),
          regla_redondeo: d.regla_redondeo || 'SIN_REDONDEO',
          precio_venta: String(d.precio_venta ?? 0),
          usa_inventario: Boolean(d.usa_inventario),
          maneja_lotes_caducidad: Boolean(d.maneja_lotes_caducidad),
          dias_alerta_caducidad: String(d.dias_alerta_caducidad ?? 30),
          disponible_venta: Boolean(d.disponible_venta),
          requiere_mayoria_edad: Boolean(d.requiere_mayoria_edad),
          activo: Boolean(d.activo),
          stock_inicial: String(stockRow?.stock_actual ?? 0),
          stock_minimo: String(stockRow?.stock_minimo ?? 0),
          stock_maximo: String(stockRow?.stock_maximo ?? 0),
          motivo: '',
        });
        setAlternos(
          (d.codigos_barras || [])
            .filter((c) => !c.es_principal)
            .map((c) => ({ codigo: c.codigo, factor_conversion: String(c.factor_conversion) }))
        );
        setEscalas(
          (d.escalas_mayoreo || []).map((e) => ({
            cantidad_minima: String(e.cantidad_minima),
            cantidad_maxima: e.cantidad_maxima !== null && e.cantidad_maxima !== undefined ? String(e.cantidad_maxima) : '',
            precio_unitario: String(e.precio_unitario),
          }))
        );
        setComponentes(
          (d.componentes_kit || []).map((k) => ({
            id_producto_componente: String(k.id_producto_componente),
            cantidad_componente: String(k.cantidad_componente),
          }))
        );
      })
      .catch((err) => setToast({ type: 'err', message: err.message }));
  }, [editingId]);

  function updatePrecioAuto(nextCosto, nextGan, nextRegla) {
    const pv = calcPrecioVentaLocal(nextCosto, nextGan, nextRegla);
    setForm((f) => ({
      ...f,
      precio_costo: nextCosto,
      porcentaje_ganancia: nextGan,
      regla_redondeo: nextRegla,
      precio_venta: pv.toFixed(2),
    }));
  }

  async function generar290() {
    try {
      const res = await api.producto.generar290();
      setForm((f) => ({
        ...f,
        codigo_barras_principal: res.codigo,
        sku: f.sku || res.codigo,
      }));
      setToast({ type: 'ok', message: `Código interno generado: ${res.codigo}` });
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    }
  }

  async function buscarCatalogoExt() {
    const code = form.codigo_barras_principal.trim();
    if (!code) return;
    try {
      const res = await api.producto.catalogoExterno(code);
      if (res.encontrado) {
        setForm((f) => ({
          ...f,
          descripcion: f.descripcion || res.descripcion,
          precio_venta: res.precio_sugerido ? String(res.precio_sugerido) : f.precio_venta,
        }));
        setToast({ type: 'ok', message: `Datos cargados desde catálogo externo (${res.descripcion}).` });
      } else {
        setToast({ type: 'warn', message: 'Sin coincidencia en catálogo externo; capture los datos manualmente.' });
      }
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    }
  }

  async function verificarSimilares(val) {
    if (val.trim().length < 3) {
      setSimilaresMsg('');
      return;
    }
    try {
      const res = await api.producto.similares(val, form.id_producto || 0);
      setSimilaresMsg(res.mensaje || '');
    } catch {
      setSimilaresMsg('');
    }
  }

  async function guardar(pinOverride = '') {
    setBusy(true);
    setToast(null);
    const payload = {
      ...form,
      id_departamento: Number(form.id_departamento),
      id_unidad_venta: Number(form.id_unidad_venta),
      id_proveedor_principal: form.id_proveedor_principal ? Number(form.id_proveedor_principal) : null,
      id_impuesto: Number(form.id_impuesto),
      precio_costo: Number(form.precio_costo),
      porcentaje_ganancia: Number(form.porcentaje_ganancia),
      precio_venta: Number(form.precio_venta),
      stock_inicial: Number(form.stock_inicial || 0),
      stock_minimo: Number(form.stock_minimo || 0),
      stock_maximo: Number(form.stock_maximo || 0),
      dias_alerta_caducidad: Number(form.dias_alerta_caducidad || 30),
      codigos_alternos: alternos,
      escalas_mayoreo: escalas,
      componentes_kit: componentes,
      pin_admin: pinOverride,
    };

    try {
      const res = form.id_producto
        ? await api.producto.actualizar(form.id_producto, payload)
        : await api.producto.crear(payload);

      setPinModalOpen(false);
      setPinInput('');
      setToast({ type: 'ok', message: res.mensaje });
      await onChanged?.();
      await cargarHistorialGlobal();
      if (!form.id_producto) {
        setForm(EMPTY_FORM);
        setAlternos([]);
        setEscalas([]);
        setComponentes([]);
      }
    } catch (err) {
      if (err.code === 'PIN_REQUERIDO') {
        setPinModalOpen(true);
      }
      setToast({ type: 'err', message: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function ejecutarBaja(modo) {
    if (!form.id_producto) return;
    setBusy(true);
    try {
      const res = await api.producto.eliminar(form.id_producto, modo, form.motivo || 'Baja desde administración');
      setBajaModalOpen(false);
      setToast({ type: 'ok', message: res.mensaje });
      await onChanged?.();
      onSelectEdit(null);
    } catch (err) {
      if (err.code === 'TIENE_HISTORIAL') {
        setBajaModo('INACTIVAR');
        setToast({ type: 'warn', message: err.message });
      } else {
        setBajaModalOpen(false);
        setToast({ type: 'err', message: err.message });
      }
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
            <h2>{form.id_producto ? `Editar producto: ${form.descripcion}` : 'Registrar nuevo producto'}</h2>
            <div className="main-card-sub">Alta, modificación auditada y baja con integridad referencial</div>
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <select
              aria-label="Seleccionar producto a editar"
              value={editingId || ''}
              onChange={(e) => onSelectEdit(e.target.value ? Number(e.target.value) : null)}
              style={{
                padding: '7px 10px',
                borderRadius: 8,
                border: '1px solid var(--grey-300)',
                background: 'var(--grey-50)',
                color: 'var(--grey-900)',
              }}
            >
              <option value="">+ Nuevo producto</option>
              {productos.map((p) => (
                <option key={p.id_producto} value={p.id_producto}>
                  Editar: {p.descripcion} ({p.sku})
                </option>
              ))}
            </select>
            <span className="badge purple">MP-CU10</span>
          </div>
        </div>

        <div className="main-card-body">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              guardar();
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
          >
            <div className="form-grid">
              <div className="field">
                <label htmlFor="pf-cod">Código principal (EAN / 290) *</label>
                <input
                  id="pf-cod"
                  required
                  value={form.codigo_barras_principal}
                  onChange={(e) => setForm({ ...form, codigo_barras_principal: e.target.value })}
                  placeholder="750... o 290..."
                />
              </div>

              <div className="field">
                <label htmlFor="pf-sku">SKU interno</label>
                <input
                  id="pf-sku"
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  placeholder="Automático si se omite"
                />
              </div>

              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-soft btn-sm" onClick={generar290}>
                  <IconBarcode size={15} /> Generar 290
                </button>
                <button type="button" className="btn btn-outline btn-sm" onClick={buscarCatalogoExt}>
                  <IconSearch size={15} /> Catálogo externo
                </button>
              </div>
            </div>

            <div className="form-grid">
              <div className="field" style={{ gridColumn: 'span 2' }}>
                <label htmlFor="pf-desc">Descripción *</label>
                <input
                  id="pf-desc"
                  required
                  value={form.descripcion}
                  onChange={(e) => {
                    setForm({ ...form, descripcion: e.target.value });
                    verificarSimilares(e.target.value);
                  }}
                  placeholder="Nombre completo del producto"
                />
              </div>

              <div className="field">
                <label htmlFor="pf-ticket">Nombre corto ticket</label>
                <input
                  id="pf-ticket"
                  maxLength={40}
                  value={form.nombre_corto_ticket}
                  onChange={(e) => setForm({ ...form, nombre_corto_ticket: e.target.value })}
                  placeholder="Máx. 40 caracteres"
                />
              </div>

              <div className="field">
                <label htmlFor="pf-modo">Modalidad</label>
                <select
                  id="pf-modo"
                  value={form.modalidad_venta}
                  onChange={(e) => {
                    const m = e.target.value;
                    setForm((f) => ({
                      ...f,
                      modalidad_venta: m,
                      usa_inventario: m === 'SERVICIO' ? false : f.usa_inventario,
                    }));
                  }}
                >
                  <option value="UNIDAD">Unidad / Pieza</option>
                  <option value="GRANEL">A Granel (decimales)</option>
                  <option value="KIT">Paquete / Kit</option>
                  <option value="SERVICIO">Servicio (sin inventario)</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="pf-unid">Unidad de medida</label>
                <select
                  id="pf-unid"
                  value={form.id_unidad_venta}
                  onChange={(e) => setForm({ ...form, id_unidad_venta: e.target.value })}
                >
                  {(catalogos.unidades || []).map((u) => (
                    <option key={u.id_unidad} value={u.id_unidad}>
                      {u.codigo} · {u.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="pf-depto">Departamento *</label>
                <select
                  id="pf-depto"
                  value={form.id_departamento}
                  onChange={(e) => setForm({ ...form, id_departamento: e.target.value })}
                >
                  {(catalogos.departamentos || []).map((d) => (
                    <option key={d.id_departamento} value={d.id_departamento}>
                      {d.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="pf-prov">Proveedor principal</label>
                <select
                  id="pf-prov"
                  value={form.id_proveedor_principal}
                  onChange={(e) => setForm({ ...form, id_proveedor_principal: e.target.value })}
                >
                  <option value="">— Ninguno —</option>
                  {(catalogos.proveedores || []).map((pr) => (
                    <option key={pr.id_proveedor} value={pr.id_proveedor}>
                      {pr.nombre_comercial}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="pf-imp">Esquema fiscal</label>
                <select
                  id="pf-imp"
                  value={form.id_impuesto}
                  onChange={(e) => setForm({ ...form, id_impuesto: e.target.value })}
                >
                  {(catalogos.impuestos || []).map((im) => (
                    <option key={im.id_impuesto} value={im.id_impuesto}>
                      {im.nombre}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {similaresMsg && <div className="toast-banner warn">{similaresMsg}</div>}

            <div className="form-grid">
              <div className="field">
                <label htmlFor="pf-costo">Precio costo ($) *</label>
                <input
                  id="pf-costo"
                  type="number"
                  step="0.01"
                  required
                  value={form.precio_costo}
                  onChange={(e) => updatePrecioAuto(e.target.value, form.porcentaje_ganancia, form.regla_redondeo)}
                />
              </div>

              <div className="field">
                <label htmlFor="pf-gan">% Ganancia</label>
                <input
                  id="pf-gan"
                  type="number"
                  step="0.01"
                  value={form.porcentaje_ganancia}
                  onChange={(e) => updatePrecioAuto(form.precio_costo, e.target.value, form.regla_redondeo)}
                />
              </div>

              <div className="field">
                <label htmlFor="pf-red">Redondeo (F3)</label>
                <select
                  id="pf-red"
                  value={form.regla_redondeo}
                  onChange={(e) => updatePrecioAuto(form.precio_costo, form.porcentaje_ganancia, e.target.value)}
                >
                  <option value="SIN_REDONDEO">Sin redondeo</option>
                  <option value="00">Terminación .00</option>
                  <option value="50">Terminación .50</option>
                  <option value="90">Terminación .90</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="pf-venta">Precio venta ($) *</label>
                <input
                  id="pf-venta"
                  type="number"
                  step="0.01"
                  required
                  value={form.precio_venta}
                  onChange={(e) => setForm({ ...form, precio_venta: e.target.value })}
                  style={{ fontWeight: 700 }}
                />
              </div>
            </div>

            {/* Escalas de mayoreo (hasta 3) */}
            <div style={{ border: '1px solid var(--grey-200)', borderRadius: 10, padding: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <strong style={{ fontSize: 13 }}>Escalas de mayoreo (máximo 3 niveles)</strong>
                {escalas.length < 3 && (
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    onClick={() => setEscalas([...escalas, { cantidad_minima: '6', cantidad_maxima: '', precio_unitario: form.precio_venta }])}
                  >
                    <IconPlus size={14} /> Agregar escala
                  </button>
                )}
              </div>
              {escalas.map((esc, idx) => (
                <div key={idx} className="form-grid" style={{ marginBottom: 8 }}>
                  <div className="field">
                    <label>Cantidad mínima (Nivel {idx + 1})</label>
                    <input
                      type="number"
                      step="0.001"
                      value={esc.cantidad_minima}
                      onChange={(e) => {
                        const next = [...escalas];
                        next[idx].cantidad_minima = e.target.value;
                        setEscalas(next);
                      }}
                    />
                  </div>
                  <div className="field">
                    <label>Cantidad máxima (opcional)</label>
                    <input
                      type="number"
                      step="0.001"
                      value={esc.cantidad_maxima}
                      onChange={(e) => {
                        const next = [...escalas];
                        next[idx].cantidad_maxima = e.target.value;
                        setEscalas(next);
                      }}
                    />
                  </div>
                  <div className="field">
                    <label>Precio unitario ($)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={esc.precio_unitario}
                      onChange={(e) => {
                        const next = [...escalas];
                        next[idx].precio_unitario = e.target.value;
                        setEscalas(next);
                      }}
                    />
                  </div>
                  <div className="field">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setEscalas(escalas.filter((_, i) => i !== idx))}
                    >
                      <IconTrash size={14} /> Quitar
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Codigos alternos con factor de conversion */}
            <div style={{ border: '1px solid var(--grey-200)', borderRadius: 10, padding: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <strong style={{ fontSize: 13 }}>Códigos alternos y factor de conversión</strong>
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  onClick={() => setAlternos([...alternos, { codigo: '', factor_conversion: '12' }])}
                >
                  <IconPlus size={14} /> Agregar código alterno
                </button>
              </div>
              {alternos.map((alt, idx) => (
                <div key={idx} className="form-grid" style={{ marginBottom: 8 }}>
                  <div className="field">
                    <label>Código alterno</label>
                    <input
                      value={alt.codigo}
                      onChange={(e) => {
                        const next = [...alternos];
                        next[idx].codigo = e.target.value;
                        setAlternos(next);
                      }}
                      placeholder="Ej. CAJA-12"
                    />
                  </div>
                  <div className="field">
                    <label>Factor de conversión</label>
                    <input
                      type="number"
                      step="0.001"
                      value={alt.factor_conversion}
                      onChange={(e) => {
                        const next = [...alternos];
                        next[idx].factor_conversion = e.target.value;
                        setAlternos(next);
                      }}
                    />
                  </div>
                  <div className="field">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setAlternos(alternos.filter((_, i) => i !== idx))}
                    >
                      <IconTrash size={14} /> Quitar
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Subformulario de componentes para Kit */}
            {form.modalidad_venta === 'KIT' && (
              <div style={{ border: '1px solid var(--blue-200)', borderRadius: 10, padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <strong style={{ fontSize: 13 }}>Componentes del Kit (F2)</strong>
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    onClick={() => {
                      const def = productos.find((p) => p.modalidad_venta !== 'KIT');
                      setComponentes([
                        ...componentes,
                        { id_producto_componente: String(def?.id_producto || ''), cantidad_componente: '1' },
                      ]);
                    }}
                  >
                    <IconPlus size={14} /> Agregar componente
                  </button>
                </div>
                {componentes.map((comp, idx) => (
                  <div key={idx} className="form-grid" style={{ marginBottom: 8 }}>
                    <div className="field" style={{ gridColumn: 'span 2' }}>
                      <label>Producto componente</label>
                      <select
                        value={comp.id_producto_componente}
                        onChange={(e) => {
                          const next = [...componentes];
                          next[idx].id_producto_componente = e.target.value;
                          setComponentes(next);
                        }}
                      >
                        {productos
                          .filter((p) => p.modalidad_venta !== 'KIT' && p.id_producto !== form.id_producto)
                          .map((p) => (
                            <option key={p.id_producto} value={p.id_producto}>
                              {p.sku} · {p.descripcion}
                            </option>
                          ))}
                      </select>
                    </div>
                    <div className="field">
                      <label>Cantidad</label>
                      <input
                        type="number"
                        step="0.001"
                        value={comp.cantidad_componente}
                        onChange={(e) => {
                          const next = [...componentes];
                          next[idx].cantidad_componente = e.target.value;
                          setComponentes(next);
                        }}
                      />
                    </div>
                    <div className="field">
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => setComponentes(componentes.filter((_, i) => i !== idx))}
                      >
                        <IconTrash size={14} /> Quitar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Banderas de control y parametros de inventario */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, fontSize: 13 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                  type="checkbox"
                  checked={form.usa_inventario}
                  onChange={(e) => setForm({ ...form, usa_inventario: e.target.checked })}
                />
                Utiliza inventario
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                  type="checkbox"
                  checked={form.maneja_lotes_caducidad}
                  onChange={(e) => setForm({ ...form, maneja_lotes_caducidad: e.target.checked })}
                />
                Controla lote y caducidad
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                  type="checkbox"
                  checked={form.disponible_venta}
                  onChange={(e) => setForm({ ...form, disponible_venta: e.target.checked })}
                />
                Disponible en caja
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                  type="checkbox"
                  checked={form.requiere_mayoria_edad}
                  onChange={(e) => setForm({ ...form, requiere_mayoria_edad: e.target.checked })}
                />
                Requiere +18
              </label>
            </div>

            {form.usa_inventario && (
              <div className="form-grid">
                {!form.id_producto && (
                  <div className="field">
                    <label htmlFor="pf-sini">Existencia inicial</label>
                    <input
                      id="pf-sini"
                      type="number"
                      step="0.001"
                      value={form.stock_inicial}
                      onChange={(e) => setForm({ ...form, stock_inicial: e.target.value })}
                    />
                  </div>
                )}
                <div className="field">
                  <label htmlFor="pf-smin">Stock mínimo</label>
                  <input
                    id="pf-smin"
                    type="number"
                    step="0.001"
                    value={form.stock_minimo}
                    onChange={(e) => setForm({ ...form, stock_minimo: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="pf-smax">Stock máximo</label>
                  <input
                    id="pf-smax"
                    type="number"
                    step="0.001"
                    value={form.stock_maximo}
                    onChange={(e) => setForm({ ...form, stock_maximo: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="pf-dias">Días alerta caducidad</label>
                  <input
                    id="pf-dias"
                    type="number"
                    value={form.dias_alerta_caducidad}
                    onChange={(e) => setForm({ ...form, dias_alerta_caducidad: e.target.value })}
                  />
                </div>
              </div>
            )}

            {form.id_producto && (
              <div className="field">
                <label htmlFor="pf-motivo">Motivo obligatorio de modificación (MP-RN11) *</label>
                <input
                  id="pf-motivo"
                  required
                  value={form.motivo}
                  onChange={(e) => setForm({ ...form, motivo: e.target.value })}
                  placeholder="Ej. Actualización de costo por lista de proveedor"
                />
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="submit" className="btn btn-purple" disabled={busy}>
                  <IconCheck size={16} /> {form.id_producto ? 'Guardar cambios' : 'Guardar producto'}
                </button>
                {form.id_producto && (
                  <button type="button" className="btn btn-outline" onClick={() => onSelectEdit(null)}>
                    Cancelar edición
                  </button>
                )}
              </div>

              {form.id_producto && esAdmin && (
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ color: 'var(--error-dark)', borderColor: 'var(--error-main)' }}
                  onClick={() => {
                    setBajaModo('ELIMINAR');
                    setBajaModalOpen(true);
                  }}
                >
                  <IconTrash size={15} /> Inactivar / Eliminar
                </button>
              )}
            </div>
          </form>
        </div>
      </section>

      <section className="main-card">
        <div className="main-card-header">
          <div>
            <h2>Historial inmutable de precios y costos</h2>
            <div className="main-card-sub">Auditoría protegida por triggers contra modificación o borrado (MP-RN14)</div>
          </div>
        </div>
        <div className="table-wrap">
          <table className="table-compact">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Producto</th>
                <th>Origen</th>
                <th>Costo Ant → Nvo</th>
                <th>Venta Ant → Nvo</th>
                <th>Motivo</th>
                <th>Responsable</th>
              </tr>
            </thead>
            <tbody>
              {historial.map((h) => (
                <tr key={h.id_historial_precio}>
                  <td>{new Date(h.fecha_cambio).toLocaleString('es-MX')}</td>
                  <td><strong>{h.producto}</strong></td>
                  <td><span className="badge purple">{h.origen_cambio}</span></td>
                  <td>${Number(h.costo_anterior).toFixed(2)} → ${Number(h.costo_nuevo).toFixed(2)}</td>
                  <td>${Number(h.precio_anterior).toFixed(2)} → <strong>${Number(h.precio_nuevo).toFixed(2)}</strong></td>
                  <td>{h.motivo}</td>
                  <td>{h.responsable || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        open={pinModalOpen}
        title="Autorización requerida (msj15)"
        onClose={() => setPinModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setPinModalOpen(false)}>
              Cancelar
            </button>
            <button type="button" className="btn btn-purple btn-sm" onClick={() => guardar(pinInput)}>
              Autorizar con PIN
            </button>
          </>
        }
      >
        <div className="field">
          <label htmlFor="pf-pin">El precio es menor al costo. Ingrese PIN de Administrador:</label>
          <input
            id="pf-pin"
            type="password"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="PIN (ej. 1234)"
          />
        </div>
      </Modal>

      <Modal
        open={bajaModalOpen}
        title="Confirmar baja de producto"
        onClose={() => setBajaModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setBajaModalOpen(false)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => ejecutarBaja('INACTIVAR')}
              disabled={busy}
            >
              Inactivar artículo
            </button>
            {bajaModo === 'ELIMINAR' && (
              <button
                type="button"
                className="btn btn-purple btn-sm"
                onClick={() => ejecutarBaja('ELIMINAR')}
                disabled={busy}
              >
                Eliminar físicamente
              </button>
            )}
          </>
        }
      >
        <p style={{ margin: 0, lineHeight: 1.5 }}>
          Si el producto <strong>{form.descripcion}</strong> cuenta con historial de ventas o Kardex (MP-RN15), el sistema
          bloqueará la eliminación física (<code>msj17</code>) y permitirá únicamente marcarlo como inactivo.
        </p>
      </Modal>
    </>
  );
}
