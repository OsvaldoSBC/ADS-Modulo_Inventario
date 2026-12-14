-- Datos de prueba de las tablas int_* (solo desarrollo).
SET NAMES utf8mb4;
INSERT INTO int_sucursal VALUES
 (1,'MATRIZ','Sucursal Matriz',1,1),
 (2,'SUC02','Sucursal Norte',0,1);

INSERT INTO int_usuario VALUES
 (1,1,'Administrador','admin','ADMIN',1),
 (2,1,'Ana Almacenista','ana','ALMACENISTA',1),
 (3,1,'Carlos Cajero','carlos','CAJERO',1);

INSERT INTO int_cliente VALUES
 (1,'CLI-0001','Público en general',NULL,NULL,NULL,NULL,1),
 (2,'CLI-0002','María López','LOPM800101ABC','5551234567','maria@example.com','Calle 1 #10',1);

INSERT INTO int_caja_turno VALUES
 (1,1,3,'CAJA-1','2026-01-05 08:00:00',NULL,'ABIERTA');

INSERT INTO int_forma_pago VALUES
 (1,'Efectivo',1,0.00),
 (2,'Tarjeta',1,3.50),
 (3,'Crédito',1,0.00);

INSERT INTO int_venta VALUES
 (1,1,1,1,3,1001,'2026-01-05 09:15:00','CONTADO','COMPLETADA',45.00),
 (2,1,1,2,3,1002,'2026-01-05 10:30:00','CREDITO','COMPLETADA',90.00);

INSERT INTO int_detalle_venta VALUES
 (1,1,1,NULL,3.000,15.00,45.00),
 (2,2,2,NULL,5.000,18.00,90.00);

INSERT INTO int_orden_compra VALUES
 (1,1,1,1,2,'RECIBIDA','2026-01-02 09:00:00','2026-01-03 12:00:00',1100.00);

INSERT INTO int_detalle_orden_compra VALUES
 (1,1,1,50.000,10.00,500.00),
 (2,1,2,40.000,15.00,600.00);
