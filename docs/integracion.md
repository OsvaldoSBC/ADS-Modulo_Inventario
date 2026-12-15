# Módulo de integración (`int_*`) — Esquema v2.3

Nuestros módulos (**producto, inventario, crédito**) se basan en `00_ABARROTEC_UNIFICADO_v2.3.sql`, pero para no acoplarnos a los esquemas de otros equipos **solo leemos el núcleo transversal a través de las tablas `int_*`** (`db/integracion/`).

## Reglas
1. Ninguna tabla propia tiene `FOREIGN KEY` hacia `int_*` (una vista no admite FK). Las columnas llevan el comentario `Ref. int_…`.
   La integridad se verifica con `db/integracion/verificar_integridad.sql` (todo debe dar `0`) y en el backend.
2. Los **tipos de clave** son el contrato estable. No cambiarlos sin avisar al equipo.
3. Los `ENUM` externos se exponen como `VARCHAR` para no acoplarse a sus valores.
4. En el backend (Express), **solo** `backend/src/modules/integration/` consulta directamente tablas `int_*` para listados/validaciones.

## Contrato (`int_*`)
| Tabla | Clave | Columnas principales |
|---|---|---|
| `int_sucursal` | `id_sucursal INT` | codigo, nombre, es_matriz, activa |
| `int_usuario` | `id_usuario INT` | id_sucursal_principal, nombre_completo, username, rol, activo |
| `int_usuario_auth` | `id_usuario INT` | contrasena_hash, pin_autorizacion_hash (auxiliar local para RBAC `RNF2` / `msj22`) |
| `int_caja_turno` | `id_turno BIGINT` | id_sucursal, id_usuario_empleado, caja_numero, fondo_inicial, efectivo_esperado, total_ventas_credito, fecha_apertura, fecha_cierre, estado |
| `int_forma_pago` | `id_forma_pago INT` | codigo, nombre, afecta_efectivo_caja, requiere_referencia, comision_porcentaje, habilitada |
| `int_cliente` | `id_cliente BIGINT` | codigo, tipo, nombre_completo, rfc, telefono_principal, email, direccion_completa, activo |
| `int_venta` | `id_venta BIGINT` | id_sucursal, id_almacen, id_turno, id_cliente, id_usuario_empleado, folio, fecha_hora, tipo_venta, estado, estado_entrega, subtotal, impuestos, total, es_credito |
| `int_detalle_venta` | `id_detalle_venta BIGINT` | id_venta, id_producto, cantidad, precio_unitario, costo_unitario, impuesto_importe, importe, es_promocion |

## Triggers de inmutabilidad incluidos (v2.3)
- `movimiento_inventario`: `trg_mov_inv_no_update`, `trg_mov_inv_no_delete` (Kardex inmutable, MI-RN1).
- `lote_inventario`: `trg_lote_no_caducado_insert` (prohíbe ingresar lotes ya caducados, MI-RN7).
- `historial_precio_costo`: `trg_hpc_no_update`, `trg_hpc_no_delete` (MP-RN23).
- `departamento`: `trg_depto_default_no_delete` (protege `- Sin Departamento -`, MP-RN19).
- `historial_credito`: `trg_hc_no_update`, `trg_hc_no_delete` (MC-RN12).
- `abono_credito`: `trg_abono_no_alter_montos`, `trg_abono_no_delete` (MC-RN12).

## Cuando se conozca el esquema real de otro equipo
Reemplaza la tabla stub por una vista con las mismas columnas y tipos:
```sql
DROP TABLE int_usuario;
CREATE VIEW int_usuario AS
  SELECT u.id AS id_usuario, u.sucursal_id AS id_sucursal_principal,
         u.nombre AS nombre_completo, u.login AS username,
         u.perfil AS rol, u.activo
  FROM otra_base.usuarios u;
```
Si el otro equipo solo entrega API o exportaciones, se mantiene la tabla y se sincroniza desde un proceso externo.

## Integración en la interfaz gráfica (barra superior estilo Eleventa)
- **Acoplar otro módulo dentro de esta interfaz:** registrar su componente React en `frontend/src/modulesRegistry.js` (slots `ventas`, `productos`, `credito`) o definir su URL en `VITE_MODULE_<ID>_URL` / desde la vista del módulo en la barra superior (`F1`–`F6`).
- **Incrustar Inventario en otra interfaz:** importar `<InventarioModule embedded />` desde `frontend/src/InventarioModule.jsx`; incluye subnavegación propia sin duplicar header ni sidebar.
- **Vista rápida sin servidor:** abrir `docs/vista_rapida_inventario.html` directamente en cualquier navegador.

