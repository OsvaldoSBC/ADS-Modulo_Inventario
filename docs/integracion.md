# Módulo de integración (`int_*`)

Nuestros módulos (**producto, inventario, crédito**) dependen de datos que pertenecen a otros equipos
(usuarios, sucursales, clientes, ventas, compras, caja). Para no acoplarnos a sus esquemas, **solo leemos
esos datos a través de las tablas `int_*`** (`db/integracion/`). Si otro equipo cambia algo, solo se modifica este módulo.

## Reglas
1. Ninguna tabla propia tiene `FOREIGN KEY` hacia `int_*` (una vista no admite FK). Las columnas lo indican con el comentario `Ref. int_…`.
   La integridad se revisa con `db/integracion/verificar_integridad.sql` (todo debe dar 0) y en el backend.
2. Los **tipos de las claves son el contrato** (abajo). No cambiarlos sin avisar al equipo.
3. Los ENUM ajenos se exponen como `VARCHAR` para no acoplarse a sus valores.
4. El backend (Express) debe leer estos datos solo desde un módulo `integration/`.

## Contrato (lo mínimo que necesitamos)
| Tabla | Clave | Columnas |
|---|---|---|
| `int_sucursal` | `id_sucursal INT` | codigo, nombre, es_matriz, activa |
| `int_usuario` | `id_usuario INT` | id_sucursal_principal, nombre, usuario, rol, activo |
| `int_cliente` | `id_cliente BIGINT` | codigo, nombre_completo, rfc, telefono, email, direccion, activo |
| `int_caja_turno` | `id_turno BIGINT` | id_sucursal, id_usuario_cajero, caja_numero, fecha_apertura, fecha_cierre, estado |
| `int_forma_pago` | `id_forma_pago INT` | nombre, habilitada, comision_porcentaje |
| `int_venta` | `id_venta INT` | id_sucursal, id_turno, id_cliente, id_usuario, folio, fecha_hora, tipo_venta, estado, total |
| `int_detalle_venta` | `id_detalle_venta INT` | id_venta, id_producto, id_presentacion, cantidad, precio_unitario, importe |
| `int_orden_compra` | `id_orden_compra INT` | id_sucursal, numero, id_proveedor, id_usuario, estado, fecha_creacion, fecha_recepcion, total |
| `int_detalle_orden_compra` | `id_detalle_orden_compra INT` | id_orden_compra, id_producto, cantidad, precio_compra, importe |

Valores esperados: `tipo_venta` = CONTADO/CREDITO/APARTADO · `estado` de venta = COMPLETADA/PENDIENTE/CANCELADA ·
`estado` de orden = BORRADOR/ENVIADA/RECIBIDA/CANCELADA. Si el otro equipo usa otros valores, se traducen en la vista con `CASE`.

`id_producto`, `id_presentacion` e `id_proveedor` dentro de `int_*` apuntan a **nuestras** tablas (`producto`, `presentacion_producto`, `proveedor`).

## Qué cambió de las tablas originales
- `sucursal`, `usuario`, `cliente`, `venta`, `detalle_venta`, `orden_compra`, `caja_turno`, `forma_pago` ya no existen como tablas propias: son `int_*`.
- `usuario` ya no guarda contraseñas ni PIN: la autenticación no es de este módulo.
- `cliente` se divide: lo básico viene de `int_cliente`; la lista de precio queda en `cliente_lista_precio` (producto) y aval/score en `perfil_credito_cliente` (crédito).
- `producto` ya no tiene `existencia/minimo/maximo`: son de `inventario_stock` (por almacén).
- Una sola convención: `id_<tabla>`, `snake_case` (inventario venía con prefijos `pro_`, `alm_`, etc.).

## Cuando se conozca el esquema real de otro equipo
Reemplazar la tabla por una vista con las mismas columnas y tipos, por ejemplo:
```sql
DROP TABLE int_usuario;
CREATE VIEW int_usuario AS
  SELECT u.id AS id_usuario, u.sucursal_id AS id_sucursal_principal, u.nombre,
         u.login AS usuario, u.perfil AS rol, u.activo
  FROM otra_base.usuarios u;
```
Si solo entregan datos por API o archivo, se mantiene la tabla y se llena con una sincronización.
