import React, { useEffect, useState } from 'react';
import { api } from './api.js';

export default function App() {
  const [tab, setTab] = useState('stock');
  const [health, setHealth] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [stock, setStock] = useState([]);
  const [productos, setProductos] = useState([]);
  const [catalogos, setCatalogos] = useState({ departamentos: [], marcas: [], unidades: [] });
  const [almacenes, setAlmacenes] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [movimientos, setMovimientos] = useState([]);
  const [integracion, setIntegracion] = useState({ sucursales: [], clientes: [], ventas: [], ordenes: [] });
  const [busqueda, setBusqueda] = useState('');

  const [movForm, setMovForm] = useState({
    id_producto: '',
    id_almacen: '',
    id_usuario: '',
    tipo: 'ENTRADA_COMPRA',
    cantidad: '',
    costo_unitario: '',
    motivo: '',
  });

  const [prodForm, setProdForm] = useState({
    sku: '',
    nombre: '',
    id_departamento: '',
    id_marca: '',
    id_unidad_venta: '',
    id_unidad_compra: '',
    precio_costo: '',
    precio_venta: '',
  });

  async function cargarTodo(q = busqueda) {
    try {
      setError('');
      const [h, st, pr, cat, alm, usr, mov, suc, cli, vta, oc] = await Promise.all([
        api.health(),
        api.stock(),
        api.productos(q),
        api.catalogos(),
        api.almacenes(),
        api.integracion.usuarios(),
        api.movimientos(),
        api.integracion.sucursales(),
        api.integracion.clientes(),
        api.integracion.ventas(),
        api.integracion.ordenesCompra(),
      ]);
      setHealth(h);
      setStock(st);
      setProductos(pr);
      setCatalogos(cat);
      setAlmacenes(alm);
      setUsuarios(usr);
      setMovimientos(mov);
      setIntegracion({ sucursales: suc, clientes: cli, ventas: vta, ordenes: oc });

      setMovForm((f) => ({
        ...f,
        id_producto: f.id_producto || String(pr[0]?.id_producto || ''),
        id_almacen: f.id_almacen || String(alm[0]?.id_almacen || ''),
        id_usuario: f.id_usuario || String(usr[0]?.id_usuario || ''),
      }));
      setProdForm((f) => ({
        ...f,
        id_departamento: f.id_departamento || String(cat.departamentos[0]?.id_departamento || ''),
        id_unidad_venta: f.id_unidad_venta || String(cat.unidades[0]?.id_unidad || ''),
        id_unidad_compra: f.id_unidad_compra || String(cat.unidades[0]?.id_unidad || ''),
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
        tipo: movForm.tipo,
        cantidad: Number(movForm.cantidad),
        costo_unitario: Number(movForm.costo_unitario || 0),
        motivo: movForm.motivo || null,
      });
      setNotice(`Movimiento #${res.id_movimiento} registrado (${res.existencia_anterior} → ${res.existencia_posterior}).`);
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
        nombre: prodForm.nombre,
        id_departamento: Number(prodForm.id_departamento),
        id_marca: prodForm.id_marca ? Number(prodForm.id_marca) : null,
        id_unidad_venta: Number(prodForm.id_unidad_venta),
        id_unidad_compra: Number(prodForm.id_unidad_compra),
        precio_costo: Number(prodForm.precio_costo || 0),
        precio_venta: Number(prodForm.precio_venta || 0),
      });
      setNotice(`Producto #${res.id_producto} creado.`);
      setProdForm((f) => ({ ...f, sku: '', nombre: '', precio_costo: '', precio_venta: '' }));
      await cargarTodo();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>Abarrotec · Inventario y Producto</h1>
          <div className="subtitle">Módulos propios con capa de integración (`int_*`)</div>
        </div>
        {health && (
          <span className="badge ok">
            BD conectada: {health.db} (MySQL {health.mysql_version})
          </span>
        )}
      </header>

      <nav className="tabs">
        {[
          ['stock', 'Stock'],
          ['productos', 'Productos'],
          ['kardex', 'Kardex'],
          ['integracion', 'Integración (int_*)'],
        ].map(([id, label]) => (
          <button key={id} className={`tab ${tab === id ? 'active' : ''}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </nav>

      {error && <div className="alert err">{error}</div>}
      {notice && <div className="alert ok">{notice}</div>}

      {tab === 'stock' && (
        <>
          <section className="card">
            <h2>Registrar movimiento</h2>
            <form className="grid-form" onSubmit={onRegistrarMovimiento}>
              <label>
                Producto
                <select value={movForm.id_producto} onChange={(e) => setMovForm({ ...movForm, id_producto: e.target.value })}>
                  {productos.map((p) => (
                    <option key={p.id_producto} value={p.id_producto}>
                      {p.sku} · {p.nombre}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Almacén
                <select value={movForm.id_almacen} onChange={(e) => setMovForm({ ...movForm, id_almacen: e.target.value })}>
                  {almacenes.map((a) => (
                    <option key={a.id_almacen} value={a.id_almacen}>
                      {a.nombre}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Usuario (int_usuario)
                <select value={movForm.id_usuario} onChange={(e) => setMovForm({ ...movForm, id_usuario: e.target.value })}>
                  {usuarios.map((u) => (
                    <option key={u.id_usuario} value={u.id_usuario}>
                      {u.nombre} ({u.rol})
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Tipo
                <select value={movForm.tipo} onChange={(e) => setMovForm({ ...movForm, tipo: e.target.value })}>
                  <option value="ENTRADA_COMPRA">Entrada por compra</option>
                  <option value="AJUSTE_ENTRADA">Ajuste entrada</option>
                  <option value="SALIDA_VENTA">Salida por venta</option>
                  <option value="AJUSTE_SALIDA">Ajuste salida</option>
                  <option value="MERMA">Merma</option>
                </select>
              </label>
              <label>
                Cantidad
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  required
                  value={movForm.cantidad}
                  onChange={(e) => setMovForm({ ...movForm, cantidad: e.target.value })}
                />
              </label>
              <label>
                Costo unit. (opcional)
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={movForm.costo_unitario}
                  onChange={(e) => setMovForm({ ...movForm, costo_unitario: e.target.value })}
                />
              </label>
              <label>
                Motivo
                <input
                  type="text"
                  placeholder="Ej. Reposición"
                  value={movForm.motivo}
                  onChange={(e) => setMovForm({ ...movForm, motivo: e.target.value })}
                />
              </label>
              <button type="submit" className="primary">Aplicar</button>
            </form>
          </section>

          <section className="card">
            <h2>Existencias por almacén</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Producto</th>
                    <th>Almacén</th>
                    <th>Existencia</th>
                    <th>Mín / Máx</th>
                    <th>Costo prom.</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {stock.map((s) => (
                    <tr key={s.id_inventario_stock}>
                      <td>{s.sku}</td>
                      <td>{s.producto}</td>
                      <td>{s.almacen}</td>
                      <td><strong>{s.cantidad_existencia}</strong></td>
                      <td>{s.minimo} / {s.maximo}</td>
                      <td>${Number(s.costo_promedio).toFixed(2)}</td>
                      <td>
                        {s.bajo_minimo ? (
                          <span className="badge warn">Bajo mínimo</span>
                        ) : (
                          <span className="badge ok">OK</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!stock.length && (
                    <tr><td colSpan={7}>Sin registros de stock.</td></tr>
                  )}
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
              <label>
                SKU
                <input required value={prodForm.sku} onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })} />
              </label>
              <label>
                Nombre
                <input required value={prodForm.nombre} onChange={(e) => setProdForm({ ...prodForm, nombre: e.target.value })} />
              </label>
              <label>
                Departamento
                <select value={prodForm.id_departamento} onChange={(e) => setProdForm({ ...prodForm, id_departamento: e.target.value })}>
                  {catalogos.departamentos.map((d) => (
                    <option key={d.id_departamento} value={d.id_departamento}>{d.nombre}</option>
                  ))}
                </select>
              </label>
              <label>
                Marca
                <select value={prodForm.id_marca} onChange={(e) => setProdForm({ ...prodForm, id_marca: e.target.value })}>
                  <option value="">Sin marca</option>
                  {catalogos.marcas.map((m) => (
                    <option key={m.id_marca} value={m.id_marca}>{m.nombre}</option>
                  ))}
                </select>
              </label>
              <label>
                Unidad venta
                <select value={prodForm.id_unidad_venta} onChange={(e) => setProdForm({ ...prodForm, id_unidad_venta: e.target.value })}>
                  {catalogos.unidades.map((u) => (
                    <option key={u.id_unidad} value={u.id_unidad}>{u.nombre}</option>
                  ))}
                </select>
              </label>
              <label>
                Unidad compra
                <select value={prodForm.id_unidad_compra} onChange={(e) => setProdForm({ ...prodForm, id_unidad_compra: e.target.value })}>
                  {catalogos.unidades.map((u) => (
                    <option key={u.id_unidad} value={u.id_unidad}>{u.nombre}</option>
                  ))}
                </select>
              </label>
              <label>
                Costo
                <input type="number" step="0.01" min="0" value={prodForm.precio_costo} onChange={(e) => setProdForm({ ...prodForm, precio_costo: e.target.value })} />
              </label>
              <label>
                Precio venta
                <input type="number" step="0.01" min="0" value={prodForm.precio_venta} onChange={(e) => setProdForm({ ...prodForm, precio_venta: e.target.value })} />
              </label>
              <button type="submit" className="primary">Crear</button>
            </form>
          </section>

          <section className="card">
            <div className="toolbar">
              <h2 style={{ margin: 0 }}>Catálogo de productos</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  cargarTodo(busqueda);
                }}
                style={{ display: 'flex', gap: 6 }}
              >
                <input
                  placeholder="Buscar SKU o nombre..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                />
                <button type="submit" className="primary">Buscar</button>
              </form>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Nombre</th>
                    <th>Departamento</th>
                    <th>Marca</th>
                    <th>Costo</th>
                    <th>Precio venta</th>
                    <th>Existencia total</th>
                  </tr>
                </thead>
                <tbody>
                  {productos.map((p) => (
                    <tr key={p.id_producto}>
                      <td>{p.sku}</td>
                      <td>{p.nombre}</td>
                      <td>{p.departamento}</td>
                      <td>{p.marca || '—'}</td>
                      <td>${Number(p.precio_costo).toFixed(2)}</td>
                      <td>${Number(p.precio_venta).toFixed(2)}</td>
                      <td><strong>{p.existencia_total}</strong> {p.unidad_venta}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {tab === 'kardex' && (
        <section className="card">
          <h2>Kardex de movimientos</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Producto</th>
                  <th>Almacén</th>
                  <th>Tipo</th>
                  <th>Cantidad</th>
                  <th>Antes → Después</th>
                  <th>Usuario</th>
                  <th>Motivo</th>
                </tr>
              </thead>
              <tbody>
                {movimientos.map((m) => (
                  <tr key={m.id_movimiento}>
                    <td>{new Date(m.fecha).toLocaleString()}</td>
                    <td>{m.sku} · {m.producto}</td>
                    <td>{m.almacen}</td>
                    <td>
                      <span className={`badge ${m.naturaleza === 'ENTRADA' ? 'ok' : 'warn'}`}>
                        {m.tipo}
                      </span>
                    </td>
                    <td>{m.naturaleza === 'ENTRADA' ? '+' : '-'}{m.cantidad}</td>
                    <td>{m.existencia_anterior} → {m.existencia_posterior}</td>
                    <td>{m.usuario || '—'}</td>
                    <td>{m.motivo || '—'}</td>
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
            <h2>Sucursales (`int_sucursal`)</h2>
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
            <h2>Usuarios (`int_usuario`)</h2>
            <div className="table-wrap">
              <table>
                <thead><tr><th>ID</th><th>Usuario</th><th>Nombre</th><th>Rol</th></tr></thead>
                <tbody>
                  {usuarios.map((u) => (
                    <tr key={u.id_usuario}><td>{u.id_usuario}</td><td>{u.usuario}</td><td>{u.nombre}</td><td>{u.rol}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="card">
            <h2>Ventas (`int_venta`)</h2>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Folio</th><th>Tipo</th><th>Estado</th><th>Total</th><th>Fecha</th></tr></thead>
                <tbody>
                  {integracion.ventas.map((v) => (
                    <tr key={v.id_venta}>
                      <td>{v.folio}</td><td>{v.tipo_venta}</td><td>{v.estado}</td>
                      <td>${Number(v.total).toFixed(2)}</td><td>{new Date(v.fecha_hora).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="card">
            <h2>Órdenes de compra (`int_orden_compra`)</h2>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Número</th><th>Estado</th><th>Total</th><th>Creación</th></tr></thead>
                <tbody>
                  {integracion.ordenes.map((o) => (
                    <tr key={o.id_orden_compra}>
                      <td>{o.numero}</td><td>{o.estado}</td>
                      <td>${Number(o.total).toFixed(2)}</td><td>{new Date(o.fecha_creacion).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
