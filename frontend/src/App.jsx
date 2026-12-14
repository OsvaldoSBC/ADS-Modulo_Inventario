import React, { useEffect, useState } from 'react';
import { api } from './api.js';

const TITULOS = {
  resumen: ['Panel Principal', 'Resumen operativo de inventario y catálogo (v2.3)'],
  stock: ['Existencias y Movimientos', 'Control de stock por almacén con Kardex inmutable'],
  productos: ['Catálogo de Productos', 'Alta y consulta de productos, códigos de barras e historial'],
  lotes: ['Lotes y Caducidades', 'Seguimiento PEPS y control de vencimientos'],
  kardex: ['Kardex Histórico', 'Bitácora inmutable protegida por triggers en MySQL'],
  alertas: ['Alertas Preventivas', 'Stock mínimo y lotes próximos a caducar'],
  integracion: ['Capa de Integración (int_*)', 'Datos externos desacoplados de otros equipos'],
};

export default function App() {
  const [tab, setTab] = useState('resumen');
  const [health, setHealth] = useState(null);
  const [resumen, setResumen] = useState({ total_productos: 0, valor_inventario: 0, bajo_minimo: 0, alertas_pendientes: 0, lotes_por_vencer: 0 });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [stock, setStock] = useState([]);
  const [productos, setProductos] = useState([]);
  const [catalogos, setCatalogos] = useState({ departamentos: [], unidades: [], impuestos: [], proveedores: [] });
  const [almacenes, setAlmacenes] = useState([]);
  const [lotes, setLotes] = useState([]);
  const [alertas, setAlertas] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [movimientos, setMovimientos] = useState([]);
  const [integracion, setIntegracion] = useState({ sucursales: [], clientes: [], ventas: [], formasPago: [], turnos: [] });
  const [busqueda, setBusqueda] = useState('');

  const [movForm, setMovForm] = useState({
    id_producto: '',
    id_almacen: '',
    id_usuario: '',
    tipo_movimiento: 'ENTRADA_STOCK',
    cantidad: '',
    costo_unitario: '',
    motivo: '',
  });

  const [prodForm, setProdForm] = useState({
    sku: '',
    codigo_barras: '',
    descripcion: '',
    id_departamento: '2',
    id_unidad_venta: '1',
    id_impuesto: '1',
    id_proveedor_principal: '',
    precio_costo: '',
    precio_venta: '',
  });

  async function cargarTodo(q = busqueda) {
    try {
      setError('');
      const [h, res, st, pr, cat, alm, lot, alr, usr, mov, suc, cli, vta, fp, trn] = await Promise.all([
        api.health(),
        api.resumen(),
        api.stock(),
        api.productos(q),
        api.catalogos(),
        api.almacenes(),
        api.lotes(),
        api.alertas(),
        api.integracion.usuarios(),
        api.movimientos(),
        api.integracion.sucursales(),
        api.integracion.clientes(),
        api.integracion.ventas(),
        api.integracion.formasPago(),
        api.integracion.turnos(),
      ]);
      setHealth(h);
      setResumen(res);
      setStock(st);
      setProductos(pr);
      setCatalogos(cat);
      setAlmacenes(alm);
      setLotes(lot);
      setAlertas(alr);
      setUsuarios(usr);
      setMovimientos(mov);
      setIntegracion({ sucursales: suc, clientes: cli, ventas: vta, formasPago: fp, turnos: trn });

      setMovForm((f) => ({
        ...f,
        id_producto: f.id_producto || String(pr[0]?.id_producto || ''),
        id_almacen: f.id_almacen || String(alm[0]?.id_almacen || ''),
        id_usuario: f.id_usuario || String(usr[0]?.id_usuario || ''),
      }));
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    cargarTodo();
  }, []);

  async function onRegistrarMovimiento(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const res = await api.registrarMovimiento({
        id_producto: Number(movForm.id_producto),
        id_almacen: Number(movForm.id_almacen),
        id_usuario: Number(movForm.id_usuario),
        tipo_movimiento: movForm.tipo_movimiento,
        cantidad: Number(movForm.cantidad),
        costo_unitario: Number(movForm.costo_unitario || 0),
        motivo: movForm.motivo || 'Movimiento manual desde panel web',
      });
      setNotice(`Movimiento #${res.id_movimiento} aplicado (${res.stock_anterior} → ${res.stock_nuevo}).`);
      setMovForm((f) => ({ ...f, cantidad: '', costo_unitario: '', motivo: '' }));
      await cargarTodo();
    } catch (err) {
      setError(err.message);
    }
  }

  async function onCrearProducto(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const res = await api.crearProducto({
        sku: prodForm.sku,
        codigo_barras: prodForm.codigo_barras || null,
        descripcion: prodForm.descripcion,
        id_departamento: Number(prodForm.id_departamento),
        id_unidad_venta: Number(prodForm.id_unidad_venta),
        id_impuesto: Number(prodForm.id_impuesto),
        id_proveedor_principal: prodForm.id_proveedor_principal ? Number(prodForm.id_proveedor_principal) : null,
        precio_costo: Number(prodForm.precio_costo || 0),
        precio_venta: Number(prodForm.precio_venta || 0),
      });
      setNotice(`Producto #${res.id_producto} creado con registro en historial de precios.`);
      setProdForm((f) => ({ ...f, sku: '', codigo_barras: '', descripcion: '', precio_costo: '', precio_venta: '' }));
      await cargarTodo();
    } catch (err) {
      setError(err.message);
    }
  }

  async function onAtenderAlerta(id) {
    setError('');
    try {
      await api.atenderAlerta(id);
      await cargarTodo();
    } catch (err) {
      setError(err.message);
    }
  }

  const [titulo, subtitulo] = TITULOS[tab] || TITULOS.resumen;

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">A</div>
          <div>
            <div className="brand-title">Abarrotec</div>
            <div className="brand-sub">Inventario · Producto v2.3</div>
          </div>
        </div>

        <div className="nav-section">Principal</div>
        <button className={`nav-item ${tab === 'resumen' ? 'active' : ''}`} onClick={() => setTab('resumen')}>
          <span>Resumen</span>
        </button>

        <div className="nav-section">Operación</div>
        <button className={`nav-item ${tab === 'stock' ? 'active' : ''}`} onClick={() => setTab('stock')}>
          <span>Stock y movimientos</span>
        </button>
        <button className={`nav-item ${tab === 'productos' ? 'active' : ''}`} onClick={() => setTab('productos')}>
          <span>Productos</span>
        </button>
        <button className={`nav-item ${tab === 'lotes' ? 'active' : ''}`} onClick={() => setTab('lotes')}>
          <span>Lotes / Caducidad</span>
        </button>
        <button className={`nav-item ${tab === 'kardex' ? 'active' : ''}`} onClick={() => setTab('kardex')}>
          <span>Kardex</span>
        </button>
        <button className={`nav-item ${tab === 'alertas' ? 'active' : ''}`} onClick={() => setTab('alertas')}>
          <span>Alertas</span>
          {resumen.alertas_pendientes > 0 && <span className="nav-pill">{resumen.alertas_pendientes}</span>}
        </button>

        <div className="nav-section">Sistema</div>
        <button className={`nav-item ${tab === 'integracion' ? 'active' : ''}`} onClick={() => setTab('integracion')}>
          <span>Integración (int_*)</span>
        </button>
      </aside>

      <div className="main">
        <header className="topbar">
          <div>
            <h1>{titulo}</h1>
            <div className="subtitle">{subtitulo}</div>
          </div>
          {health && (
            <span className="badge ok">
              MySQL {health.mysql_version} · {health.db}
            </span>
          )}
        </header>

        <div className="content">
          {error && <div className="alert err">{error}</div>}
          {notice && <div className="alert ok">{notice}</div>}

          {tab === 'resumen' && (
            <>
              <div className="kpi-grid">
                <div className="kpi-card purple">
                  <div className="kpi-label">Valor del inventario</div>
                  <div className="kpi-value">${resumen.valor_inventario.toLocaleString('es-MX', { minimumFractionDigits: 2 })}</div>
                  <div className="kpi-foot">Costo promedio × existencia</div>
                </div>
                <div className="kpi-card blue">
                  <div className="kpi-label">Productos activos</div>
                  <div className="kpi-value">{resumen.total_productos}</div>
                  <div className="kpi-foot">Catálogo maestro v2.3</div>
                </div>
                <div className="kpi-card white">
                  <div className="kpi-label">Bajo stock mínimo</div>
                  <div className="kpi-value" style={{ color: resumen.bajo_minimo ? '#b45309' : '#00793b' }}>{resumen.bajo_minimo}</div>
                  <div className="kpi-foot">Registros en alerta</div>
                </div>
                <div className="kpi-card white">
                  <div className="kpi-label">Alertas pendientes</div>
                  <div className="kpi-value" style={{ color: resumen.alertas_pendientes ? '#be123c' : '#00793b' }}>{resumen.alertas_pendientes}</div>
                  <div className="kpi-foot">{resumen.lotes_por_vencer} lote(s) por vencer</div>
                </div>
              </div>

              <section className="card">
                <div className="toolbar">
                  <h2 style={{ margin: 0 }}>Alertas recientes</h2>
                  <button className="secondary" onClick={() => setTab('alertas')}>Ver todas</button>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr><th>Tipo</th><th>Producto</th><th>Almacén</th><th>Mensaje</th><th>Estado</th></tr>
                    </thead>
                    <tbody>
                      {alertas.slice(0, 5).map((a) => (
                        <tr key={a.id_alerta}>
                          <td><span className={`badge ${a.tipo_alerta === 'STOCK_MINIMO' ? 'warn' : 'err'}`}>{a.tipo_alerta}</span></td>
                          <td>{a.sku} · {a.producto}</td>
                          <td>{a.almacen}</td>
                          <td>{a.mensaje}</td>
                          <td>{a.atendida ? <span className="badge ok">Atendida</span> : <span className="badge warn">Pendiente</span>}</td>
                        </tr>
                      ))}
                      {!alertas.length && <tr><td colSpan={5}>Sin alertas registradas.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          {tab === 'stock' && (
            <>
              <section className="card">
                <h2>Registrar movimiento</h2>
                <form className="grid-form" onSubmit={onRegistrarMovimiento}>
                  <label>
                    Producto
                    <select value={movForm.id_producto} onChange={(e) => setMovForm({ ...movForm, id_producto: e.target.value })}>
                      {productos.map((p) => (
                        <option key={p.id_producto} value={p.id_producto}>{p.sku} · {p.descripcion}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Almacén
                    <select value={movForm.id_almacen} onChange={(e) => setMovForm({ ...movForm, id_almacen: e.target.value })}>
                      {almacenes.map((a) => (
                        <option key={a.id_almacen} value={a.id_almacen}>{a.nombre}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Usuario (int_usuario)
                    <select value={movForm.id_usuario} onChange={(e) => setMovForm({ ...movForm, id_usuario: e.target.value })}>
                      {usuarios.map((u) => (
                        <option key={u.id_usuario} value={u.id_usuario}>{u.nombre_completo}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Tipo
                    <select value={movForm.tipo_movimiento} onChange={(e) => setMovForm({ ...movForm, tipo_movimiento: e.target.value })}>
                      <option value="ENTRADA_STOCK">Entrada de stock</option>
                      <option value="AJUSTE_ENTRADA">Ajuste entrada</option>
                      <option value="SALIDA_VENTA">Salida por venta</option>
                      <option value="AJUSTE_SALIDA">Ajuste salida</option>
                      <option value="MERMA">Merma</option>
                      <option value="DANADO_PROVEEDOR">Dañado proveedor</option>
                    </select>
                  </label>
                  <label>
                    Cantidad
                    <input type="number" step="0.001" min="0.001" required value={movForm.cantidad} onChange={(e) => setMovForm({ ...movForm, cantidad: e.target.value })} />
                  </label>
                  <label>
                    Costo unit.
                    <input type="number" step="0.01" min="0" value={movForm.costo_unitario} onChange={(e) => setMovForm({ ...movForm, costo_unitario: e.target.value })} />
                  </label>
                  <label>
                    Motivo
                    <input type="text" placeholder="Ej. Reposición bodega" value={movForm.motivo} onChange={(e) => setMovForm({ ...movForm, motivo: e.target.value })} />
                  </label>
                  <button type="submit" className="primary">Aplicar</button>
                </form>
              </section>

              <section className="card">
                <h2>Existencias por almacén</h2>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr><th>SKU</th><th>Producto</th><th>Almacén</th><th>Existencia</th><th>Mín / Máx</th><th>Costo prom.</th><th>Estado</th></tr>
                    </thead>
                    <tbody>
                      {stock.map((s) => (
                        <tr key={s.id_inventario}>
                          <td>{s.sku}</td>
                          <td>{s.producto}</td>
                          <td>{s.almacen}</td>
                          <td><strong>{s.stock_actual}</strong></td>
                          <td>{s.stock_minimo} / {s.stock_maximo}</td>
                          <td>${Number(s.costo_promedio).toFixed(2)}</td>
                          <td>{s.bajo_minimo ? <span className="badge warn">Bajo mínimo</span> : <span className="badge ok">Óptimo</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          {tab === 'productos' && (
            <>
              <section className="card">
                <h2>Nuevo producto</h2>
                <form className="grid-form" onSubmit={onCrearProducto}>
                  <label>SKU<input required value={prodForm.sku} onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })} /></label>
                  <label>Código de barras<input value={prodForm.codigo_barras} onChange={(e) => setProdForm({ ...prodForm, codigo_barras: e.target.value })} /></label>
                  <label>Descripción<input required value={prodForm.descripcion} onChange={(e) => setProdForm({ ...prodForm, descripcion: e.target.value })} /></label>
                  <label>
                    Departamento
                    <select value={prodForm.id_departamento} onChange={(e) => setProdForm({ ...prodForm, id_departamento: e.target.value })}>
                      {catalogos.departamentos.map((d) => <option key={d.id_departamento} value={d.id_departamento}>{d.nombre}</option>)}
                    </select>
                  </label>
                  <label>
                    Unidad venta
                    <select value={prodForm.id_unidad_venta} onChange={(e) => setProdForm({ ...prodForm, id_unidad_venta: e.target.value })}>
                      {catalogos.unidades.map((u) => <option key={u.id_unidad} value={u.id_unidad}>{u.nombre}</option>)}
                    </select>
                  </label>
                  <label>
                    Impuesto
                    <select value={prodForm.id_impuesto} onChange={(e) => setProdForm({ ...prodForm, id_impuesto: e.target.value })}>
                      {catalogos.impuestos.map((i) => <option key={i.id_impuesto} value={i.id_impuesto}>{i.nombre}</option>)}
                    </select>
                  </label>
                  <label>
                    Proveedor
                    <select value={prodForm.id_proveedor_principal} onChange={(e) => setProdForm({ ...prodForm, id_proveedor_principal: e.target.value })}>
                      <option value="">Opcional</option>
                      {catalogos.proveedores.map((pr) => <option key={pr.id_proveedor} value={pr.id_proveedor}>{pr.nombre_comercial}</option>)}
                    </select>
                  </label>
                  <label>Costo<input type="number" step="0.01" min="0" value={prodForm.precio_costo} onChange={(e) => setProdForm({ ...prodForm, precio_costo: e.target.value })} /></label>
                  <label>Precio venta<input type="number" step="0.01" min="0" value={prodForm.precio_venta} onChange={(e) => setProdForm({ ...prodForm, precio_venta: e.target.value })} /></label>
                  <button type="submit" className="primary">Crear producto</button>
                </form>
              </section>

              <section className="card">
                <div className="toolbar">
                  <h2 style={{ margin: 0 }}>Catálogo maestro</h2>
                  <form onSubmit={(e) => { e.preventDefault(); cargarTodo(busqueda); }} style={{ display: 'flex', gap: 8 }}>
                    <input placeholder="SKU, nombre o código..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
                    <button type="submit" className="primary">Buscar</button>
                  </form>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr><th>SKU</th><th>Código barras</th><th>Descripción</th><th>Departamento</th><th>Costo</th><th>Venta</th><th>Impuesto</th><th>Stock total</th></tr>
                    </thead>
                    <tbody>
                      {productos.map((p) => (
                        <tr key={p.id_producto}>
                          <td>{p.sku}</td>
                          <td>{p.codigo_barras_principal || '—'}</td>
                          <td>{p.descripcion}</td>
                          <td>{p.departamento}</td>
                          <td>${Number(p.precio_costo).toFixed(2)}</td>
                          <td>${Number(p.precio_venta).toFixed(2)}</td>
                          <td><span className="badge info">{p.impuesto_codigo}</span></td>
                          <td><strong>{p.stock_total}</strong> {p.unidad_venta}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          {tab === 'lotes' && (
            <section className="card">
              <h2>Lotes y fechas de caducidad (PEPS)</h2>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Lote</th><th>Producto</th><th>Almacén</th><th>Caducidad</th><th>Inicial / Restante</th><th>Estatus</th></tr>
                  </thead>
                  <tbody>
                    {lotes.map((l) => (
                      <tr key={l.id_lote}>
                        <td><strong>{l.numero_lote}</strong></td>
                        <td>{l.sku} · {l.producto}</td>
                        <td>{l.almacen}</td>
                        <td>{l.fecha_caducidad ? new Date(l.fecha_caducidad).toLocaleDateString('es-MX') : 'Sin caducidad'}</td>
                        <td>{l.cantidad_inicial} / <strong>{l.cantidad_restante}</strong></td>
                        <td>
                          <span className={`badge ${l.estatus === 'VIGENTE' ? 'ok' : l.estatus === 'POR_VENCER' ? 'warn' : 'err'}`}>
                            {l.estatus}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {tab === 'kardex' && (
            <section className="card">
              <h2>Kardex inmutable</h2>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Fecha</th><th>Producto</th><th>Almacén</th><th>Tipo</th><th>Cant.</th><th>Antes → Nuevo</th><th>Usuario</th><th>Motivo</th></tr>
                  </thead>
                  <tbody>
                    {movimientos.map((m) => (
                      <tr key={m.id_movimiento}>
                        <td>{new Date(m.fecha_movimiento).toLocaleString('es-MX')}</td>
                        <td>{m.sku} · {m.producto}</td>
                        <td>{m.almacen}</td>
                        <td><span className={`badge ${m.naturaleza === 'ENTRADA' ? 'ok' : 'warn'}`}>{m.tipo_movimiento}</span></td>
                        <td>{m.naturaleza === 'ENTRADA' ? '+' : '-'}{m.cantidad}</td>
                        <td>{m.stock_anterior} → {m.stock_nuevo}</td>
                        <td>{m.usuario || '—'}</td>
                        <td>{m.motivo}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {tab === 'alertas' && (
            <section className="card">
              <h2>Alertas preventivas</h2>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Tipo</th><th>Producto</th><th>Almacén</th><th>Mensaje</th><th>Estado</th><th>Acción</th></tr>
                  </thead>
                  <tbody>
                    {alertas.map((a) => (
                      <tr key={a.id_alerta}>
                        <td><span className={`badge ${a.tipo_alerta === 'STOCK_MINIMO' ? 'warn' : 'err'}`}>{a.tipo_alerta}</span></td>
                        <td>{a.sku} · {a.producto}</td>
                        <td>{a.almacen}</td>
                        <td>{a.mensaje}</td>
                        <td>{a.atendida ? <span className="badge ok">Atendida</span> : <span className="badge warn">Pendiente</span>}</td>
                        <td>
                          {!a.atendida ? (
                            <button className="secondary" onClick={() => onAtenderAlerta(a.id_alerta)}>Marcar atendida</button>
                          ) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {tab === 'integracion' && (
            <>
              <section className="card">
                <h2>Usuarios externos (int_usuario)</h2>
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>ID</th><th>Username</th><th>Nombre</th><th>Rol</th></tr></thead>
                    <tbody>
                      {usuarios.map((u) => (
                        <tr key={u.id_usuario}><td>{u.id_usuario}</td><td>{u.username}</td><td>{u.nombre_completo}</td><td><span className="badge purple">{u.rol}</span></td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
              <section className="card">
                <h2>Sucursales (int_sucursal)</h2>
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>ID</th><th>Código</th><th>Nombre</th><th>Matriz</th></tr></thead>
                    <tbody>
                      {integracion.sucursales.map((s) => (
                        <tr key={s.id_sucursal}><td>{s.id_sucursal}</td><td>{s.codigo}</td><td>{s.nombre}</td><td>{s.es_matriz ? 'Sí' : 'No'}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
              <section className="card">
                <h2>Ventas externas (int_venta)</h2>
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>Folio</th><th>Tipo</th><th>Estado</th><th>Subtotal</th><th>Impuestos</th><th>Total</th></tr></thead>
                    <tbody>
                      {integracion.ventas.map((v) => (
                        <tr key={v.id_venta}>
                          <td>{v.folio}</td><td>{v.tipo_venta}</td><td><span className="badge info">{v.estado}</span></td>
                          <td>${Number(v.subtotal).toFixed(2)}</td><td>${Number(v.impuestos).toFixed(2)}</td><td><strong>${Number(v.total).toFixed(2)}</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
