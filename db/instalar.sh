#!/usr/bin/env bash
# Instala la base en un MySQL 8 ya corriendo.
# Uso: DB_HOST=127.0.0.1 DB_USER=root DB_PASS=root DB_NAME=abarrotec_inventario ./instalar.sh [--con-datos-prueba]
set -euo pipefail
cd "$(dirname "$0")"
DB_HOST=${DB_HOST:-127.0.0.1}; DB_PORT=${DB_PORT:-3306}
DB_USER=${DB_USER:-root}; DB_PASS=${DB_PASS:-root}
DB_NAME=${DB_NAME:-abarrotec_inventario}
M=(mysql -h"$DB_HOST" -P"$DB_PORT" -u"$DB_USER" -p"$DB_PASS")

"${M[@]}" -e "DROP DATABASE IF EXISTS \`$DB_NAME\`; CREATE DATABASE \`$DB_NAME\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
for f in integracion/01_int_tablas.sql producto/01_producto.sql inventario/01_inventario.sql credito/01_credito.sql; do
  echo "-> $f"; "${M[@]}" "$DB_NAME" < "$f"
done
if [[ "${1:-}" == "--con-datos-prueba" ]]; then
  for f in integracion/02_int_datos_prueba.sql datos_prueba.sql; do
    echo "-> $f"; "${M[@]}" "$DB_NAME" < "$f"
  done
  echo "-> verificar_integridad.sql (todo debe ser 0)"; "${M[@]}" "$DB_NAME" < integracion/verificar_integridad.sql
fi
echo "Listo: $DB_NAME"
