# ADS – Módulos Producto, Inventario y Crédito

Aplicación web local (React 18 · Node 24 + Express 5 · MySQL 8.0.46).

## Base de datos (`db/`)
```
db/
  integracion/   int_* (stubs + datos de prueba) y verificar_integridad.sql
  producto/      01_producto.sql
  inventario/    01_inventario.sql
  credito/       01_credito.sql   (esquema solamente; no se programa)
  datos_prueba.sql
  instalar.sh    crea la base y carga todo
  generar_diccionario.py
```
Instalar (MySQL 8 corriendo): `db/instalar.sh --con-datos-prueba`
(variables: `DB_HOST DB_PORT DB_USER DB_PASS DB_NAME`).

Documentación: `docs/integracion.md` (contrato con otros equipos) y
`docs/diccionarios/inventario_producto_credito_diccionario_datos.md`.

> Los archivos SQL de la raíz (`producto.sql`, `inventario.sql`, `credito.sql`) son los originales; la versión vigente es la de `db/`.
