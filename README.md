# Catálogo de Muestras Planetarias

Servidor en **NestJS** para que una base científica de exploración planetaria catalogue las muestras geológicas y las anomalías biológicas que encuentra en los sectores de un planeta. Tiene tres formas de uso:

- una **API REST** en `/api/samples`,
- una **API GraphQL** en `/graphql`,
- una **interfaz web** en la raíz del servidor, que usa cualquiera de las dos APIs.

Los temas evaluados son **Programación Orientada a Aspectos**, **GitFlow** y **Clean Code**.

---

## Requisitos

- Node.js **20.12 o superior**, porque el `.env` se carga con `process.loadEnvFile`.
- npm 10 o superior.

## Instalación y ejecución

```bash
git clone https://github.com/VictoriaCA123/Taller3-TopicosProgramacion.git
cd Taller3-TopicosProgramacion
npm install
cp .env.example .env        # opcional: sin .env se usan los valores por defecto
npm run start:dev           # desarrollo, con recarga automática
```

Para producción:

```bash
npm run build
npm run start:prod
```

Al arrancar, el servidor muestra en consola estas direcciones (con el puerto por defecto):

| Recurso | URL |
|---|---|
| Interfaz web | http://localhost:3000 |
| API REST | http://localhost:3000/api/samples |
| API GraphQL y GraphiQL | http://localhost:3000/graphql |
| Estado del servidor | http://localhost:3000/api/health |

El catálogo vive **en memoria** y arranca con 6 muestras de ejemplo. Los cambios se pierden al reiniciar el servidor.

## Variables de entorno

Todas son opcionales. La plantilla está en [`.env.example`](.env.example). El archivo `.env` está en `.gitignore` y no se sube al repositorio.

| Variable | Por defecto | Descripción |
|---|---|---|
| `PORT` | `3000` | Puerto HTTP. |
| `NODE_ENV` | `development` | Entorno. En `production` se desactiva GraphiQL. |
| `LOG_LEVEL` | `debug` | Nivel mínimo de log: `error`, `warn`, `log`, `debug` o `verbose`. |
| `SLOW_HANDLER_THRESHOLD_MS` | `250` | A partir de cuántos milisegundos una petición se registra como lenta. |
| `SCANNER_FAILURE_RATE` | `0.3` | Probabilidad (de 0 a 1) de que falle cada intento del espectrómetro simulado. |
| `SCANNER_RETRY_ATTEMPTS` | `4` | Intentos máximos del aspecto `@Retry` sobre el espectrómetro. |

---

## Modelo de una muestra

| Campo | Tipo | Notas |
|---|---|---|
| `id` | UUID | Lo genera el servidor. |
| `title` | texto | Obligatorio, máximo 120 caracteres. |
| `description` | texto | Entre 10 y 2000 caracteres. |
| `status` | enum | `QUARANTINED`, `SCANNING`, `CATALOGED`, `DECOMMISSIONED`. Si no se indica al crear, empieza en `QUARANTINED`. |
| `properties` | lista de enum | Al menos una y sin repetir: `RADIOACTIVE`, `ORGANIC`, `CRYSTALLINE`, `VOLATILE`. |
| `collectedAt` | fecha ISO 8601 | Fecha de recolección. |
| `sector` | enum | `CRATER_NORTE`, `SUBSUELO_ALPHA`, `ZONA_ABISAL`. |
| `scan` | objeto o `null` | Reporte del espectrómetro (`integrity`, `performedAt`). Se genera al pasar a `SCANNING`. |
| `createdAt` / `updatedAt` | fecha | Los mantiene el servidor. |

### Transiciones de estado

```
QUARANTINED ──► SCANNING ──► CATALOGED ──► DECOMMISSIONED
     ▲              │  ▲          │
     └──────────────┘  └──────────┘
```

- Desde cualquier estado activo se puede pasar a `DECOMMISSIONED`.
- `DECOMMISSIONED` es terminal: de ahí no se puede salir.
- Una transición no permitida responde **400** e indica qué estados son válidos.

La regla está en un solo lugar: [`sample-status.policy.ts`](src/samples/domain/sample-status.policy.ts).

---

## API REST

Prefijo: `/api`. Todas las respuestas exitosas tienen el mismo formato:

```json
{
  "success": true,
  "data": { },
  "meta": { "correlationId": "…", "durationMs": 2, "timestamp": "2026-12-14T00:00:00.000Z" }
}
```

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/samples` | Lista las muestras. Filtros opcionales: `status`, `sector`, `property` y `search` (busca en título y descripción). |
| `GET` | `/api/samples/options` | Catálogos de valores (estados, propiedades, sectores y transiciones) para la interfaz web. |
| `GET` | `/api/samples/:id` | Obtiene una muestra. |
| `POST` | `/api/samples` | Crea una muestra. Responde **201**. |
| `PUT` | `/api/samples/:id` | Reemplaza todos los datos de una muestra. |
| `PATCH` | `/api/samples/:id` | Edita solo los campos enviados. |
| `PATCH` | `/api/samples/:id/status` | Cambia el estado (`{ "status": "SCANNING" }`). |
| `DELETE` | `/api/samples/:id` | Elimina una muestra. |
| `GET` | `/api/health` | Estado del servidor. |
| `GET` | `/api/observability/audit` | Bitácora de auditoría de las operaciones de escritura. |
| `GET` | `/api/observability/metrics` | Métricas de rendimiento de cada handler. |

Ejemplo:

```bash
curl -X POST http://localhost:3000/api/samples \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Cristal geodico ZA-40",
    "description": "Fragmento cristalino recuperado en la zona abisal.",
    "properties": ["CRYSTALLINE", "RADIOACTIVE"],
    "collectedAt": "2026-12-10T08:30:00Z",
    "sector": "ZONA_ABISAL"
  }'
```

Los errores también tienen siempre el mismo formato:

```json
{
  "success": false,
  "error": {
    "statusCode": 400,
    "message": "El titulo es obligatorio",
    "details": [],
    "correlationId": "…",
    "path": "/api/samples",
    "timestamp": "…"
  }
}
```

| Código | Cuándo |
|---|---|
| 400 | Datos inválidos, campos no permitidos o transición de estado no válida. |
| 404 | No existe una muestra con ese identificador. |
| 500 | Error inesperado. Se registra en el log con su `correlationId`. |

---

## API GraphQL

Se accede en `/graphql`. En desarrollo, al abrir esa URL en el navegador se carga **GraphiQL** para probar consultas. El esquema es *code first*: NestJS lo genera a partir de los decoradores, así que no hay un archivo `.graphql` que mantener a mano.

| Operación | Tipo | Descripción |
|---|---|---|
| `samples(filter: SamplesFilterInput)` | Query | Lista las muestras con filtros opcionales. |
| `sample(id: ID!)` | Query | Obtiene una muestra. |
| `allowedTransitions(status: SampleStatus!)` | Query | Estados alcanzables desde el estado indicado. |
| `createSample(input: CreateSampleInput!)` | Mutation | Crea una muestra. |
| `updateSample(id: ID!, input: UpdateSampleInput!)` | Mutation | Edita los campos enviados. |
| `changeSampleStatus(id: ID!, status: SampleStatus!)` | Mutation | Cambia el estado. |
| `deleteSample(id: ID!)` | Mutation | Elimina una muestra y devuelve `true`. |

Ejemplos:

```graphql
query {
  samples(filter: { sector: ZONA_ABISAL, property: ORGANIC }) {
    id
    title
    status
    properties
    scan { integrity performedAt }
  }
}

mutation {
  createSample(input: {
    title: "Espora flotante SA-19"
    description: "Espora suspendida en una burbuja de gas del subsuelo."
    properties: [ORGANIC, VOLATILE]
    collectedAt: "2026-12-12T15:00:00Z"
    sector: SUBSUELO_ALPHA
  }) {
    id
    status
  }
}
```

REST y GraphQL llaman al mismo `SamplesService`, así que comparten reglas de negocio, validaciones y mensajes de error.

---

## Interfaz web

Está en la raíz del servidor (carpeta [`public/`](public)) y permite:

- listar y filtrar las muestras,
- registrar, editar y eliminar muestras,
- cambiar el estado, ofreciendo solo las transiciones permitidas,
- cambiar entre **REST** y **GraphQL** con un selector, para mostrar que las dos APIs hacen lo mismo.

---

## Programación Orientada a Aspectos

Lo transversal (logs, métricas, auditoría, reintentos, validación y manejo de errores) vive en `src/common/`. El código de negocio no se ocupa de nada de eso: ningún controlador ni servicio tiene `try/catch` para errores, ni logs manuales de entrada y salida, ni mide tiempos.

### Aspectos de método (weaver propio)

[`aspect.weaver.ts`](src/common/aspects/aspect.weaver.ts) convierte cada *advice* en un decorador. Al cargar la clase, reemplaza el método original por una función que ejecuta los advices `before`, `afterReturning`, `afterThrowing` y `around`.

| Decorador | Tipo de advice | Qué hace | Dónde se usa |
|---|---|---|---|
| `@LogExecution()` | before / afterReturning / afterThrowing | Registra la entrada, la salida y la duración de cada método, y el error si falla. | `SamplesService`, `InMemorySampleRepository`, `SpectrometerService` |
| `@Measure()` | around | Mide el tiempo de ejecución y advierte si supera un umbral. | `InMemorySampleRepository.findAll` |
| `@Retry()` | around | Reintenta una operación inestable con una espera entre intentos. | `SpectrometerService.scan` |

### Aspectos de NestJS

| Pieza | Equivale a | Qué hace |
|---|---|---|
| `LoggingInterceptor` | advice around global | Registra el inicio y el resultado de cada petición REST y GraphQL. |
| `PerformanceInterceptor` | advice around global | Mide cada handler y alimenta `/api/observability/metrics`. |
| `AuditInterceptor` + `@Audit()` | pointcut declarativo | Guarda en la bitácora las operaciones marcadas con `@Audit()`. |
| `ResponseEnvelopeInterceptor` | advice afterReturning | Da el formato `{ success, data, meta }` a las respuestas REST. |
| `AllExceptionsFilter` | advice afterThrowing global | Registra cualquier error y arma la respuesta. |
| `ValidationPipe` global | advice before | Valida los DTO de REST y los input de GraphQL. |

## Logs

- **Logger estructurado** ([`AppLoggerService`](src/common/logging/app-logger.service.ts)): reemplaza el logger de NestJS, así que los mensajes del framework y los de la aplicación salen con el mismo formato y respetan `LOG_LEVEL`.
- **Correlación**: cada petición recibe un identificador (encabezado `X-Correlation-Id`) que acompaña a todos sus logs, desde el controlador hasta el repositorio. Si el cliente lo envía, se reutiliza. El contexto se propaga con `AsyncLocalStorage`, sin pasarlo como parámetro.
- **Niveles**: `debug` para las trazas de los aspectos, `log` para peticiones y eventos de negocio, `warn` para operaciones lentas o rechazadas, y `error` para fallos inesperados.

Ejemplo de la traza de una transición rechazada:

```
[LOG  ] [SamplesController] (REST 44e1…) >> PATCH /api/samples/…/status
[DEBUG] [AOP] (REST 44e1…) -> SamplesService.changeStatus() args=[…]
[WARN ] [AOP] (REST 44e1…) <- SamplesService.changeStatus() fallo en 0.66 ms: No se puede pasar de DECOMMISSIONED a SCANNING
[WARN ] [AllExceptionsFilter] (REST 44e1…) 400 en /api/samples/…/status
```

---

## Estructura del proyecto

```
src/
├── main.ts                      Arranque: logger, validación, filtro de errores e interfaz web
├── app.module.ts                Módulo raíz: aspectos, GraphQL y catálogo
├── config/                      Carga del .env y configuración tipada
├── common/                      Código transversal (AOP)
│   ├── aspects/                 Weaver y aspectos de método (@LogExecution, @Measure, @Retry)
│   ├── interceptors/            Aspectos globales de NestJS
│   ├── decorators/              @Audit
│   ├── filters/                 Filtro global de errores
│   ├── logging/                 Logger estructurado y contexto de petición
│   ├── middleware/              Identificador de correlación
│   └── observability/           Salud, auditoría y métricas
├── scanner/                     Espectrómetro simulado (demuestra @Retry)
└── samples/                     Catálogo de muestras
    ├── domain/                  Entidad, enums, política de estados y puerto del repositorio
    ├── infrastructure/          Repositorio en memoria y datos iniciales
    ├── application/             Servicio con las reglas de negocio
    └── api/
        ├── rest/                Controlador y DTO
        └── graphql/             Resolver, modelos e inputs
public/                          Interfaz web (HTML, CSS y JS sin dependencias)
```

El servicio depende de la interfaz `SampleRepository` y no del repositorio en memoria (inversión de dependencias). Para cambiar a una base de datos real basta con registrar otra clase en [`samples.module.ts`](src/samples/samples.module.ts).

## Flujo de trabajo (GitFlow)

- `main` tiene solo versiones entregables.
- `develop` integra el trabajo terminado.
- Cada parte se hizo en una rama `feature/*` creada desde `develop` y se integró con `merge --no-ff`, para que el historial muestre cada funcionalidad como un bloque:
  - `feature/project-setup`
  - `feature/logging-context`
  - `feature/aop`
  - `feature/samples-api`
  - `feature/bootstrap`
  - `feature/readme`
- Las entregas pasan de `develop` a `main` a través de una rama `release/*` y se marcan con una etiqueta de versión (`v1.0.0`).

## Integrantes

- Victoria Carmona
- Itzel La Rosa
- Santiago Pacheco
