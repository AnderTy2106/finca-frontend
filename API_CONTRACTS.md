# Contratos REST API - Backend Spring Boot (Puerto 8080)

Todos los endpoints excepto `/api/auth/login` requieren header: `Authorization: Bearer <token>`.
Formato de error estándar: `{ timestamp, status, error, message, path, fieldErrors? }`.

## 1. Autenticación
- `POST /api/auth/login`
  - Body: `{ username, password }` (Demo: `admin`/`Admin314*` ADMINISTRADOR, `operador`/`Oper314*` OPERADOR, `consultor`/`Cons314*` CONSULTOR)
  - Response: `{ token, id, username, nombreCompleto, rol }`
- `GET /api/auth/me` -> `{ id, username, nombreCompleto, rol }`

## 2. Dashboard
- `GET /api/dashboard`
  - Response: `{ totalLitrosBodega, litrosPorMarca: Record<string, number>, insumosPorCategoria: Record<string, number>, insumosCriticos, movimientosRegistrados, pedidosReservados }`

## 3. Productos Líquidos (Tanques)
- `GET /api/tanques` -> `TanqueDTO[]`
  - `TanqueDTO`: `{ id, codigo, productoLiquidoId, marca, variedad, tipoProducto, capacidadMaxLitros, volumenActualLitros, capacidadDisponibleLitros, volumenReservadoVariedad, fechaLlenado, estado }`
- `POST /api/tanques/movimiento`
  - Body: `{ tanqueId, tipoOperacion: "LLENADO"|"DRENADO"|"AJUSTE"|"MERMA", cantidadLitros, motivo, observaciones?, fechaCliente?, clientUuid? }`
  - Response: `TanqueDTO`
- `POST /api/tanques/trasiego`
  - Body: `{ tanqueOrigenId, tanqueDestinoId, cantidadLitros, observaciones?, fechaCliente?, clientUuid? }`
  - Response: `TanqueDTO[]` (origen y destino actualizados)

## 4. Insumos Secos y Alertas
- `GET /api/insumos` (opcional `?categoria=ENVASES|OBTURADORES|CAJAS|PRECINTOS|ETIQUETAS`) -> `InsumoSecoDTO[]`
  - `InsumoSecoDTO`: `{ id, sku, nombre, categoria, stockActual, stockReservado, stockDisponible, stockMinimo, critico, estado: "CRITICO"|"OPTIMO" }`
- `GET /api/insumos/alertas` -> `InsumoSecoDTO[]`
- `PATCH /api/insumos/{id}/umbral` (solo `ADMINISTRADOR`)
  - Body: `{ stockMinimo }` -> Response: `InsumoSecoDTO`
- `POST /api/insumos/movimiento`
  - Body: `{ insumoSecoId, tipoOperacion: "ENTRADA"|"SALIDA"|"AJUSTE"|"MERMA", cantidad, motivo, observaciones?, fechaCliente?, clientUuid? }`
  - Response: `InsumoSecoDTO`

## 5. Pedidos de Producción y Calculadora
- `GET /api/pedidos/presentaciones` -> `{ id, codigo, nombre, marca, variedad, tipoProducto, capacidadLitros, unidadesPorCaja }[]`
- `POST /api/pedidos/calcular`
  - Body: `{ presentacionId, cantidadUnidades }`
  - Response: `{ presentacionId, presentacionNombre, unidadesPorCaja, cantidadSolicitada, cantidadCajas, esViable, maxCajasPosibles, maxUnidadesPosibles, liquido: DetalleRecurso, insumos: DetalleRecurso[] }`
  - `DetalleRecurso`: `{ recursoId, codigo, nombre, unidad, requerido, disponible, faltante, suficiente }`
- `POST /api/pedidos` (Reservar pedido)
  - Body: `{ nombrePedido, destinatario, presentacionId, cantidadUnidades, observaciones?, fechaCliente?, clientUuid? }`
  - Response `201`: `PedidoResumenDTO`
- `GET /api/pedidos` (opcional `?estado=RESERVADO|FINALIZADO|CANCELADO`) -> `PedidoResumenDTO[]`
  - `PedidoResumenDTO`: `{ id, codigo, nombrePedido, destinatario, presentacionId, presentacionNombre, marca, variedad, cantidadUnidades, cantidadCajas, litrosBaseRequeridos, estado, tuvoMerma, observaciones, usuarioNombre, fechaCreacion, fechaCierre }`
- `GET /api/pedidos/{id}` (Para modal al hacer doble clic)
  - Response: `{ pedido: PedidoResumenDTO, recetaComprometida: DetalleRecurso[], movimientos: MovimientoDTO[] }`
- `POST /api/pedidos/{id}/finalizar`
  - Body: `{ mermaLitros?, mermasInsumos?: [{ insumoSecoId, cantidadPerdida }], observacionesCierre? }`
  - Response: `PedidoDetalleDTO`
- `POST /api/pedidos/{id}/cancelar` -> `PedidoResumenDTO`

## 6. Reportes
- `GET /api/reportes/movimientos?filtro=HOY|SEMESTRE|TOTAL` -> `MovimientoDTO[]`
  - `MovimientoDTO`: `{ id, fecha, elementoCodigo, elementoNombre, unidad, tipoOperacion, cantidadAfectada, stockResultante, motivo, observaciones, usuarioNombre, pedidoId?, pedidoCodigo? }`