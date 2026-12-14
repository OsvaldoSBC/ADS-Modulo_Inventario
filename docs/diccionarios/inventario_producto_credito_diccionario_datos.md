# Diccionario de datos – Módulos Producto, Inventario y Crédito

Base: `abarrotec_inventario` · MySQL 8.0.46. **Generado automáticamente desde la base real** (`db/`), por lo que coincide con los SQL.

Las columnas con "Ref. int_*" apuntan al módulo de integración y **no tienen FK** (ver `docs/integracion.md`).


## Integración (int_*)


### `int_sucursal`
Sucursales (dato de otro equipo).

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_sucursal | int | No | PK |  |  |
| codigo | varchar(20) | No |  |  |  |
| nombre | varchar(100) | No |  |  |  |
| es_matriz | tinyint(1) | No |  | 0 |  |
| activa | tinyint(1) | No |  | 1 |  |

### `int_usuario`
Usuarios del sistema (otro equipo). Sin contraseñas: la autenticación no es de este módulo.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_usuario | int | No | PK |  |  |
| id_sucursal_principal | int | Sí |  |  |  |
| nombre | varchar(100) | No |  |  |  |
| usuario | varchar(50) | No |  |  |  |
| rol | varchar(30) | No |  |  |  |
| activo | tinyint(1) | No |  | 1 |  |

### `int_cliente`
Clientes (otro equipo).

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_cliente | bigint | No | PK |  |  |
| codigo | varchar(30) | No |  |  |  |
| nombre_completo | varchar(160) | No |  |  |  |
| rfc | varchar(20) | Sí |  |  |  |
| telefono | varchar(20) | Sí |  |  |  |
| email | varchar(120) | Sí |  |  |  |
| direccion | varchar(300) | Sí |  |  |  |
| activo | tinyint(1) | No |  | 1 |  |

### `int_caja_turno`
Turnos de caja (otro equipo).

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_turno | bigint | No | PK |  |  |
| id_sucursal | int | No |  |  |  |
| id_usuario_cajero | int | No |  |  |  |
| caja_numero | varchar(20) | No |  |  |  |
| fecha_apertura | datetime | No |  |  |  |
| fecha_cierre | datetime | Sí |  |  |  |
| estado | varchar(20) | No |  |  |  |

### `int_forma_pago`
Formas de pago (otro equipo).

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_forma_pago | int | No | PK |  |  |
| nombre | varchar(40) | No |  |  |  |
| habilitada | tinyint(1) | No |  | 1 |  |
| comision_porcentaje | decimal(5,2) | No |  | 0.00 |  |

### `int_venta`
Encabezado de venta (otro equipo). Inventario y crédito la leen.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_venta | int | No | PK |  |  |
| id_sucursal | int | No |  |  |  |
| id_turno | bigint | Sí |  |  |  |
| id_cliente | bigint | Sí |  |  |  |
| id_usuario | int | No |  |  |  |
| folio | int | No |  |  |  |
| fecha_hora | datetime | No |  |  |  |
| tipo_venta | varchar(20) | No |  |  |  |
| estado | varchar(20) | No |  |  |  |
| total | decimal(10,2) | No |  |  |  |

### `int_detalle_venta`
Líneas de venta; permiten descontar inventario.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_detalle_venta | int | No | PK |  |  |
| id_venta | int | No |  |  |  |
| id_producto | int | No |  |  |  |
| id_presentacion | bigint | Sí |  |  |  |
| cantidad | decimal(10,3) | No |  |  |  |
| precio_unitario | decimal(10,2) | No |  |  |  |
| importe | decimal(10,2) | No |  |  |  |

### `int_orden_compra`
Órdenes de compra (otro equipo); su recepción genera entradas de inventario.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_orden_compra | int | No | PK |  |  |
| id_sucursal | int | Sí |  |  |  |
| numero | int | No |  |  |  |
| id_proveedor | int | No |  |  |  |
| id_usuario | int | No |  |  |  |
| estado | varchar(20) | No |  |  |  |
| fecha_creacion | datetime | No |  |  |  |
| fecha_recepcion | datetime | Sí |  |  |  |
| total | decimal(10,2) | No |  |  |  |

### `int_detalle_orden_compra`
Líneas de la orden de compra.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_detalle_orden_compra | int | No | PK |  |  |
| id_orden_compra | int | No |  |  |  |
| id_producto | int | No |  |  |  |
| cantidad | decimal(10,3) | No |  |  |  |
| precio_compra | decimal(10,2) | No |  |  |  |
| importe | decimal(10,2) | No |  |  |  |

## Producto


### `departamento`
Departamentos de productos (jerárquicos).

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_departamento | int | No | PK |  | auto_increment |
| id_departamento_padre | int | Sí | FK → departamento.id_departamento |  |  |
| codigo | varchar(20) | No | UNIQUE |  |  |
| nombre | varchar(80) | No |  |  |  |
| descripcion | varchar(255) | Sí |  |  |  |
| margen_utilidad_sugerido | decimal(5,2) | No |  | 0.00 |  |
| color_hex | varchar(7) | Sí |  | #3B82F6 |  |
| restringir_credito | tinyint(1) | No |  | 0 |  |
| activo | tinyint(1) | No |  | 1 |  |

### `marca`
Marcas de producto.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_marca | int | No | PK |  | auto_increment |
| nombre | varchar(100) | No | UNIQUE |  |  |
| activo | tinyint(1) | No |  | 1 |  |

### `unidad_medida`
Unidades de medida (con clave SAT).

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_unidad | int | No | PK |  | auto_increment |
| clave_sat | varchar(10) | Sí |  |  |  |
| codigo | varchar(15) | No | UNIQUE |  |  |
| nombre | varchar(60) | No |  |  |  |
| permite_decimales | tinyint(1) | No |  | 0 |  |
| es_unidad_base | tinyint(1) | No |  | 1 |  |

### `lista_precio`
Listas de precio (general, mayoreo, promoción, crédito…).

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_lista_precio | int | No | PK |  | auto_increment |
| id_sucursal | int | Sí |  |  | Ref. int_sucursal |
| nombre | varchar(80) | No |  |  |  |
| tipo | enum('GENERAL','MAYOREO','ESPECIAL','PROMOCION','CREDITO') | No |  | GENERAL |  |
| prioridad | smallint | No |  | 1 |  |
| fecha_inicio | timestamp | Sí |  |  |  |
| fecha_fin | timestamp | Sí |  |  |  |
| activa | tinyint(1) | No |  | 1 |  |

### `producto`
Catálogo de productos. La existencia NO está aquí: está en inventario_stock.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_producto | int | No | PK |  | auto_increment |
| id_departamento | int | No | FK → departamento.id_departamento |  |  |
| id_marca | int | Sí | FK → marca.id_marca |  |  |
| id_unidad_venta | int | No | FK → unidad_medida.id_unidad |  |  |
| id_unidad_compra | int | No | FK → unidad_medida.id_unidad |  |  |
| codigo_barras | varchar(50) | Sí |  |  |  |
| sku | varchar(50) | No | UNIQUE |  |  |
| clave_sat | varchar(15) | Sí |  |  |  |
| nombre | varchar(180) | No |  |  |  |
| nombre_corto_ticket | varchar(40) | Sí |  |  |  |
| descripcion | varchar(150) | Sí |  |  |  |
| tipo_venta | enum('UNIDAD','GRANEL','PAQUETE','SERVICIO') | No |  | UNIDAD |  |
| precio_costo | decimal(10,2) | No |  | 0.00 |  |
| costo_promedio | decimal(12,4) | No |  | 0.0000 |  |
| porcentaje_ganancia | decimal(5,2) | No |  | 0.00 |  |
| precio_venta | decimal(10,2) | No |  | 0.00 |  |
| precio_mayoreo | decimal(10,2) | No |  | 0.00 |  |
| usa_inventario | tinyint(1) | No |  | 1 |  |
| maneja_lotes | tinyint(1) | No |  | 0 |  |
| maneja_caducidad | tinyint(1) | No |  | 0 |  |
| metodo_salida | enum('PEPS','UEPS','PROMEDIO','FEFO') | No |  | PEPS |  |
| metodo_costeo | enum('ULTIMO_COSTO','COSTO_PROMEDIO','PEPS') | No |  | COSTO_PROMEDIO |  |
| factor_conversion_compra | decimal(12,4) | No |  | 1.0000 |  |
| precio_incluye_impuestos | tinyint(1) | No |  | 1 |  |
| permite_descuento | tinyint(1) | No |  | 1 |  |
| porcentaje_descuento_max | decimal(5,2) | No |  | 0.00 |  |
| es_favorito_pos | tinyint(1) | No |  | 0 |  |
| imagen_url | varchar(500) | Sí |  |  |  |
| activo | tinyint(1) | No |  | 1 |  |
| created_at | timestamp | No |  | CURRENT_TIMESTAMP |  |
| updated_at | timestamp | No |  | CURRENT_TIMESTAMP |  on update CURRENT_TIMESTAMP |
| deleted_at | timestamp | Sí |  |  |  |

### `presentacion_producto`
Presentaciones/empaques de un producto (caja, six-pack…).

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_presentacion | bigint | No | PK |  | auto_increment |
| id_producto | int | No | FK → producto.id_producto |  |  |
| id_unidad | int | No | FK → unidad_medida.id_unidad |  |  |
| nombre | varchar(80) | No |  |  |  |
| factor_unidades_base | decimal(12,4) | No |  | 1.0000 |  |
| precio_venta | decimal(12,4) | No |  | 0.0000 |  |
| activa | tinyint(1) | No |  | 1 |  |

### `codigo_barras_producto`
Códigos de barras adicionales por producto o presentación.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_codigo_barras | bigint | No | PK |  | auto_increment |
| id_producto | int | No | FK → producto.id_producto |  |  |
| id_presentacion | bigint | Sí | FK → presentacion_producto.id_presentacion |  |  |
| codigo | varchar(60) | No | UNIQUE |  |  |
| tipo | enum('EAN13','EAN8','UPC','CODE128','INTERNO') | No |  | EAN13 |  |
| es_principal | tinyint(1) | No |  | 0 |  |
| activo | tinyint(1) | No |  | 1 |  |

### `producto_precio_escala`
Precios por volumen y lista de precio.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_precio_escala | bigint | No | PK |  | auto_increment |
| id_producto | int | No | FK → producto.id_producto |  |  |
| id_lista_precio | int | No | FK → lista_precio.id_lista_precio |  |  |
| cantidad_minima | decimal(12,3) | No |  | 1.000 |  |
| cantidad_maxima | decimal(12,3) | Sí |  |  |  |
| precio_unitario | decimal(12,4) | No |  |  |  |
| margen_porcentaje | decimal(5,2) | Sí |  |  |  |
| activo | tinyint(1) | No |  | 1 |  |

### `impuesto`
Catálogo de impuestos.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_impuesto | int | No | PK |  | auto_increment |
| codigo | varchar(15) | No | UNIQUE |  |  |
| nombre | varchar(80) | No |  |  |  |
| clave_sat | varchar(10) | Sí |  |  |  |
| tipo | enum('TRASLADO','RETENCION') | No |  | TRASLADO |  |
| base_calculo | enum('SUBTOTAL','IMPORTE_CON_IEPS','CUOTA_FIJA') | No |  | SUBTOTAL |  |
| tasa_o_cuota | decimal(10,6) | No |  | 0.160000 |  |
| activo | tinyint(1) | No |  | 1 |  |

### `producto_impuesto`
Impuestos aplicados a cada producto.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_producto_impuesto | bigint | No | PK |  | auto_increment |
| id_producto | int | No | FK → producto.id_producto |  |  |
| id_impuesto | int | No | FK → impuesto.id_impuesto |  |  |
| orden_aplicacion | smallint | No |  | 1 |  |
| aplica_en_venta | tinyint(1) | No |  | 1 |  |
| aplica_en_compra | tinyint(1) | No |  | 1 |  |

### `producto_kit_componente`
Componentes de productos tipo paquete/kit.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_kit | bigint | No | PK |  | auto_increment |
| id_producto_padre | int | No | FK → producto.id_producto |  |  |
| id_producto_componente | int | No | FK → producto.id_producto |  |  |
| cantidad_componente | decimal(12,3) | No |  | 1.000 |  |
| descontar_inventario_componente | tinyint(1) | No |  | 1 |  |

### `historial_precio_costo`
Bitácora de cambios de costo y precio.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_historial_precio | bigint | No | PK |  | auto_increment |
| id_producto | int | No | FK → producto.id_producto |  |  |
| id_usuario | int | No |  |  | Ref. int_usuario |
| costo_anterior | decimal(12,4) | No |  |  |  |
| costo_nuevo | decimal(12,4) | No |  |  |  |
| precio_anterior | decimal(12,4) | No |  |  |  |
| precio_nuevo | decimal(12,4) | No |  |  |  |
| motivo | varchar(200) | Sí |  |  |  |
| fecha_cambio | timestamp | No |  | CURRENT_TIMESTAMP |  |

### `proveedor`
Proveedores.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_proveedor | int | No | PK |  | auto_increment |
| codigo | varchar(30) | No | UNIQUE |  |  |
| nombre | varchar(120) | No |  |  |  |
| razon_social | varchar(150) | Sí |  |  |  |
| rfc | varchar(20) | Sí |  |  |  |
| representante | varchar(100) | Sí |  |  |  |
| telefonos | varchar(100) | Sí |  |  |  |
| correos | varchar(150) | Sí |  |  |  |
| pagina_web | varchar(150) | Sí |  |  |  |
| comentarios | text | Sí |  |  |  |
| dias_credito | smallint | No |  | 0 |  |
| activo | tinyint(1) | No |  | 1 |  |

### `producto_proveedor`
Relación producto–proveedor con último costo y tiempo de entrega.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_producto | int | No | PK, FK → producto.id_producto |  |  |
| id_proveedor | int | No | PK, FK → proveedor.id_proveedor |  |  |
| codigo_proveedor | varchar(50) | Sí |  |  |  |
| ultimo_costo | decimal(12,4) | No |  | 0.0000 |  |
| tiempo_entrega_dias | smallint | No |  | 1 |  |
| es_principal | tinyint(1) | No |  | 0 |  |
| fecha_ultima_compra | date | Sí |  |  |  |

### `cliente_lista_precio`
Lista de precio asignada a un cliente (id_cliente es referencia a int_cliente).

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_cliente | bigint | No | PK |  | Ref. int_cliente |
| id_lista_precio | int | No | FK → lista_precio.id_lista_precio |  |  |

## Inventario


### `almacen`
Almacenes por sucursal.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_almacen | int | No | PK |  | auto_increment |
| id_sucursal | int | No |  |  | Ref. int_sucursal |
| codigo | varchar(20) | No | UNIQUE |  |  |
| nombre | varchar(100) | No |  |  |  |
| permite_venta_pos | tinyint(1) | No |  | 1 |  |
| activo | tinyint(1) | No |  | 1 |  |

### `inventario_stock`
Existencia, mínimo, máximo y costo promedio por producto y almacén (fuente única de existencia).

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_inventario_stock | bigint | No | PK |  | auto_increment |
| id_producto | int | No | FK → producto.id_producto |  |  |
| id_almacen | int | No | FK → almacen.id_almacen |  |  |
| cantidad_existencia | decimal(12,3) | No |  | 0.000 |  |
| minimo | decimal(12,3) | No |  | 0.000 |  |
| maximo | decimal(12,3) | No |  | 0.000 |  |
| costo_promedio | decimal(12,4) | No |  | 0.0000 |  |
| fecha_ultimo_movimiento | timestamp | Sí |  |  |  |

### `lote_inventario`
Lotes con caducidad y costo para métodos PEPS/FEFO.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_lote | bigint | No | PK |  | auto_increment |
| id_inventario_stock | bigint | No | FK → inventario_stock.id_inventario_stock |  |  |
| id_producto | int | No | FK → producto.id_producto |  |  |
| id_almacen | int | No | FK → almacen.id_almacen |  |  |
| id_proveedor | int | Sí | FK → proveedor.id_proveedor |  |  |
| codigo | varchar(60) | No |  |  |  |
| fecha_ingreso | date | No |  |  |  |
| fecha_caducidad | date | Sí |  |  |  |
| cantidad_inicial | decimal(12,3) | No |  |  |  |
| cantidad_actual | decimal(12,3) | No |  |  |  |
| costo_unitario | decimal(12,4) | No |  | 0.0000 |  |
| estado | enum('ACTIVO','AGOTADO','CADUCADO','BLOQUEADO') | No |  | ACTIVO |  |

### `movimiento_inventario`
Kardex: toda entrada/salida de inventario.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_movimiento | bigint | No | PK |  | auto_increment |
| id_inventario_stock | bigint | No | FK → inventario_stock.id_inventario_stock |  |  |
| id_producto | int | No | FK → producto.id_producto |  |  |
| id_almacen | int | No | FK → almacen.id_almacen |  |  |
| id_lote | bigint | Sí | FK → lote_inventario.id_lote |  |  |
| id_usuario | int | No |  |  | Ref. int_usuario |
| tipo | enum('ENTRADA_COMPRA','SALIDA_VENTA','AJUSTE_ENTRADA','AJUSTE_SALIDA','MERMA','TRASPASO_ENTRADA','TRASPASO_SALIDA','CONTEO_FISICO') | No |  |  |  |
| naturaleza | enum('ENTRADA','SALIDA') | No |  |  |  |
| cantidad | decimal(12,3) | No |  |  |  |
| existencia_anterior | decimal(12,3) | No |  |  |  |
| existencia_posterior | decimal(12,3) | No |  |  |  |
| costo_unitario | decimal(12,4) | No |  | 0.0000 |  |
| motivo | varchar(255) | Sí |  |  |  |
| referencia_tipo | varchar(40) | Sí |  |  |  |
| referencia_id | bigint | Sí |  |  |  |
| fecha | timestamp | No |  | CURRENT_TIMESTAMP |  |

### `alerta_inventario`
Alertas de stock mínimo y caducidad.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_alerta | bigint | No | PK |  | auto_increment |
| id_inventario_stock | bigint | No | FK → inventario_stock.id_inventario_stock |  |  |
| id_lote | bigint | Sí | FK → lote_inventario.id_lote |  |  |
| tipo | enum('STOCK_MINIMO','PROXIMO_CADUCAR','LOTE_CADUCADO') | No |  |  |  |
| mensaje | varchar(255) | No |  |  |  |
| atendida | tinyint(1) | No |  | 0 |  |
| fecha_generacion | timestamp | No |  | CURRENT_TIMESTAMP |  |

### `ajuste_merma_inventario`
Ajustes manuales y mermas con autorización.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_ajuste | bigint | No | PK |  | auto_increment |
| id_almacen | int | No | FK → almacen.id_almacen |  |  |
| id_usuario_solicita | int | No |  |  | Ref. int_usuario |
| id_usuario_autoriza | int | Sí |  |  | Ref. int_usuario |
| folio | varchar(30) | No | UNIQUE |  |  |
| tipo | enum('ENTRADA_MANUAL','SALIDA_MANUAL','MERMA') | No |  |  |  |
| motivo | varchar(255) | No |  |  |  |
| estado | enum('PENDIENTE','AUTORIZADO','CANCELADO') | No |  | PENDIENTE |  |
| fecha_creacion | timestamp | No |  | CURRENT_TIMESTAMP |  |

### `detalle_ajuste_merma`
Líneas de ajuste/merma.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_detalle_ajuste | bigint | No | PK |  | auto_increment |
| id_ajuste | bigint | No | FK → ajuste_merma_inventario.id_ajuste |  |  |
| id_producto | int | No | FK → producto.id_producto |  |  |
| id_lote | bigint | Sí | FK → lote_inventario.id_lote |  |  |
| cantidad | decimal(12,3) | No |  |  |  |
| costo_unitario | decimal(12,4) | No |  | 0.0000 |  |

### `traspaso_almacen`
Traspasos entre almacenes.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_traspaso | bigint | No | PK |  | auto_increment |
| id_almacen_origen | int | No | FK → almacen.id_almacen |  |  |
| id_almacen_destino | int | No | FK → almacen.id_almacen |  |  |
| id_usuario_envia | int | No |  |  | Ref. int_usuario |
| id_usuario_recibe | int | Sí |  |  | Ref. int_usuario |
| folio | varchar(30) | No | UNIQUE |  |  |
| estado | enum('EN_TRANSITO','RECIBIDO','CANCELADO') | No |  | EN_TRANSITO |  |
| fecha_envio | timestamp | No |  | CURRENT_TIMESTAMP |  |
| fecha_recepcion | timestamp | Sí |  |  |  |

### `detalle_traspaso`
Líneas del traspaso.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_detalle_traspaso | bigint | No | PK |  | auto_increment |
| id_traspaso | bigint | No | FK → traspaso_almacen.id_traspaso |  |  |
| id_producto | int | No | FK → producto.id_producto |  |  |
| id_lote_origen | bigint | Sí | FK → lote_inventario.id_lote |  |  |
| cantidad_enviada | decimal(12,3) | No |  |  |  |
| cantidad_recibida | decimal(12,3) | Sí |  |  |  |

### `conteo_fisico`
Conteos físicos de inventario.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_conteo | bigint | No | PK |  | auto_increment |
| id_almacen | int | No | FK → almacen.id_almacen |  |  |
| id_usuario_responsable | int | No |  |  | Ref. int_usuario |
| folio | varchar(30) | No | UNIQUE |  |  |
| estado | enum('ABIERTO','CERRADO','CANCELADO') | No |  | ABIERTO |  |
| fecha_inicio | timestamp | No |  | CURRENT_TIMESTAMP |  |
| fecha_cierre | timestamp | Sí |  |  |  |

### `detalle_conteo_fisico`
Diferencias por producto en el conteo.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_detalle_conteo | bigint | No | PK |  | auto_increment |
| id_conteo | bigint | No | FK → conteo_fisico.id_conteo |  |  |
| id_producto | int | No | FK → producto.id_producto |  |  |
| id_lote | bigint | Sí | FK → lote_inventario.id_lote |  |  |
| existencia_teorica | decimal(12,3) | No |  |  |  |
| existencia_contada | decimal(12,3) | No |  |  |  |
| diferencia | decimal(12,3) | No |  |  |  |

## Crédito


### `politica_credito`
Políticas de crédito (plazos, mora, enganche).

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_politica | int | No | PK |  | auto_increment |
| nombre | varchar(80) | No | UNIQUE |  |  |
| dias_plazo_defecto | smallint | No |  | 30 |  |
| dias_gracia_mora | smallint | No |  | 3 |  |
| tasa_interes_mora_diaria | decimal(6,4) | No |  | 0.0000 |  |
| porcentaje_enganche_minimo | decimal(5,2) | No |  | 0.00 |  |
| bloquear_si_tiene_vencidos | tinyint(1) | No |  | 1 |  |
| activa | tinyint(1) | No |  | 1 |  |

### `cuenta_credito`
Cuenta de crédito de un cliente.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_cuenta_credito | bigint | No | PK |  | auto_increment |
| id_cliente | bigint | No | UNIQUE |  |  |
| id_politica | int | No | FK → politica_credito.id_politica |  |  |
| id_usuario_aprueba | int | No |  |  |  |
| numero_cuenta | varchar(30) | No | UNIQUE |  |  |
| limite | decimal(12,2) | No |  | 0.00 |  |
| saldo_deudor | decimal(12,2) | No |  | 0.00 |  |
| saldo_intereses_mora | decimal(12,2) | No |  | 0.00 |  |
| credito_disponible | decimal(12,2) | No |  | 0.00 |  |
| dias_plazo | smallint | No |  | 30 |  |
| estado | enum('ACTIVA','SUSPENDIDA','BLOQUEADA','CANCELADA') | No |  | ACTIVA |  |
| permite_sobregiro | tinyint(1) | No |  | 0 |  |
| monto_sobregiro_max | decimal(12,2) | No |  | 0.00 |  |
| fecha_apertura | date | No |  |  |  |
| fecha_ultimo_cargo | timestamp | Sí |  |  |  |
| fecha_ultimo_pago | date | Sí |  |  |  |
| version_concurrencia | int | No |  | 1 |  |

### `cargo_credito`
Cargos a crédito originados por ventas.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_cargo | bigint | No | PK |  | auto_increment |
| id_cuenta_credito | bigint | No | FK → cuenta_credito.id_cuenta_credito |  |  |
| id_venta | int | No | UNIQUE |  |  |
| id_sucursal | int | No |  |  |  |
| id_usuario_cajero | int | No |  |  |  |
| folio_nota | varchar(30) | No | UNIQUE |  |  |
| monto_original | decimal(12,2) | No |  |  |  |
| enganche_pagado | decimal(12,2) | No |  | 0.00 |  |
| monto_financiado | decimal(12,2) | No |  |  |  |
| saldo_capital_pendiente | decimal(12,2) | No |  |  |  |
| saldo_mora_pendiente | decimal(12,2) | No |  | 0.00 |  |
| fecha_emision | timestamp | No |  | CURRENT_TIMESTAMP |  |
| fecha_vencimiento | date | No |  |  |  |
| dias_atraso | int | No |  | 0 |  |
| estado | enum('PENDIENTE','PARCIAL','PAGADO','VENCIDO','CANCELADO') | No |  | PENDIENTE |  |

### `abono_credito`
Abonos/pagos recibidos.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_abono | bigint | No | PK |  | auto_increment |
| id_cuenta_credito | bigint | No | FK → cuenta_credito.id_cuenta_credito |  |  |
| id_turno | bigint | No |  |  |  |
| id_usuario_cajero | int | No |  |  |  |
| id_forma_pago | int | No |  |  |  |
| folio_recibo | varchar(30) | No | UNIQUE |  |  |
| monto_total | decimal(12,2) | No |  |  |  |
| referencia_bancaria | varchar(80) | Sí |  |  |  |
| saldo_deudor_anterior | decimal(12,2) | No |  |  |  |
| saldo_deudor_nuevo | decimal(12,2) | No |  |  |  |
| estado | enum('APLICADO','CANCELADO') | No |  | APLICADO |  |
| motivo_cancelacion | varchar(250) | Sí |  |  |  |
| fecha_hora | timestamp | No |  | CURRENT_TIMESTAMP |  |

### `aplicacion_abono`
Aplicación de un abono a cargos (capital y mora).

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_aplicacion | bigint | No | PK |  | auto_increment |
| id_abono | bigint | No | FK → abono_credito.id_abono |  |  |
| id_cargo | bigint | No | FK → cargo_credito.id_cargo |  |  |
| monto_a_capital | decimal(12,2) | No |  | 0.00 |  |
| monto_a_mora | decimal(12,2) | No |  | 0.00 |  |
| monto_total_aplicado | decimal(12,2) | No |  |  |  |
| fecha_aplicacion | timestamp | No |  | CURRENT_TIMESTAMP |  |

### `interes_moratorio`
Intereses moratorios calculados.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_interes | bigint | No | PK |  | auto_increment |
| id_cargo | bigint | No | FK → cargo_credito.id_cargo |  |  |
| id_usuario_condona | int | Sí |  |  |  |
| fecha_calculo | date | No |  |  |  |
| base_calculo | decimal(12,2) | No |  |  |  |
| tasa_aplicada | decimal(6,4) | No |  |  |  |
| monto_generado | decimal(12,2) | No |  |  |  |
| condonado | tinyint(1) | No |  | 0 |  |
| motivo_condonacion | varchar(200) | Sí |  |  |  |

### `historial_credito`
Historial de cambios de límite/estado.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_historial_credito | bigint | No | PK |  | auto_increment |
| id_cuenta_credito | bigint | No | FK → cuenta_credito.id_cuenta_credito |  |  |
| id_usuario_autoriza | int | No |  |  |  |
| tipo_evento | enum('APERTURA','AUMENTO_LIMITE','REDUCCION_LIMITE','CAMBIO_ESTADO','BLOQUEO','DESBLOQUEO') | No |  |  |  |
| limite_anterior | decimal(12,2) | Sí |  |  |  |
| limite_nuevo | decimal(12,2) | Sí |  |  |  |
| estado_anterior | enum('ACTIVA','SUSPENDIDA','BLOQUEADA','CANCELADA') | Sí |  |  |  |
| estado_nuevo | enum('ACTIVA','SUSPENDIDA','BLOQUEADA','CANCELADA') | Sí |  |  |  |
| motivo | varchar(250) | No |  |  |  |
| fecha_evento | timestamp | No |  | CURRENT_TIMESTAMP |  |

### `gestion_cobranza`
Gestiones de cobranza.

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_gestion | bigint | No | PK |  | auto_increment |
| id_cuenta_credito | bigint | No | FK → cuenta_credito.id_cuenta_credito |  |  |
| id_usuario_gestor | int | No |  |  |  |
| canal | enum('LLAMADA','WHATSAPP','SMS','EMAIL','VISITA') | No |  | LLAMADA |  |
| resultado | enum('CONTACTADO_PROMESA','CONTACTADO_SIN_ACUERDO','NO_CONTESTA','NUMERO_EQUIVOCADO','PAGO_REALIZADO') | No |  |  |  |
| fecha_gestion | timestamp | No |  | CURRENT_TIMESTAMP |  |
| fecha_promesa_pago | date | Sí |  |  |  |
| monto_prometido | decimal(12,2) | Sí |  |  |  |
| observaciones | varchar(400) | Sí |  |  |  |

### `perfil_credito_cliente`
Datos de crédito del cliente (aval, score).

| Columna | Tipo | Nulo | Clave / Referencia | Default | Notas |
|---|---|---|---|---|---|
| id_cliente | bigint | No | PK |  | Ref. int_cliente |
| telefono_secundario | varchar(20) | Sí |  |  |  |
| referencia_aval_nombre | varchar(140) | Sí |  |  |  |
| referencia_aval_telefono | varchar(20) | Sí |  |  |  |
| score_comportamiento | smallint | No |  | 100 |  |
