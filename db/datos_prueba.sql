-- Datos de prueba de producto e inventario (solo desarrollo).
-- Los ids deben coincidir con db/integracion/02_int_datos_prueba.sql.
SET NAMES utf8mb4;
INSERT INTO unidad_medida (id_unidad, clave_sat, codigo, nombre, permite_decimales) VALUES
 (1,'H87','PZA','Pieza',0),
 (2,'KGM','KG','Kilogramo',1);

INSERT INTO departamento (id_departamento, codigo, nombre) VALUES
 (1,'ABR','Abarrotes'),
 (2,'LAC','Lácteos');

INSERT INTO marca (id_marca, nombre) VALUES (1,'Genérica'),(2,'La Granja');

INSERT INTO proveedor (id_proveedor, codigo, nombre, razon_social, dias_credito) VALUES
 (1,'PRV-001','Distribuidora Central','Distribuidora Central SA de CV',15);

INSERT INTO producto (id_producto, id_departamento, id_marca, id_unidad_venta, id_unidad_compra,
                      codigo_barras, sku, nombre, precio_costo, precio_venta, precio_mayoreo) VALUES
 (1,1,1,1,1,'7501000000011','ARR-001','Arroz 1 kg',10.00,15.00,13.50),
 (2,2,2,1,1,'7501000000028','LEC-001','Leche entera 1 L',15.00,18.00,17.00);

INSERT INTO producto_proveedor (id_producto, id_proveedor, ultimo_costo, es_principal) VALUES
 (1,1,10.00,1),(2,1,15.00,1);

INSERT INTO almacen (id_almacen, id_sucursal, codigo, nombre) VALUES
 (1,1,'ALM-MAT','Almacén Matriz');

INSERT INTO inventario_stock (id_inventario_stock, id_producto, id_almacen, cantidad_existencia, minimo, maximo, costo_promedio) VALUES
 (1,1,1,47.000,10.000,100.000,10.0000),
 (2,2,1,35.000,10.000,80.000,15.0000);

INSERT INTO movimiento_inventario (id_inventario_stock, id_producto, id_almacen, id_usuario, tipo, naturaleza,
                                   cantidad, existencia_anterior, existencia_posterior, costo_unitario,
                                   referencia_tipo, referencia_id) VALUES
 (1,1,1,2,'ENTRADA_COMPRA','ENTRADA',50.000,0.000,50.000,10.0000,'ORDEN_COMPRA',1),
 (1,1,1,3,'SALIDA_VENTA','SALIDA',3.000,50.000,47.000,10.0000,'VENTA',1);
