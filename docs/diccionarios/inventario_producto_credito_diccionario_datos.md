# Diccionario de datos – Abarrotec (Esquema v2.3)

Base: `abarrotec_inventario` · MySQL 8.0.46 · Generado automáticamente desde la BD real (`db/`).

Las columnas con `Ref. int_*` apuntan al módulo de integración y **no tienen FK** (ver `docs/integracion.md`).


## Integración (int_*)


### `int_sucursal`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_sucursal | int | No | PK |  |  |
| codigo | varchar(20) | No | UNIQUE |  |  |
| nombre | varchar(100) | No |  |  |  |
| es_matriz | tinyint(1) | No |  | 0 |  |
| activa | tinyint(1) | No |  | 1 |  |

### `int_usuario`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_usuario | int | No | PK |  |  |
| id_sucursal_principal | int | No |  |  |  |
| nombre_completo | varchar(120) | No |  |  |  |
| username | varchar(50) | No | UNIQUE |  |  |
| rol | varchar(30) | No |  |  |  |
| activo | tinyint(1) | No |  | 1 |  |

### `int_usuario_auth`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_usuario | int | No | PK |  |  |
| contrasena_hash | varchar(255) | No |  |  |  |
| pin_autorizacion_hash | varchar(255) | Sí |  |  |  |

### `int_caja_turno`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_turno | bigint | No | PK |  |  |
| id_sucursal | int | No |  |  |  |
| id_usuario_empleado | int | No |  |  |  |
| caja_numero | varchar(20) | No |  |  |  |
| fondo_inicial | decimal(12,2) | No |  | 0.00 |  |
| efectivo_esperado | decimal(12,2) | No |  | 0.00 |  |
| total_ventas_credito | decimal(12,2) | No |  | 0.00 |  |
| fecha_apertura | datetime | No |  |  |  |
| fecha_cierre | datetime | Sí |  |  |  |
| estado | varchar(20) | No |  |  |  |

### `int_forma_pago`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_forma_pago | int | No | PK |  |  |
| codigo | varchar(20) | No | UNIQUE |  |  |
| nombre | varchar(40) | No |  |  |  |
| afecta_efectivo_caja | tinyint(1) | No |  | 0 |  |
| requiere_referencia | tinyint(1) | No |  | 0 |  |
| comision_porcentaje | decimal(5,2) | No |  | 0.00 |  |
| habilitada | tinyint(1) | No |  | 1 |  |

### `int_cliente`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_cliente | bigint | No | PK |  |  |
| codigo | varchar(30) | No | UNIQUE |  |  |
| tipo | varchar(20) | No |  |  |  |
| nombre_completo | varchar(160) | No |  |  |  |
| rfc | varchar(20) | Sí |  |  |  |
| telefono_principal | varchar(20) | Sí |  |  |  |
| email | varchar(120) | Sí |  |  |  |
| direccion_completa | varchar(300) | Sí |  |  |  |
| activo | tinyint(1) | No |  | 1 |  |

### `int_venta`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_venta | bigint | No | PK |  |  |
| id_sucursal | int | No |  |  |  |
| id_almacen | int | No |  |  | Ref. almacen.id_almacen (modulo inventario) |
| id_turno | bigint | No |  |  |  |
| id_cliente | bigint | Sí |  |  |  |
| id_usuario_empleado | int | No |  |  |  |
| folio | varchar(30) | No | UNIQUE |  |  |
| fecha_hora | datetime | No |  |  |  |
| tipo_venta | varchar(20) | No |  |  |  |
| estado | varchar(20) | No |  |  |  |
| estado_entrega | varchar(20) | No |  | SURTIDA |  |
| subtotal | decimal(12,2) | No |  | 0.00 |  |
| impuestos | decimal(12,2) | No |  | 0.00 |  |
| total | decimal(12,2) | No |  | 0.00 |  |
| es_credito | tinyint(1) | No |  | 0 |  |

### `int_detalle_venta`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_detalle_venta | bigint | No | PK |  |  |
| id_venta | bigint | No |  |  |  |
| id_producto | bigint | No |  |  | Ref. producto.id_producto (modulo producto) |
| cantidad | decimal(12,3) | No |  |  |  |
| precio_unitario | decimal(12,2) | No |  |  |  |
| costo_unitario | decimal(12,2) | No |  | 0.00 |  |
| impuesto_importe | decimal(12,2) | No |  | 0.00 |  |
| importe | decimal(12,2) | No |  |  |  |
| es_promocion | tinyint(1) | No |  | 0 |  |

## Producto


### `departamento`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_departamento | int | No | PK |  | auto_increment |
| id_departamento_padre | int | Sí | FK → departamento.id_departamento |  |  |
| codigo | varchar(20) | No | UNIQUE |  |  |
| nombre | varchar(80) | No | UNIQUE |  |  |
| descripcion | varchar(255) | Sí |  |  |  |
| margen_utilidad_sugerido | decimal(5,2) | No |  | 20.00 |  |
| es_predeterminado | tinyint(1) | No |  | 0 |  |
| restringir_credito | tinyint(1) | No |  | 0 |  |
| activo | tinyint(1) | No |  | 1 |  |

### `unidad_medida`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_unidad | int | No | PK |  | auto_increment |
| clave_sat | varchar(10) | Sí |  |  |  |
| codigo | varchar(15) | No | UNIQUE |  |  |
| nombre | varchar(60) | No |  |  |  |
| permite_decimales | tinyint(1) | No |  | 0 |  |

### `impuesto`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_impuesto | int | No | PK |  | auto_increment |
| codigo | varchar(15) | No | UNIQUE |  |  |
| nombre | varchar(80) | No |  |  |  |
| clave_sat | varchar(10) | Sí |  |  |  |
| tipo | enum('TRASLADO','RETENCION','EXENTO') | No |  | TRASLADO |  |
| tasa_o_cuota | decimal(8,6) | No |  | 0.160000 |  |
| activo | tinyint(1) | No |  | 1 |  |

### `proveedor`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_proveedor | int | No | PK |  | auto_increment |
| codigo | varchar(30) | No | UNIQUE |  |  |
| nombre_comercial | varchar(120) | No |  |  |  |
| razon_social | varchar(150) | Sí |  |  |  |
| rfc | varchar(20) | Sí |  |  |  |
| representante_preventa | varchar(100) | Sí |  |  |  |
| telefono | varchar(30) | Sí |  |  |  |
| email | varchar(150) | Sí |  |  |  |
| dias_credito | smallint | No |  | 0 |  |
| acepta_cambios_danados | tinyint(1) | No |  | 1 |  |
| activo | tinyint(1) | No |  | 1 |  |

### `producto`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_producto | bigint | No | PK |  | auto_increment |
| id_departamento | int | No | FK → departamento.id_departamento |  |  |
| id_unidad_venta | int | No | FK → unidad_medida.id_unidad |  |  |
| id_proveedor_principal | int | Sí | FK → proveedor.id_proveedor |  |  |
| id_impuesto | int | No | FK → impuesto.id_impuesto |  |  |
| sku | varchar(50) | No | UNIQUE |  |  |
| descripcion | varchar(180) | No |  |  |  |
| nombre_corto_ticket | varchar(40) | Sí |  |  |  |
| modalidad_venta | enum('UNIDAD','GRANEL','KIT','SERVICIO') | No |  | UNIDAD |  |
| precio_costo | decimal(12,2) | No |  | 0.00 |  |
| porcentaje_ganancia | decimal(6,2) | No |  | 20.00 |  |
| regla_redondeo | enum('SIN_REDONDEO','00','50','90') | No |  | SIN_REDONDEO |  |
| precio_venta | decimal(12,2) | No |  | 0.00 |  |
| precio_mayoreo | decimal(12,2) | No |  | 0.00 |  |
| usa_inventario | tinyint(1) | No |  | 1 |  |
| maneja_lotes_caducidad | tinyint(1) | No |  | 0 |  |
| dias_alerta_caducidad | smallint | No |  | 30 |  |
| disponible_venta | tinyint(1) | No |  | 1 |  |
| requiere_mayoria_edad | tinyint(1) | No |  | 0 |  |
| activo | tinyint(1) | No |  | 1 |  |
| created_at | timestamp | No |  | CURRENT_TIMESTAMP |  |
| updated_at | timestamp | No |  | CURRENT_TIMESTAMP | on update CURRENT_TIMESTAMP |

### `codigo_barras_producto`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_codigo_barras | bigint | No | PK |  | auto_increment |
| id_producto | bigint | No | FK → producto.id_producto |  |  |
| codigo | varchar(60) | No | UNIQUE |  |  |
| tipo | enum('EAN13','EAN8','UPC','CODE128','INTERNO_290') | No |  | EAN13 |  |
| factor_conversion | decimal(12,3) | No |  | 1.000 |  |
| es_principal | tinyint(1) | No |  | 0 |  |
| activo | tinyint(1) | No |  | 1 |  |

### `producto_escala_mayoreo`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_escala | bigint | No | PK |  | auto_increment |
| id_producto | bigint | No | FK → producto.id_producto |  |  |
| nivel | tinyint | No |  | 1 |  |
| cantidad_minima | decimal(12,3) | No |  |  |  |
| cantidad_maxima | decimal(12,3) | Sí |  |  |  |
| precio_unitario | decimal(12,2) | No |  |  |  |
| activa | tinyint(1) | No |  | 1 |  |

### `promocion_producto`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_promocion | bigint | No | PK |  | auto_increment |
| id_producto | bigint | No | FK → producto.id_producto |  |  |
| id_usuario_crea | int | No |  |  | Ref. int_usuario |
| nombre_promocion | varchar(120) | No |  |  |  |
| cantidad_desde | decimal(12,3) | No |  |  |  |
| cantidad_hasta | decimal(12,3) | No |  |  |  |
| precio_promocional | decimal(12,2) | No |  |  |  |
| fecha_inicio | date | No |  |  |  |
| fecha_fin | date | No |  |  |  |
| autorizada_bajo_costo | tinyint(1) | No |  | 0 |  |
| activa | tinyint(1) | No |  | 1 |  |

### `producto_kit_componente`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_kit | bigint | No | PK |  | auto_increment |
| id_producto_padre | bigint | No | FK → producto.id_producto |  |  |
| id_producto_componente | bigint | No | FK → producto.id_producto |  |  |
| cantidad_componente | decimal(12,3) | No |  | 1.000 |  |

### `historial_precio_costo`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_historial_precio | bigint | No | PK |  | auto_increment |
| id_producto | bigint | No | FK → producto.id_producto |  |  |
| id_usuario | int | No |  |  | Ref. int_usuario |
| id_usuario_autoriza | int | Sí |  |  | Ref. int_usuario |
| origen_cambio | enum('ALTA','EDICION_MANUAL','ACTUALIZACION_MASIVA','IMPORTACION_EXCEL','BAJA_LOGICA') | No |  | EDICION_MANUAL |  |
| costo_anterior | decimal(12,2) | No |  |  |  |
| costo_nuevo | decimal(12,2) | No |  |  |  |
| precio_anterior | decimal(12,2) | No |  |  |  |
| precio_nuevo | decimal(12,2) | No |  |  |  |
| motivo | varchar(255) | No |  |  |  |
| fecha_cambio | timestamp | No |  | CURRENT_TIMESTAMP |  |

## Inventario


### `almacen`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_almacen | int | No | PK |  | auto_increment |
| id_sucursal | int | No |  |  | Ref. int_sucursal |
| codigo | varchar(20) | No | UNIQUE |  |  |
| nombre | varchar(100) | No |  |  |  |
| ubicacion | varchar(200) | Sí |  |  |  |
| permite_venta_pos | tinyint(1) | No |  | 1 |  |
| activo | tinyint(1) | No |  | 1 |  |

### `inventario_stock`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_inventario | bigint | No | PK |  | auto_increment |
| id_producto | bigint | No | FK → producto.id_producto |  |  |
| id_almacen | int | No | FK → almacen.id_almacen |  |  |
| stock_actual | decimal(12,3) | No |  | 0.000 |  |
| stock_minimo | decimal(12,3) | No |  | 0.000 |  |
| stock_maximo | decimal(12,3) | No |  | 0.000 |  |
| costo_promedio | decimal(12,4) | No |  | 0.0000 |  |
| ultima_actualizacion | timestamp | No |  | CURRENT_TIMESTAMP | on update CURRENT_TIMESTAMP |

### `lote_inventario`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_lote | bigint | No | PK |  | auto_increment |
| id_inventario | bigint | No | FK → inventario_stock.id_inventario |  |  |
| id_producto | bigint | No | FK → producto.id_producto |  |  |
| id_almacen | int | No | FK → almacen.id_almacen |  |  |
| id_proveedor | int | Sí | FK → proveedor.id_proveedor |  |  |
| numero_lote | varchar(60) | No |  |  |  |
| fecha_ingreso | date | No |  |  |  |
| fecha_caducidad | date | Sí |  |  |  |
| cantidad_inicial | decimal(12,3) | No |  |  |  |
| cantidad_restante | decimal(12,3) | No |  |  |  |
| costo_unitario | decimal(12,4) | No |  | 0.0000 |  |
| estatus | enum('VIGENTE','POR_VENCER','CADUCADO','AGOTADO','BLOQUEADO') | No |  | VIGENTE |  |

### `movimiento_inventario`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_movimiento | bigint | No | PK |  | auto_increment |
| id_inventario | bigint | No | FK → inventario_stock.id_inventario |  |  |
| id_producto | bigint | No | FK → producto.id_producto |  |  |
| id_almacen | int | No | FK → almacen.id_almacen |  |  |
| id_lote | bigint | Sí | FK → lote_inventario.id_lote |  |  |
| id_usuario | int | No |  |  | Ref. int_usuario |
| tipo_movimiento | enum('ENTRADA_STOCK','SALIDA_VENTA','AJUSTE_ENTRADA','AJUSTE_SALIDA','CONTEO_FISICO','MERMA','DANADO_PROVEEDOR','TRASPASO_SALIDA','TRASPASO_ENTRADA') | No |  |  |  |
| naturaleza | enum('ENTRADA','SALIDA') | No |  |  |  |
| cantidad | decimal(12,3) | No |  |  |  |
| stock_anterior | decimal(12,3) | No |  |  |  |
| stock_nuevo | decimal(12,3) | No |  |  |  |
| costo_unitario | decimal(12,4) | No |  | 0.0000 |  |
| importe_total | decimal(12,2) | No |  | 0.00 |  |
| es_salida_kit | tinyint(1) | No |  | 0 |  |
| motivo | varchar(255) | No |  |  |  |
| referencia_tipo | varchar(40) | Sí |  |  |  |
| referencia_id | bigint | Sí |  |  |  |
| fecha_movimiento | timestamp | No |  | CURRENT_TIMESTAMP |  |

### `alerta_inventario`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_alerta | bigint | No | PK |  | auto_increment |
| id_inventario | bigint | No | FK → inventario_stock.id_inventario |  |  |
| id_lote | bigint | Sí | FK → lote_inventario.id_lote |  |  |
| tipo_alerta | enum('STOCK_MINIMO','PROXIMO_CADUCAR','LOTE_CADUCADO') | No |  |  |  |
| mensaje | varchar(255) | No |  |  |  |
| atendida | tinyint(1) | No |  | 0 |  |
| fecha_generacion | timestamp | No |  | CURRENT_TIMESTAMP |  |
| fecha_atencion | timestamp | Sí |  |  |  |

### `ajuste_inventario`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_ajuste | bigint | No | PK |  | auto_increment |
| id_almacen | int | No | FK → almacen.id_almacen |  |  |
| id_usuario_admin | int | No |  |  | Ref. int_usuario |
| folio | varchar(30) | No | UNIQUE |  |  |
| tipo_ajuste | enum('ENTRADA','SALIDA','CONTEO_FISICO','MERMA','DANADO_PROVEEDOR') | No |  |  |  |
| motivo | varchar(255) | No |  |  |  |
| estado | enum('APLICADO','CANCELADO') | No |  | APLICADO |  |
| fecha_ajuste | timestamp | No |  | CURRENT_TIMESTAMP |  |

### `detalle_ajuste_inventario`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_detalle_ajuste | bigint | No | PK |  | auto_increment |
| id_ajuste | bigint | No | FK → ajuste_inventario.id_ajuste |  |  |
| id_producto | bigint | No | FK → producto.id_producto |  |  |
| id_lote | bigint | Sí | FK → lote_inventario.id_lote |  |  |
| existencia_anterior | decimal(12,3) | No |  |  |  |
| cantidad_ajustada | decimal(12,3) | No |  |  |  |
| existencia_nueva | decimal(12,3) | No |  |  |  |
| costo_unitario | decimal(12,4) | No |  | 0.0000 |  |

### `traspaso_almacen`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_traspaso | bigint | No | PK |  | auto_increment |
| id_almacen_origen | int | No | FK → almacen.id_almacen |  |  |
| id_almacen_destino | int | No | FK → almacen.id_almacen |  |  |
| id_usuario_admin | int | No |  |  | Ref. int_usuario |
| folio | varchar(30) | No | UNIQUE |  |  |
| observaciones | varchar(255) | Sí |  |  |  |
| estado | enum('EN_TRANSITO','COMPLETADO','CANCELADO') | No |  | COMPLETADO |  |
| fecha_traspaso | timestamp | No |  | CURRENT_TIMESTAMP |  |

### `detalle_traspaso`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_detalle_traspaso | bigint | No | PK |  | auto_increment |
| id_traspaso | bigint | No | FK → traspaso_almacen.id_traspaso |  |  |
| id_producto | bigint | No | FK → producto.id_producto |  |  |
| id_lote_origen | bigint | Sí | FK → lote_inventario.id_lote |  |  |
| cantidad | decimal(12,3) | No |  |  |  |

## Crédito (solo esquema)


### `politica_credito`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_politica | int | No | PK |  | auto_increment |
| nombre | varchar(80) | No | UNIQUE |  |  |
| dias_plazo_defecto | smallint | No |  | 30 |  |
| dias_gracia_mora | smallint | No |  | 0 |  |
| bloquear_si_tiene_vencidos | tinyint(1) | No |  | 1 |  |
| activa | tinyint(1) | No |  | 1 |  |

### `cuenta_credito`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_cuenta_credito | bigint | No | PK |  | auto_increment |
| id_cliente | bigint | No | UNIQUE |  | Ref. int_cliente |
| id_politica | int | No | FK → politica_credito.id_politica |  |  |
| id_usuario_aprueba | int | No |  |  | Ref. int_usuario |
| numero_cuenta | varchar(30) | No | UNIQUE |  |  |
| limite_credito | decimal(12,2) | No |  | 0.00 |  |
| saldo_deudor | decimal(12,2) | No |  | 0.00 |  |
| credito_disponible | decimal(12,2) | Sí |  |  | STORED GENERATED |
| dias_plazo | smallint | No |  | 30 |  |
| estado_cuenta | enum('ACTIVA','BLOQUEADA','CANCELADA') | No |  | ACTIVA |  |
| estatus_mora | enum('AL_CORRIENTE','EN_MORA') | No |  | AL_CORRIENTE |  |
| total_movimientos | int | No |  | 0 |  |
| fecha_apertura | date | No |  |  |  |
| fecha_ultimo_pago | date | Sí |  |  |  |

### `cargo_credito`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_cargo | bigint | No | PK |  | auto_increment |
| id_cuenta_credito | bigint | No | FK → cuenta_credito.id_cuenta_credito |  |  |
| id_venta | bigint | No | UNIQUE |  | Ref. int_venta |
| id_usuario_empleado | int | No |  |  | Ref. int_usuario |
| folio_nota | varchar(30) | No | UNIQUE |  |  |
| monto_original | decimal(12,2) | No |  |  |  |
| enganche_pagado | decimal(12,2) | No |  | 0.00 |  |
| monto_financiado | decimal(12,2) | No |  |  |  |
| saldo_pendiente | decimal(12,2) | No |  |  |  |
| fecha_emision | timestamp | No |  | CURRENT_TIMESTAMP |  |
| fecha_vencimiento | date | No |  |  |  |
| estado | enum('PENDIENTE','PARCIAL','SALDADA','VENCIDO') | No |  | PENDIENTE |  |

### `abono_credito`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_abono | bigint | No | PK |  | auto_increment |
| id_cuenta_credito | bigint | No | FK → cuenta_credito.id_cuenta_credito |  |  |
| id_turno | bigint | No |  |  | Ref. int_caja_turno |
| id_usuario | int | No |  |  | Ref. int_usuario |
| id_forma_pago | int | No |  |  | Ref. int_forma_pago |
| id_abono_origen | bigint | Sí | FK → abono_credito.id_abono |  |  |
| folio_recibo | varchar(30) | No | UNIQUE |  |  |
| tipo_operacion | enum('ABONO_PARCIAL','LIQUIDACION_TOTAL','DEVOLUCION_ABONO','DEVOLUCION_LIQUIDACION') | No |  | ABONO_PARCIAL |  |
| monto_total | decimal(12,2) | No |  |  |  |
| saldo_anterior | decimal(12,2) | No |  |  |  |
| saldo_nuevo | decimal(12,2) | No |  |  |  |
| referencia_pago | varchar(80) | Sí |  |  |  |
| motivo | varchar(255) | Sí |  |  |  |
| anulado | tinyint(1) | No |  | 0 |  |
| fecha_hora | timestamp | No |  | CURRENT_TIMESTAMP |  |

### `aplicacion_abono`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_aplicacion | bigint | No | PK |  | auto_increment |
| id_abono | bigint | No | FK → abono_credito.id_abono |  |  |
| id_cargo | bigint | No | FK → cargo_credito.id_cargo |  |  |
| modo_aplicacion | enum('NOTA_ESPECIFICA','DISTRIBUCION_FIFO','LIQUIDACION_TOTAL','REVERSION') | No |  | DISTRIBUCION_FIFO |  |
| monto_aplicado | decimal(12,2) | No |  |  |  |
| saldo_nota_anterior | decimal(12,2) | No |  |  |  |
| saldo_nota_nuevo | decimal(12,2) | No |  |  |  |
| fecha_aplicacion | timestamp | No |  | CURRENT_TIMESTAMP |  |

### `historial_credito`

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_historial_credito | bigint | No | PK |  | auto_increment |
| id_cuenta_credito | bigint | No | FK → cuenta_credito.id_cuenta_credito |  |  |
| id_usuario | int | No |  |  | Ref. int_usuario |
| tipo_evento | enum('APERTURA','MODIFICACION_LIMITE','CAMBIO_ESTADO','CARGO','ABONO','LIQUIDACION','CANCELACION_ABONO','CANCELACION_LIQUIDACION') | No |  |  |  |
| limite_anterior | decimal(12,2) | Sí |  |  |  |
| limite_nuevo | decimal(12,2) | Sí |  |  |  |
| saldo_anterior | decimal(12,2) | Sí |  |  |  |
| saldo_nuevo | decimal(12,2) | Sí |  |  |  |
| estado_anterior | varchar(30) | Sí |  |  |  |
| estado_nuevo | varchar(30) | Sí |  |  |  |
| motivo | varchar(255) | No |  |  |  |
| fecha_evento | timestamp | No |  | CURRENT_TIMESTAMP |  |
