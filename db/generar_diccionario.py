import subprocess, collections

DB = 'abarrotec_inventario'
CONTAINER = 'abarrotec_mysql'

def q(sql):
    r = subprocess.run(
        ['docker', 'exec', '-i', CONTAINER, 'mysql', '-uabarrotec', '-pabarrotec123', '-N', '-B', DB, '-e', sql],
        capture_output=True, text=True,
    )
    return [l.split('\t') for l in r.stdout.strip('\n').split('\n') if l]

MOD = {
    'Integración (int_*)': [
        'int_sucursal', 'int_usuario', 'int_usuario_auth', 'int_caja_turno', 'int_forma_pago',
        'int_cliente', 'int_venta', 'int_detalle_venta',
    ],
    'Producto': [
        'departamento', 'unidad_medida', 'impuesto', 'proveedor', 'producto',
        'codigo_barras_producto', 'producto_escala_mayoreo', 'promocion_producto',
        'producto_kit_componente', 'historial_precio_costo',
    ],
    'Inventario': [
        'almacen', 'inventario_stock', 'lote_inventario', 'movimiento_inventario',
        'alerta_inventario', 'ajuste_inventario', 'detalle_ajuste_inventario',
        'traspaso_almacen', 'detalle_traspaso',
    ],
    'Crédito (solo esquema)': [
        'politica_credito', 'cuenta_credito', 'cargo_credito',
        'abono_credito', 'aplicacion_abono', 'historial_credito',
    ],
}

cols = collections.defaultdict(list)
for t, c, typ, nul, key, dflt, extra, com in q(
    f"SELECT TABLE_NAME,COLUMN_NAME,COLUMN_TYPE,IS_NULLABLE,COLUMN_KEY,IFNULL(COLUMN_DEFAULT,''),EXTRA,COLUMN_COMMENT "
    f"FROM information_schema.COLUMNS WHERE TABLE_SCHEMA='{DB}' ORDER BY TABLE_NAME,ORDINAL_POSITION"
):
    cols[t].append((c, typ, nul, key, dflt, extra, com))

fks = collections.defaultdict(dict)
for t, c, rt, rc in q(
    f"SELECT TABLE_NAME,COLUMN_NAME,REFERENCED_TABLE_NAME,REFERENCED_COLUMN_NAME "
    f"FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA='{DB}' AND REFERENCED_TABLE_NAME IS NOT NULL"
):
    fks[t][c] = f'{rt}.{rc}'

out = [
    '# Diccionario de datos – Abarrotec (Esquema v2.3)\n',
    f'Base: `{DB}` · MySQL 8.0.46 · Generado automáticamente desde la BD real (`db/`).\n',
    'Las columnas con `Ref. int_*` apuntan al módulo de integración y **no tienen FK** (ver `docs/integracion.md`).\n',
]

for m, ts in MOD.items():
    out.append(f'\n## {m}\n')
    for t in ts:
        out.append(f'\n### `{t}`\n\n| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |\n|---|---|---|---|---|---|')
        for c, typ, nul, key, dflt, extra, com in cols[t]:
            k = []
            if key == 'PRI': k.append('PK')
            if key == 'UNI': k.append('UNIQUE')
            if c in fks[t]: k.append('FK → ' + fks[t][c])
            notes = ' '.join(x for x in [com, extra.replace('DEFAULT_GENERATED', '').strip()] if x)
            out.append(f'| {c} | {typ} | {"Sí" if nul == "YES" else "No"} | {", ".join(k)} | {dflt} | {notes} |')

dest = '/home/antigravity/OsvaldoSBC/ADS-Modulo_Inventario/docs/diccionarios/inventario_producto_credito_diccionario_datos.md'
open(dest, 'w', encoding='utf-8').write('\n'.join(out) + '\n')
print(f'{len(cols)} tablas, {sum(len(v) for v in cols.values())} columnas')
