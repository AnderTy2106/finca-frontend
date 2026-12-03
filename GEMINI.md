# Contexto del Proyecto: SIGIF 314 (Finca 314)
Frontend en React + Vite + TypeScript + Tailwind CSS (PWA con soporte Offline-First en IndexedDB para el registro de movimientos) conectado a un backend Spring Boot en `http://localhost:8080`.

## Diseño Visual (Obligatorio)
- Replicar fielmente la estética, tipografía (`Plus Jakarta Sans`), íconos (`lucide-react`) y paleta de colores de `referencia/prototipo.html`:
  - Verde principal: `#266B3A` (hover `#1e542d`)
  - Lila acento: `#B895C8` / `#eadef0`
  - Vino: `#58111A` / `#9B1D2C`
  - Fondo general: `#F8F9FA`, tarjetas blancas con bordes `slate-200` y `rounded-2xl`.
- Usar el logo ubicado en `referencia/LOGO FINCA314.jpg` (moverlo a `public/logo-finca314.jpg`).

## Reglas Técnicas
1. Base URL de la API mediante variable de entorno `VITE_API_URL` (default `http://localhost:8080`).
2. Autenticación JWT: guardar `token` y datos del usuario en `localStorage`. Enviar `Authorization: Bearer <token>` en todas las peticiones excepto `/api/auth/login`. Si el backend responde `401`, limpiar sesión y redirigir a `/login`.
3. Manejo de errores: el backend devuelve `{ status, error, message, fieldErrors }`. Mostrar siempre `message` en un toast o alerta limpia (nunca mensajes genéricos si el backend envió detalle).
4. Permisos por rol (`ADMINISTRADOR`, `OPERADOR`, `CONSULTOR`):
   - `CONSULTOR`: solo lectura + uso de la Calculadora de Pedidos. Deshabilitar botones de registrar movimiento, reservar/finalizar/cancelar pedidos y editar umbrales. Mostrar el banner amarillo de Modo Consultor.
   - `OPERADOR`: lectura + movimientos de tanques/insumos + trasiego + pedidos. No puede editar umbrales mínimos (`PATCH /api/insumos/{id}/umbral`).
   - `ADMINISTRADOR`: acceso total.
5. Insumos Secos tiene **5 pestañas**: `ENVASES`, `OBTURADORES`, `CAJAS`, `PRECINTOS` y `ETIQUETAS`. Mostrar stock físico, reservado y disponible.
6. Productos Líquidos incluye 3 marcas: **Don Reynaldo** (Pisco), **Etelvina** (Pisco) y **Rosa Victoria** (Vino), más acción de **Trasiego** entre tanques de la misma variedad.
7. Módulo de **Pedidos de Producción**: incluye Calculadora de múltiplos de caja (si es viable habilita reservar el pedido), listado de pedidos (`RESERVADO`, `FINALIZADO`, `CANCELADO`), **modal al hacer doble clic** con el detalle completo (receta comprometida y movimientos reales) y formulario de **Cierre con Merma** para pedidos reservados.
8. Código limpio, tipado estricto en TypeScript (sin `any`), componentes modulares y diseño responsivo móvil/escritorio.