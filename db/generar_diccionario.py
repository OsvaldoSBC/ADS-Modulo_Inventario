import subprocess, collections
DB = 'abarrotec_inventario'
def q(sql):
    r = subprocess.run(['docker','exec','-i','mysqltest','mysql','-uroot','-proot','-N','-B',DB,'-e',sql],
                       capture_output=True, text=True)
    return [l.split('\t') for l in r.stdout.strip('\n').split('\n') if l]

MOD = {
 'Integración (int_*)': ['int_sucursal','int_usuario','int_cliente','int_caja_turno','int_forma_pago','int_venta','int_detalle_venta','int_orden_compra','int_detalle_orden_compra'],
 'Producto': ['departamento','marca','unidad_medida','lista_precio','producto','presentacion_producto','codigo_barras_producto','producto_precio_escala','impuesto','producto_impuesto','producto_kit_componente','historial_precio_costo','proveedor','producto_proveedor','cliente_lista_precio'],
 'Inventario': ['almacen','inventario_stock','lote_inventario','movimiento_inventario','alerta_inventario','ajuste_merma_inventario','detalle_ajuste_merma','traspaso_almacen','detalle_traspaso','conteo_fisico','detalle_conteo_fisico'],
 'Crédito': ['politica_credito','cuenta_credito','cargo_credito','abono_credito','aplicacion_abono','interes_moratorio','historial_credito','gestion_cobranza','perfil_credito_cliente'],
}
DESC = {
 'int_sucursal':'Sucursales (dato de otro equipo).','int_usuario':'Usuarios del sistema (otro equipo). Sin contraseñas: la autenticación no es de este módulo.',
 'int_cliente':'Clientes (otro equipo).','int_caja_turno':'Turnos de caja (otro equipo).','int_forma_pago':'Formas de pago (otro equipo).',
 'int_venta':'Encabezado de venta (otro equipo). Inventario y crédito la leen.','int_detalle_venta':'Líneas de venta; permiten descontar inventario.',
 'int_orden_compra':'Órdenes de compra (otro equipo); su recepción genera entradas de inventario.','int_detalle_orden_compra':'Líneas de la orden de compra.',
 'departamento':'Departamentos de productos (jerárquicos).','marca':'Marcas de producto.','unidad_medida':'Unidades de medida (con clave SAT).',
 'lista_precio':'Listas de precio (general, mayoreo, promoción, crédito…).','producto':'Catálogo de productos. La existencia NO está aquí: está en inventario_stock.',
 'presentacion_producto':'Presentaciones/empaques de un producto (caja, six-pack…).','codigo_barras_producto':'Códigos de barras adicionales por producto o presentación.',
 'producto_precio_escala':'Precios por volumen y lista de precio.','impuesto':'Catálogo de impuestos.','producto_impuesto':'Impuestos aplicados a cada producto.',
 'producto_kit_componente':'Componentes de productos tipo paquete/kit.','historial_precio_costo':'Bitácora de cambios de costo y precio.',
 'proveedor':'Proveedores.','producto_proveedor':'Relación producto–proveedor con último costo y tiempo de entrega.',
 'cliente_lista_precio':'Lista de precio asignada a un cliente (id_cliente es referencia a int_cliente).',
 'almacen':'Almacenes por sucursal.','inventario_stock':'Existencia, mínimo, máximo y costo promedio por producto y almacén (fuente única de existencia).',
 'lote_inventario':'Lotes con caducidad y costo para métodos PEPS/FEFO.','movimiento_inventario':'Kardex: toda entrada/salida de inventario.',
 'alerta_inventario':'Alertas de stock mínimo y caducidad.','ajuste_merma_inventario':'Ajustes manuales y mermas con autorización.','detalle_ajuste_merma':'Líneas de ajuste/merma.',
 'traspaso_almacen':'Traspasos entre almacenes.','detalle_traspaso':'Líneas del traspaso.','conteo_fisico':'Conteos físicos de inventario.','detalle_conteo_fisico':'Diferencias por producto en el conteo.',
 'politica_credito':'Políticas de crédito (plazos, mora, enganche).','cuenta_credito':'Cuenta de crédito de un cliente.','cargo_credito':'Cargos a crédito originados por ventas.',
 'abono_credito':'Abonos/pagos recibidos.','aplicacion_abono':'Aplicación de un abono a cargos (capital y mora).','interes_moratorio':'Intereses moratorios calculados.',
 'historial_credito':'Historial de cambios de límite/estado.','gestion_cobranza':'Gestiones de cobranza.','perfil_credito_cliente':'Datos de crédito del cliente (aval, score).',
}
cols = collections.defaultdict(list)
for t,c,typ,nul,key,dflt,extra,com in q("SELECT TABLE_NAME,COLUMN_NAME,COLUMN_TYPE,IS_NULLABLE,COLUMN_KEY,IFNULL(COLUMN_DEFAULT,''),EXTRA,COLUMN_COMMENT FROM information_schema.COLUMNS WHERE TABLE_SCHEMA='%s' ORDER BY TABLE_NAME,ORDINAL_POSITION"%DB):
    cols[t].append((c,typ,nul,key,dflt,extra,com))
fks = collections.defaultdict(dict)
for t,c,rt,rc in q("SELECT TABLE_NAME,COLUMN_NAME,REFERENCED_TABLE_NAME,REFERENCED_COLUMN_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA='%s' AND REFERENCED_TABLE_NAME IS NOT NULL"%DB):
    fks[t][c] = f'{rt}.{rc}'
out = ['# Diccionario de datos – Módulos Producto, Inventario y Crédito\n',
 f'Base: `{DB}` · MySQL 8.0.46. **Generado automáticamente desde la base real** (`db/`), por lo que coincide con los SQL.\n',
 'Las columnas con "Ref. int_*" apuntan al módulo de integración y **no tienen FK** (ver `docs/integracion.md`).\n']
for m, ts in MOD.items():
    out.append(f'\n## {m}\n')
    for t in ts:
        out.append(f'\n### `{t}`\n{DESC.get(t,"")}\n\n| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |\n|---|---|---|---|---|---|')
        for c,typ,nul,key,dflt,extra,com in cols[t]:
            k = []
            if key=='PRI': k.append('PK')
            if key=='UNI': k.append('UNIQUE')
            if c in fks[t]: k.append('FK → '+fks[t][c])
            notes = ' '.join(x for x in [com, extra.replace('DEFAULT_GENERATED','')] if x)
            out.append(f'| {c} | {typ} | {"Sí" if nul=="YES" else "No"} | {", ".join(k)} | {dflt} | {notes} |')
open('/home/antigravity/OsvaldoSBC/ADS-Modulo_Inventario/docs/diccionarios/inventario_producto_credito_diccionario_datos.md','w').write('\n'.join(out)+'\n')
print(sum(len(v) for v in cols.values()),'columnas',len(cols),'tablas')
