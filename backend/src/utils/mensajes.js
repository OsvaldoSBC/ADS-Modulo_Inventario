export const MENSAJES = {
  msj1: 'Movimiento de inventario registrado correctamente en la bitácora.',
  msj2: 'Faltan campos obligatorios por llenar o contienen valores inválidos. Verifique los campos marcados en rojo.',
  msj3: 'Stock insuficiente en el almacén seleccionado para realizar esta operación.',
  msj4: 'El producto ha alcanzado o descendido de su nivel de stock mínimo; se sugiere reabastecer.',
  msj5: 'Existen lotes próximos a caducar en menos de 30 días.',
  msj6: 'Operación bloqueada: las existencias o la fecha ingresada corresponden a un lote caducado.',
  msj7: 'Este producto no tiene habilitado el control de inventario.',
  msj8: 'Entrada de stock y lote registrada con éxito en el almacén seleccionado.',
  msj9: 'No se encontraron registros ni movimientos para los criterios o periodo seleccionado.',
  msj10: 'Permisos insuficientes: esta operación requiere autorización de Administrador o Empleado de confianza.',
  msj11: 'Producto registrado correctamente en el catálogo y sincronizado con el Módulo de Inventario.',
  msj12: 'Producto actualizado correctamente y cambio registrado en el historial inmutable de precios.',
  msj13: 'Error de registro: el código de barras principal o alterno ya se encuentra asignado a otro artículo activo.',
  msj14: "Debe seleccionar un departamento válido o la categoría '- Sin Departamento -' para continuar.",
  msj15: 'El precio de venta, mayoreo o promoción es inferior al precio de costo; se requiere autorización de Administrador para continuar.',
  msj16: 'Existen productos con descripción similar en el catálogo; verifique antes de guardar para evitar duplicados.',
  msj17: 'El producto cuenta con historial de ventas o movimientos en Kardex; no puede eliminarse físicamente, solo puede marcarse como Inactivo.',
  msj18: 'Operación realizada correctamente en el catálogo de productos.',
  msj19: 'El archivo seleccionado no cumple con el formato o estructura de columnas de la plantilla, o el rango de fechas ingresado es inválido.',
};

export function msj(clave, detalle = '') {
  const base = MENSAJES[clave] || '';
  if (!base) return detalle || clave;
  const msg = `${clave}: ${base}`;
  return detalle ? `${msg} (${detalle})` : msg;
}
