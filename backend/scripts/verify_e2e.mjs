import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const BASE = process.env.API_URL || 'http://127.0.0.1:3000/api';

async function req(path, { method = 'GET', token = '', body = null } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== null) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  });
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) {
    return { status: res.status, data: await res.json(), headers: res.headers };
  }
  const buf = Buffer.from(await res.arrayBuffer());
  return { status: res.status, buf, headers: res.headers };
}

async function login(username, password) {
  const r = await req('/auth/login', { method: 'POST', body: { username, password } });
  assert.equal(r.status, 200, `Login falló para ${username}: ${JSON.stringify(r.data)}`);
  return r.data.token;
}

const results = [];
async function test(name, fn) {
  await fn();
  results.push(`PASS: ${name}`);
}

async function main() {
  // 1. Health & Auth 3 roles + 401 invalid
  await test('Health OK', async () => {
    const r = await req('/health');
    assert.equal(r.status, 200);
    assert.equal(r.data.status, 'ok');
  });

  await test('Login 401 contraseña incorrecta', async () => {
    const r = await req('/auth/login', { method: 'POST', body: { username: 'admin', password: 'wrong' } });
    assert.equal(r.status, 401);
  });

  const adminToken = await login('admin', 'admin123');
  const anaToken = await login('ana', 'ana123');
  const carlosToken = await login('carlos', 'carlos123');
  results.push('PASS: Login 3 roles (admin, ana, carlos)');

  // 2. RBAC msj17 (403)
  await test('RBAC msj17 (403) para Empleado y Empleado de Confianza', async () => {
    for (const p of ['/inventario/reporte-valuado', '/inventario/ajustes', '/inventario/traspasos', '/inventario/kardex?id_producto=1', '/inventario/reporte-movimientos']) {
      const r = await req(p, { token: carlosToken });
      assert.equal(r.status, 403, `carlos debió ser 403 en ${p}, fue ${r.status}`);
      assert.match(r.data.error, /msj17/);
    }
    const rEnt = await req('/inventario/entradas', { method: 'POST', token: carlosToken, body: {} });
    assert.equal(rEnt.status, 403);

    for (const [m, p] of [['GET', '/inventario/ajustes'], ['GET', '/inventario/traspasos']]) {
      const r = await req(p, { method: m, token: anaToken });
      assert.equal(r.status, 403, `ana debió ser 403 en ${p}, fue ${r.status}`);
    }
  });

  // 3. Confidencialidad MP-RN25
  await test('Confidencialidad MP-RN25 oculta costos al rol EMPLEADO', async () => {
    const st = await req('/inventario/stock', { token: carlosToken });
    assert.equal(st.status, 200);
    assert.equal('costo_promedio' in st.data[0], false);

    const res = await req('/inventario/resumen', { token: carlosToken });
    assert.equal(res.status, 200);
    assert.equal(res.data.valor_inventario, null);

    const pr = await req('/productos', { token: carlosToken });
    assert.equal(pr.status, 200);
    assert.equal('precio_costo' in pr.data[0], false);

    const kit = pr.data.find((x) => x.sku === 'KIT-DES-01');
    assert.ok(kit && Number(kit.stock_armable_kit) > 0, 'F2 stock_armable_kit debe calcularse');
  });

  // 4. Módulo Producto NO programado (404 en escritura)
  await test('Módulo Producto fuera de alcance (404 en POST /productos y /departamentos)', async () => {
    const r1 = await req('/productos', { method: 'POST', token: adminToken, body: { sku: 'X', descripcion: 'X' } });
    assert.equal(r1.status, 404);
    const r2 = await req('/departamentos', { method: 'POST', token: adminToken, body: { codigo: 'X', nombre: 'X' } });
    assert.equal(r2.status, 404);
  });

  // 5. MI-CU3: Bajo mínimo + Excel (cuando Leche está 23 / 25)
  await test('MI-CU3 Bajo mínimo + Excel (.xlsx)', async () => {
    const r = await req('/inventario/bajo-minimo', { token: carlosToken });
    assert.equal(r.status, 200);
    assert.ok(r.data.some((x) => x.sku === 'LEC-001'));
    const ex = await req('/inventario/bajo-minimo/export?formato=xlsx', { token: anaToken });
    assert.equal(ex.status, 200);
    assert.equal(ex.buf.subarray(0, 2).toString(), 'PK');
  });

  // 6. MI-CU1: Entrada de mercancía (msj7 servicio, msj6 caducado, msj8 válido)
  await test('MI-CU1: Entradas (msj7 servicio, msj6 caducado, msj8 válido)', async () => {
    const rServ = await req('/inventario/entradas', {
      method: 'POST', token: anaToken,
      body: { id_producto: 6, id_almacen: 1, cantidad: 5 },
    });
    assert.equal(rServ.status, 409);
    assert.match(rServ.data.error, /msj7/);

    const rCad = await req('/inventario/entradas', {
      method: 'POST', token: anaToken,
      body: { id_producto: 2, id_almacen: 1, numero_lote: 'LOT-OLD', fecha_caducidad: '2020-01-01', cantidad: 5 },
    });
    assert.equal(rCad.status, 409);
    assert.match(rCad.data.error, /msj6/);

    const rOk = await req('/inventario/entradas', {
      method: 'POST', token: anaToken,
      body: { id_producto: 2, id_almacen: 1, numero_lote: 'LOT-E2E-1', fecha_caducidad: '2028-06-01', cantidad: 4, costo_unitario: 14 },
    });
    assert.equal(rOk.status, 201);
    assert.match(rOk.data.mensaje, /msj8/);
  });

  // 7. MI-CU2: Ajustes (msj2 sin motivo, msj3 negativo, CONTEO_FISICO y MERMA -> AJ-*)
  await test('MI-CU2: Ajustes (msj2 sin motivo, msj3 negativo, CONTEO_FISICO y MERMA)', async () => {
    const rSinMotivo = await req('/inventario/ajustes', {
      method: 'POST', token: adminToken,
      body: { id_almacen: 1, id_producto: 1, tipo_ajuste: 'ENTRADA', cantidad: 1, motivo: '' },
    });
    assert.equal(rSinMotivo.status, 400);
    assert.match(rSinMotivo.data.error, /msj2/);

    const rNeg = await req('/inventario/ajustes', {
      method: 'POST', token: adminToken,
      body: { id_almacen: 1, id_producto: 1, tipo_ajuste: 'SALIDA', cantidad: 9999, motivo: 'exceso' },
    });
    assert.equal(rNeg.status, 409);
    assert.match(rNeg.data.error, /msj3/);

    const rConteo = await req('/inventario/ajustes', {
      method: 'POST', token: adminToken,
      body: { id_almacen: 1, id_producto: 1, tipo_ajuste: 'CONTEO_FISICO', cantidad: 50, motivo: 'Conteo E2E' },
    });
    assert.equal(rConteo.status, 201);
    assert.match(rConteo.data.folio, /^AJ-/);

    const rMerma = await req('/inventario/ajustes', {
      method: 'POST', token: adminToken,
      body: { id_almacen: 1, id_producto: 1, tipo_ajuste: 'MERMA', cantidad: 2, motivo: 'Bolsa rota E2E' },
    });
    assert.equal(rMerma.status, 201);
  });

  await test('MI-CU4 Reporte valuado con lotes + Excel (.xlsx)', async () => {
    const r = await req('/inventario/reporte-valuado?incluir_lotes=1', { token: anaToken });
    assert.equal(r.status, 200);
    assert.ok(r.data.total_valor > 0);
    assert.ok(r.data.items.some((i) => Array.isArray(i.lotes_vigentes) && i.lotes_vigentes.length > 0));
    const ex = await req('/inventario/reporte-valuado/export?formato=xlsx', { token: adminToken });
    assert.equal(ex.status, 200);
    assert.equal(ex.buf.subarray(0, 2).toString(), 'PK');
  });

  // 8. MI-CU5 y MI-CU6 (+ trigger inmutabilidad)
  await test('MI-CU5 Reporte movimientos (msj26 fechas invertidas, válido y Excel)', async () => {
    const bad = await req('/inventario/reporte-movimientos?fecha_inicio=2027-01-01&fecha_fin=2026-01-01', { token: adminToken });
    assert.equal(bad.status, 400);
    assert.match(bad.data.error, /msj26/);

    const ok = await req('/inventario/reporte-movimientos', { token: anaToken });
    assert.equal(ok.status, 200);
    assert.ok(ok.data.length > 0);

    const ex = await req('/inventario/reporte-movimientos/export?formato=xlsx', { token: adminToken });
    assert.equal(ex.status, 200);
    assert.equal(ex.buf.subarray(0, 2).toString(), 'PK');
  });

  await test('MI-CU6 Kardex + Excel + Trigger inmutabilidad MI-RN1', async () => {
    const bad = await req('/inventario/kardex', { token: adminToken });
    assert.equal(bad.status, 400);
    assert.match(bad.data.error, /msj2/);

    const ok = await req('/inventario/kardex?id_producto=2', { token: adminToken });
    assert.equal(ok.status, 200);
    assert.ok(ok.data.movimientos.length > 0);

    const ex = await req('/inventario/kardex/export?id_producto=2&formato=xlsx', { token: anaToken });
    assert.equal(ex.status, 200);
    assert.equal(ex.buf.subarray(0, 2).toString(), 'PK');

    let blocked = false;
    try {
      execFileSync('docker', ['exec', 'abarrotec_mysql', 'mysql', '-uabarrotec', '-pabarrotec123', 'abarrotec_inventario', '-e', "UPDATE movimiento_inventario SET motivo='tamper' WHERE id_movimiento=1;"], { stdio: 'pipe' });
    } catch (e) {
      blocked = String(e.stderr || e.message).includes('MI-RN1');
    }
    assert.equal(blocked, true, 'El trigger trg_mov_inv_no_update debe bloquear UPDATE');
  });

  // 9. MI-CU7: Traspasos con PEPS de lote
  await test('MI-CU7 Traspaso con validación mismo almacén y PEPS de lote', async () => {
    const bad = await req('/inventario/traspasos', {
      method: 'POST', token: adminToken,
      body: { id_almacen_origen: 1, id_almacen_destino: 1, id_producto: 1, cantidad: 2 },
    });
    assert.equal(bad.status, 400);

    const ok = await req('/inventario/traspasos', {
      method: 'POST', token: adminToken,
      body: { id_almacen_origen: 1, id_almacen_destino: 2, id_producto: 2, cantidad: 3, observaciones: 'Traspaso E2E PEPS' },
    });
    assert.equal(ok.status, 201);
    assert.match(ok.data.folio, /^TR-/);

    const lots = await req('/inventario/lotes', { token: adminToken });
    assert.ok(lots.data.some((l) => l.id_almacen === 2 && l.id_producto === 2), 'Debe existir lote en almacén destino');
  });

  // 10. MI-CU8 / MI-CU33: PEPS multi-lote sobre Leche y desglose de KIT-DES-01
  await test('MI-CU8 Descuento PEPS multi-lote (Leche) y KIT (es_salida_kit=1)', async () => {
    // Leche en almacen 1 tenía 8 (lote A) + 15 (lote B) + 4 (LOT-E2E-1) - 3 (traspaso) = 24 (lote A quedó con 5).
    // Vendemos 7 de Leche -> debe agotar lote A (5) y tomar 2 de lote B!
    const vLeche = await req('/inventario/descuento-venta', {
      method: 'POST', token: carlosToken,
      body: { id_almacen: 1, folio_venta: 'V-E2E-LECHE', items: [{ id_producto: 2, cantidad: 7 }] },
    });
    assert.equal(vLeche.status, 201);
    assert.equal(vLeche.data.resultados[0].movIds.length, 2, 'Debe generar 2 movimientos PEPS al cruzar 2 lotes');

    // Venta de KIT-DES-01 (producto 5)
    const vKit = await req('/inventario/descuento-venta', {
      method: 'POST', token: carlosToken,
      body: { id_almacen: 1, folio_venta: 'V-E2E-KIT', items: [{ id_producto: 5, cantidad: 1 }] },
    });
    assert.equal(vKit.status, 201);
    assert.equal(vKit.data.resultados.length, 3, 'KIT-DES-01 tiene 3 componentes');

    const movs = await req('/inventario/movimientos?limit=15', { token: adminToken });
    assert.ok(movs.data.some((m) => m.es_salida_kit === 1), 'Debe marcar es_salida_kit=1 en Kardex');
  });

  // 11. MI-CU9 & Integridad
  await test('MI-CU9 Alertas + Integridad int_* (0 huérfanos)', async () => {
    const sync = await req('/inventario/alertas/sincronizar', { method: 'POST', token: carlosToken });
    assert.equal(sync.status, 200);
    const al = await req('/inventario/alertas', { token: carlosToken });
    assert.equal(al.status, 200);
    assert.ok(al.data.length > 0);
    const open = al.data.find((a) => !a.atendida);
    if (open) {
      const att = await req(`/inventario/alertas/${open.id_alerta}/atender`, { method: 'PATCH', token: carlosToken });
      assert.equal(att.status, 200);
    }

    const integ = await req('/integracion/integridad', { token: adminToken });
    assert.equal(integ.status, 200);
    assert.ok(integ.data.every((r) => r.huerfanos === 0), 'Todas las referencias int_* deben tener 0 huérfanos');
  });

  console.log(results.join('\n'));
  console.log(`\nTOTAL: ${results.length} pruebas PASS.`);
}

main().catch((err) => {
  console.error('FAIL:', err);
  process.exit(1);
});
