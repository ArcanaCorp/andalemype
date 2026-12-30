# Arquitectura de Ándale Mype

## 1. Introducción

Ándale Mype es una aplicación móvil de punto de venta, inventario y gestión comercial para pequeños y medianos negocios.

Está desarrollada con React Native y Expo utilizando JavaScript, sin TypeScript.

La aplicación móvil utiliza Online First. Con conexión, la aplicación consulta y confirma las operaciones en Supabase y mantiene una copia completa de los datos comerciales autorizados en SQLite. Sin conexión, permite vender, consultar, crear, editar y registrar movimientos en el dispositivo. La versión web conserva el transporte directo a Supabase.

Un negocio puede utilizar varios dispositivos asociados a una misma cuenta. Cada dispositivo conserva su propia base de datos local y sincroniza sus operaciones con el negocio central.

### Objetivos arquitectónicos

- Mantener una estructura modular y fácil de mantener.
- Separar interfaz, lógica de negocio y persistencia.
- Mantener la operación comercial sin conexión tras la primera descarga. La contratación de suscripciones y otros servicios externos requieren Internet.
- Sincronizar automáticamente información entre dispositivos.
- Evitar duplicación de datos y operaciones.
- Facilitar la incorporación de nuevas funcionalidades.
- Mantener una única fuente de verdad para los valores visuales.
- Evitar dependencias innecesarias y sobrearquitectura.

---

## 2. Tecnologías principales

| Tecnología | Responsabilidad |
|---|---|
| React Native | Interfaz móvil |
| Expo | Entorno de desarrollo y funcionalidades nativas |
| Expo Router | Navegación |
| JavaScript | Lenguaje de programación |
| Expo SQLite | Base de datos local |
| Supabase | Backend y almacenamiento remoto |
| PostgreSQL | Base de datos remota |
| mype-api / sync.pull | Descarga paginada de cambios remotos |
| Expo Network | Detección de conectividad |
| Expo Notifications | Notificaciones |
| Expo Print | Generación de documentos PDF |
| Expo Sharing | Compartir documentos |
| Expo Document Picker | Selección de archivos |
| Expo File System | Gestión de archivos |

Las dependencias deberán instalarse con versiones compatibles con el SDK de Expo utilizado.

---

## 3. Estructura general

```text
andale-mype/
│
├── app/
├── src/
│   ├── components/
│   ├── features/
│   ├── database/
│   ├── sync/
│   ├── services/
│   ├── hooks/
│   ├── providers/
│   ├── lib/
│   ├── constants/
│   ├── utils/
│   └── validations/
│
├── theme/
├── assets/
├── docs/
├── supabase/
│
├── .env.example
├── .gitignore
├── app.json
├── babel.config.js
├── package.json
└── README.md
```

---

## 4. Directorio app/

Responsabilidad: navegación y definición de rutas mediante Expo Router.

Esta carpeta no contiene lógica comercial, consultas SQL ni comunicación directa con Supabase.

### Estructura

```text
app/
├── _layout.jsx
├── index.jsx
│
├── (auth)/
│   ├── _layout.jsx
│   ├── login.jsx
│   └── register.jsx
│
├── (tabs)/
│   ├── _layout.jsx
│   ├── index.jsx
│   ├── products/
│   ├── movements/
│   ├── reports/
│   └── settings/
│
├── sales/
│   ├── _layout.jsx
│   ├── index.jsx
│   ├── create.jsx
│   └── [id].jsx
│
└── modals/
```

### Responsabilidades

- Definir las pantallas.
- Organizar los grupos de navegación.
- Configurar layouts.
- Definir rutas dinámicas.
- Presentar modales.
- Conectar rutas con componentes de features.

Las pantallas pueden importar componentes y hooks de `src/features/`.

No deben contener implementaciones completas de servicios o repositorios.

---

## 5. Directorio src/components/

Contiene componentes visuales reutilizables.

### ui/

Componentes básicos de interfaz.

Ejemplos:

- Button
- Text
- Input
- Badge
- Chip
- Card
- Divider
- Modal
- Select
- Checkbox
- Switch
- Avatar
- Loader
- EmptyState

Estos componentes deben ser independientes de las reglas comerciales.

### shared/

Componentes visuales compartidos entre diferentes funcionalidades.

Ejemplos:

- Screen
- Header
- SearchBar
- FilterBar
- FloatingActionButton
- ConfirmDialog
- DateRangePicker
- Pagination
- ConnectionIndicator

Diferencia:

`ui/` contiene componentes visuales básicos.

`shared/` contiene componentes de interfaz más completos que pueden reutilizarse en diferentes módulos.

---

## 6. Directorio src/features/

Es el núcleo funcional de la aplicación.

Cada feature representa una funcionalidad específica del negocio y contiene los archivos necesarios para implementarla.

### Módulos

| Feature | Responsabilidad |
|---|---|
| auth | Autenticación y sesión |
| dashboard | Inicio y estadísticas |
| products | Productos y catálogo |
| categories | Categorías |
| customers | Clientes |
| suppliers | Proveedores |
| payments | Métodos de pago |
| sales | Registro y detalle de ventas |
| movements | Historial de movimientos |
| inventory | Stock, lotes y vencimientos |
| reports | Reportes comerciales |
| business | Información del negocio |
| notifications | Alertas y notificaciones |
| backups | Exportación y restauración |
| devices | Dispositivos asociados |

### Estructura interna recomendada

```text
features/products/
│
├── components/
├── hooks/
├── services/
├── repositories/
├── utils/
└── validations/
```

No es obligatorio crear todos los directorios en cada feature.

### components/

Componentes visuales exclusivos del módulo.

Ejemplo:

- ProductCard
- ProductForm
- ProductFilters
- ProductStock

### hooks/

Hooks para administrar estados y operaciones relacionadas con la interfaz.

Ejemplo:

- useProducts
- useProduct
- useProductForm

Los hooks no deben contener consultas SQL directamente.

### services/

Implementan las reglas y operaciones del negocio.

Ejemplo:

- products.service.js
- sales.service.js
- inventory.service.js

Un servicio puede coordinar varios repositorios dentro de una transacción.

### repositories/

Contienen las operaciones de lectura y escritura sobre la base de datos.

Ejemplo:

- products.repository.js
- sales.repository.js

Los repositorios no implementan decisiones comerciales ni manejan componentes visuales.

### utils/

Funciones auxiliares propias del módulo.

### validations/

Reglas de validación de formularios y datos del módulo.

---

## 7. Directorio src/database/

Responsabilidad: persistencia y acceso a bases de datos.

Se divide en dos entornos.

### sqlite/

En Android e iOS, **store.js** crea la base andale-commercial.db y aplica la migración inicial mediante PRAGMA user_version. La conexión privada serializa las transacciones. El esquema usa tres tablas.

- **records** guarda cada entidad como JSON. La capa 0 contiene la copia recibida. Las capas superiores corresponden a operaciones locales pendientes y tienen prioridad de lectura.
- **queue** conserva la operación, su UUID, el resultado local y los errores de envío. Las confirmaciones recientes permiten reconocer reintentos del punto de venta.
- **meta** conserva el cursor, la preparación inicial y datos de acceso. Cada negocio se identifica por usuario y negocio. El onboarding se guarda por usuario.

La separación por ámbito es lógica. La base usa el almacenamiento privado de la aplicación, sin cifrado adicional de SQLite. Cerrar sesión conserva los pendientes para la siguiente sesión de la misma cuenta.

### supabase/

Contiene la configuración del cliente y funcionalidades de acceso remoto.

```text
database/supabase/
├── client.js
├── repositories/
└── helpers/
```

El cliente Supabase se configura una sola vez.

Las operaciones remotas de sincronización se mantienen separadas de las consultas operativas locales.

---

## 8. Directorio src/sync/

- **client.native.js** inicia la sincronización con una sesión y licencia activas. Escucha cambios de red y el retorno al primer plano. Mientras la app está activa vuelve a comprobar cada minuto. **client.js** mantiene el transporte web.
- **engine.js** descarga bootstrap, products.options y las páginas de entity.list, aplica sync.pull y marca la copia lista. Una primera descarga incompleta se reinicia con conexión. Después se usa el cursor incremental.
- **mutations.js** valida y aplica ventas, anulaciones, movimientos, importaciones, edición y archivado. El número LOCAL de una venta se sustituye por la numeración del servidor al sincronizar.
- **queries.js** construye las respuestas locales para el punto de venta, las consultas, el panel y los reportes.
- **useSyncRefresh.js** actualiza las listas visibles cuando cambia el cursor, la conectividad o la cola.

### Límites de operación

El primer acceso y la primera descarga requieren conexión. Se puede recuperar una licencia previamente validada si sigue vigente y la sesión está disponible. Los pagos de suscripción, la consulta de documentos externos, las cargas de archivos y los respaldos remotos siguen requiriendo Internet. La sincronización se reanuda al abrir la aplicación si el sistema la suspendió.

Inicio y Configuración muestran pendientes y permiten reintentar. Un rechazo por versión, permisos o stock requiere revisar el caso. Reintentar no fuerza una sobrescritura. No borrar los datos de la aplicación con operaciones pendientes.

### Verificación

Ejecutar **node --test scripts/sync.test.cjs scripts/sync.postgres.test.cjs** con Node 24. El primer archivo usa SQLite y respuestas simuladas. Para el segundo se necesita **@electric-sql/pglite 0.6.4** en el directorio de módulos de pruebas o en NODE_PATH. Si falta, Node marca la prueba como omitida. La prueba abre dos bases SQLite independientes y una instancia PostgreSQL en memoria que carga scripts/fixtures/commerce.pg.sql. Este extracto de las funciones de Supabase usa datos ficticios, simula permisos, perfil y alertas y nunca debe desplegarse.

En dispositivo, completar la primera descarga, activar modo avión, registrar dos ventas y un movimiento, reabrir, recuperar la red y comparar UUID, stock y numeración con Supabase desde otro dispositivo. Dos dispositivos desconectados pueden vender las mismas últimas unidades. En ese caso Supabase decide qué operación se confirma. Una venta rechazada deja de afectar los reportes y el stock local, pero se conserva en la cola para revisión. Antes de reintentarla, verificar la entrega y corregir las existencias si procede.

### Reglas

- Antes de enviar una escritura, se persisten su identificador y sus datos en el Outbox. Con conexión se intenta confirmar inmediatamente en Supabase y se guarda la respuesta en SQLite junto con la confirmación del envío.
- Sin conexión o con una respuesta incierta, la operación comercial y su estado pendiente se aplican en una misma transacción local. Un rechazo explícito del servidor se trata como error o conflicto.
- Al recuperar conectividad, al iniciar y al volver a primer plano, se reenvían pendientes en orden de registro y se descargan cambios mediante `sync.pull`. Las páginas se preparan en una tabla temporal. Al completar la descarga, una sola transacción publica el lote, avanza el cursor y recalcula las reservas pendientes sobre el saldo confirmado.
- Las operaciones tienen identificadores únicos.
- Los reintentos deben ser idempotentes.
- No se eliminan operaciones pendientes sin confirmación.
- Los cambios remotos se aplican localmente de forma transaccional.
- Se debe evitar que un cambio recibido vuelva a generar una operación saliente infinita.

---

## 9. Directorio src/services/

Contiene integraciones y funcionalidades técnicas que no pertenecen exclusivamente a una feature.

```text
services/
├── api/
├── storage/
├── documents/
├── scanner/
├── connectivity/
└── exports/
```

### api/

Integraciones con servicios externos.

Ejemplos:

- Consulta de DNI.
- Consulta de RUC.
- Servicios de terceros.

### storage/

Gestión de archivos e imágenes.

### documents/

Generación de documentos.

Ejemplos:

- Nota de venta PDF.
- Documentos comerciales.

### scanner/

Escaneo de códigos de barras.

### connectivity/

Detección de conectividad y estado de red.

### exports/

Exportación de información.

Ejemplos:

- XLSX.
- CSV.
- PDF.

La lógica específica de qué datos exportar pertenece al módulo correspondiente.

---

## 10. Directorio src/hooks/

Contiene hooks globales compartidos por diferentes features.

Ejemplos:

- useConnectivity
- useAppState
- useSyncStatus

Los hooks exclusivos de una funcionalidad permanecen dentro de su feature.

---

## 11. Directorio src/providers/

Contiene proveedores de contexto global.

Ejemplos:

- AuthProvider
- BusinessProvider
- SyncProvider
- DatabaseProvider

Se utilizan cuando varios componentes necesitan acceder al mismo estado o servicio.

No se debe utilizar Context para almacenar indiscriminadamente todos los datos de la aplicación.

---

## 12. Directorio src/lib/

Configuración e inicialización de librerías externas.

Ejemplos:

- Configuración de Supabase.
- Configuración de SQLite si requiere integración global.
- Adaptadores de librerías.

No debe convertirse en una carpeta de servicios comerciales.

---

## 13. Directorio src/constants/

Contiene constantes globales no visuales.

Ejemplos:

- Tipos de movimientos.
- Estados de ventas.
- Tipos de documentos.
- Configuración de paginación.
- Claves de almacenamiento.

Los valores de diseño no deben almacenarse aquí.

---

## 14. Directorio src/utils/

Funciones auxiliares puras y reutilizables.

Ejemplos:

- Formatear moneda.
- Formatear fechas.
- Normalizar documentos.
- Generar identificadores auxiliares.

Las funciones deben ser independientes de React cuando sea posible.

---

## 15. Directorio src/validations/

Contiene validaciones globales reutilizables.

Ejemplos:

- Validación de DNI.
- Validación de RUC.
- Validación de números.
- Validación de documentos.

Las validaciones específicas de formularios permanecen en cada feature.

---

## 16. Directorio theme/

Es la única fuente de verdad para los valores visuales de la aplicación.

```text
theme/
├── tokens.jsx
└── index.js
```

### tokens.jsx

Contiene los tokens de diseño:

- Colores.
- Tipografías.
- Tamaños.
- Espaciados.
- Radios.
- Bordes.
- Dimensiones.
- Opacidades.
- Iconografía.
- Elevaciones.

Los componentes deben consumir estos valores.

No se deben introducir valores visuales hardcodeados cuando exista un token equivalente.

### index.js

Permite centralizar las exportaciones del sistema de diseño.

---

## 17. Directorio assets/

Contiene los recursos estáticos de la aplicación.

```text
assets/
├── fonts/
├── icons/
└── images/
```

No se deben almacenar aquí archivos comerciales generados por los usuarios.

---

## 18. Directorio docs/

Contiene la documentación oficial del proyecto.

| Archivo | Contenido |
|---|---|
| architecture.md | Arquitectura y organización del código |
| database.md | Modelo de datos local y remoto |
| synchronization.md | Funcionamiento de la sincronización |
| business-rules.md | Reglas comerciales |
| development.md | Instalación y flujo de desarrollo |

Toda modificación importante de arquitectura debe reflejarse en la documentación.

---

## 19. Directorio supabase/

Contiene los recursos propios del backend remoto.

```text
supabase/
├── migrations/
├── functions/
└── config.toml
```

### migrations/

Migraciones SQL de PostgreSQL.

Incluye:

- Tablas.
- Relaciones.
- Índices.
- Restricciones.
- RLS.
- Funciones.
- Triggers.

### functions/

Supabase Edge Functions.

Se utilizarán cuando una operación requiera ejecución segura en el servidor.

Ejemplos:

- Reserva de numeración central.
- Operaciones privilegiadas.
- Integraciones externas que requieren secretos.

La lógica comercial no debe duplicarse innecesariamente entre SQLite y PostgreSQL.

---

# 20. Reglas generales de desarrollo

## Separación de responsabilidades

1. Las pantallas pertenecen a `app/`.
2. Los componentes visuales pertenecen a `components/`.
3. Las funcionalidades pertenecen a `features/`.
4. La lógica comercial pertenece a `services/`.
5. La persistencia pertenece a `repositories/`.
6. La sincronización pertenece a `sync/`.
7. La configuración externa pertenece a `lib/` o `services/`, según su responsabilidad.

## Persistencia

1. Se prioriza Supabase con conexión. SQLite conserva los datos del negocio y permite continuar cuando falla la red.
2. No se consulta Supabase directamente desde las pantallas.
3. Las operaciones críticas deben utilizar transacciones.
4. Las migraciones deben ser incrementales.
5. Los datos históricos no deben modificarse al cambiar los datos actuales del catálogo.

## Sincronización

1. Toda operación sincronizable tendrá un UUID.
2. Toda operación tendrá una clave de idempotencia.
3. Cada dispositivo tendrá un identificador estable.
4. La sincronización será bidireccional.
5. Los conflictos tendrán reglas por entidad.
6. Las operaciones comerciales confirmadas conservarán su trazabilidad.

## Código

1. JavaScript exclusivamente.
2. No utilizar TypeScript.
3. Utilizar nombres descriptivos.
4. Mantener componentes pequeños y reutilizables.
5. Evitar archivos con demasiadas responsabilidades.
6. No duplicar funciones existentes.
7. No crear abstracciones innecesarias.
8. Mantener una única responsabilidad por módulo.

## Convenciones de nombres

| Elemento | Convención | Ejemplo |
|---|---|---|
| Componentes | PascalCase | ProductCard.jsx |
| Hooks | camelCase con use | useProducts.js |
| Services | camelCase | products.service.js |
| Repositories | camelCase | products.repository.js |
| Utils | camelCase | currency.utils.js |
| Validations | camelCase | product.validation.js |
| Constantes | UPPER_SNAKE_CASE | SALE_STATUS |
| Carpetas | kebab-case | sale-history |

---

# 21. Flujo recomendado para desarrollar una funcionalidad

Toda funcionalidad nueva debe seguir este orden:

1. Definir qué hace y cuáles son sus reglas comerciales.
2. Identificar las tablas necesarias.
3. Crear o actualizar las migraciones.
4. Implementar los repositorios locales.
5. Implementar los servicios.
6. Incorporar las operaciones a la sincronización cuando corresponda.
7. Crear los hooks.
8. Desarrollar los componentes.
9. Conectar las pantallas.
10. Probar funcionamiento offline y online.
11. Actualizar la documentación.

---

# 22. Principios fundamentales

Ándale Mype debe mantener siempre estos principios:

- Online First con continuidad operativa sin conexión.
- Modularidad pragmática.
- Separación de responsabilidades.
- Persistencia transaccional.
- Sincronización idempotente.
- Trazabilidad comercial.
- Seguridad por negocio y usuario.
- Diseño centralizado mediante tokens.
- JavaScript sin TypeScript.

**Objetivo final:** que cada funcionalidad pueda desarrollarse, modificarse y mantenerse sin afectar innecesariamente al resto de la aplicación.
