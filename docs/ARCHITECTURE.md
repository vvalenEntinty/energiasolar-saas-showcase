# Arquitectura de GestiónSolar

Documento técnico de la muestra pública. Describe el pipeline con el material de este repo (README, snippets y capturas) y los hechos de producto ya conocidos: CRM, motor de ROI y TIR con datos PVGIS, cotizaciones PDF, suscripciones con Mercado Pago, y PostgreSQL con Row Level Security.

El código de producción es privado. Donde el snippet no alcanza para afirmar un detalle, queda marcado.

---

## 1. Contexto

GestiónSolar es un SaaS multi-tenant para instaladoras de paneles solares. Cada empresa opera en su propia organización: clientes, catálogo, proyectos, cálculos, cotizaciones, obra, monitoreo y suscripción.

Actores:

- **Instalador / usuario de la empresa:** carga datos, cotiza, sigue la obra.
- **Organización:** tenant. El aislamiento se aplica por `organization_id`.
- **Plataforma:** Next.js + Supabase. PVGIS aporta irradiación y producción estimada. Mercado Pago cobra la suscripción.

Este repositorio no incluye un pipeline de LLM. El cálculo publicado es determinístico: parámetros del sitio hacia PVGIS, después métricas derivadas.

---

## 2. Pipeline de punta a punta

```mermaid
sequenceDiagram
  actor U as Instalador
  participant FE as Next.js
  participant AUTH as Supabase Auth
  participant API as Servidor Next.js
  participant DB as PostgreSQL RLS
  participant PV as API PVGIS
  participant MP as Mercado Pago

  U->>FE: Login
  FE->>AUTH: Sesión (cookies)
  AUTH-->>FE: Usuario autenticado
  U->>FE: Dirección, consumo, equipos
  FE->>API: Pedido autenticado
  API->>DB: Lee/escribe con sesión del usuario
  Note over DB: RLS filtra por my_organizations()
  API->>PV: PVcalc(lat, lon, kWp, tilt, aspect, loss)
  PV-->>API: E_m mensual, E_y, H(i)_y
  API->>API: ROI, TIR, performance ratio
  API->>DB: Guarda project_calculations
  API->>FE: Cotización PDF
  U->>FE: Alta / renovación de plan
  FE->>MP: Checkout de suscripción
  MP-->>API: Estado del pago
  API->>DB: Actualiza subscriptions
```

### 2.1 Entrada

La captura de producto muestra la entrada mínima:

- Dirección
- Consumo mensual (kWh)
- Tarifa ($ / kWh)
- Coordenadas del sitio, con marca de que PVGIS ya respondió

El snippet PVGIS recibe latitud, longitud, potencia pico (kWp) y, si están, inclinación, azimut y porcentaje de pérdidas.

### 2.2 Cálculo PVGIS

Archivo: [`samples/pvgis.ts`](../samples/pvgis.ts)

1. Arma `https://re.jrc.ec.europa.eu/api/v5_2/PVcalc`.
2. Envía `lat`, `lon`, `peakpower`, `loss`, `angle`, `aspect`, `outputformat=json`.
3. Defaults: pérdidas 14 %, inclinación 30°, azimut 180 (norte en PVGIS; óptimo de referencia en Argentina / hemisferio sur).
4. `cache: "no-store"`: cada cálculo pide datos frescos a PVGIS.
5. Si la API no responde OK, lanza error con el status HTTP.
6. Mapea:
   - `monthlyProductionKwh`: `outputs.monthly.fixed[].E_m`
   - `annualProductionKwh`: `outputs.totals.fixed.E_y`
   - `annualIrradiationKwhM2`: `outputs.totals.fixed["H(i)_y"]`
   - `performanceRatio`: `E_y / (peakPowerKwp * H(i)_y)`

Orientación en texto a azimut PVGIS:

| Orientación | Azimut |
|---|---|
| Norte | 180 |
| Noreste | -135 |
| Noroeste | 135 |
| Este | -90 |
| Oeste | 90 |
| Sur | 0 |
| Vacío u otro | 180 |

### 2.3 Retorno económico

El producto calcula ROI y TIR a partir de la producción PVGIS, el consumo y la tarifa. El snippet publicado cubre la parte PVGIS. La fórmula exacta de ROI/TIR no está en esta muestra.

<!-- TODO Valentín: pegar o describir la fórmula de ROI/TIR si querés mostrarla sin abrir el código privado -->

### 2.4 Cotización y obra

Con el cálculo y el catálogo se arma la cotización PDF (React-PDF, según el stack declarado). Después el proyecto sigue en obra: componentes instalados, documentos y órdenes de mantenimiento. Las capturas de landing resumen el alcance como cálculo PVGIS, PDF con marca, obra y monitoreo.

### 2.5 Monitoreo

El panel compara producción real vs. estimada PVGIS. El modelo de datos visible incluye `project_monitoring`, aislada por proyecto de la organización.

La versión anterior del README citaba SolarEdge, Fronius y Huawei. Esta muestra no incluye el conector.

<!-- TODO Valentín: documentar el origen real de la serie de producción (API de inversor, CSV u otro) -->

### 2.6 Billing

La tabla `subscriptions` guarda el plan de cada organización. El cobro de suscripciones es con Mercado Pago. El webhook o el detalle de estados de pago no está en esta muestra.

<!-- TODO Valentín: confirmar si Paddle sigue formando parte del billing -->

---

## 3. Auth y acceso a datos

Archivo: [`samples/server.ts`](../samples/server.ts)

El App Router crea un cliente Supabase en el servidor:

- Lee `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- Obtiene y setea cookies de sesión con `cookies()` de Next.js.
- Si `setAll` falla (contexto de solo lectura), ignora el error. Es el patrón habitual cuando el refresh de cookies ocurre en middleware u otro boundary.

Con la anon key y la sesión del usuario, Postgres aplica RLS. Esta muestra no incluye un cliente con service role.

```mermaid
flowchart TD
  Req[Request Next.js] --> Cook[cookies de sesión]
  Cook --> SB[createServerClient]
  SB --> JWT[JWT del usuario]
  JWT --> RLS[Políticas RLS]
  RLS --> Rows[Solo filas de my_organizations]
```

---

## 4. Modelo de datos visible

El SQL de muestra habilita RLS en estas 12 tablas:

| Tabla | Rol inferido por nombre y políticas |
|---|---|
| `organizations` | Tenant / empresa instaladora |
| `organization_members` | Usuarios pertenecientes a una organización |
| `subscriptions` | Plan y estado de billing de la organización |
| `clients` | CRM de clientes de la organización |
| `component_catalog` | Equipos globales o propios de la organización |
| `projects` | Instalaciones / proyectos de la organización |
| `project_components` | Equipos asociados a un proyecto |
| `project_calculations` | Resultados de cálculo (PVGIS y derivados) |
| `quotes` | Cotizaciones de la organización |
| `maintenance_orders` | Órdenes de mantenimiento / obra |
| `project_monitoring` | Series o registros de producción real |
| `project_documents` | Documentos del proyecto (PDF y adjuntos) |

El producto se describe con 14 tablas PostgreSQL con RLS. Faltan 2 nombres en el fragmento publicado.

<!-- TODO Valentín: nombres de las 2 tablas restantes -->

Relación lógica (inferida por las políticas, no por un schema completo):

```mermaid
erDiagram
  organizations ||--o{ organization_members : tiene
  organizations ||--o{ subscriptions : tiene
  organizations ||--o{ clients : tiene
  organizations ||--o{ component_catalog : "puede tener"
  organizations ||--o{ projects : tiene
  organizations ||--o{ quotes : tiene
  organizations ||--o{ maintenance_orders : tiene
  projects ||--o{ project_components : incluye
  projects ||--o{ project_calculations : calcula
  projects ||--o{ project_monitoring : monitorea
  projects ||--o{ project_documents : adjunta
```

`component_catalog` admite `organization_id` nulo: ítems globales visibles para cualquier organización autenticada que pase la política de lectura.

---

## 5. Row Level Security

Archivo: [`samples/002_rls.sql`](../samples/002_rls.sql)

### 5.1 Helper

```sql
create or replace function my_organizations()
returns setof uuid as $$
  select organization_id from organization_members where user_id = auth.uid()
$$ language sql security definer stable;
```

- `auth.uid()`: usuario de la sesión Supabase.
- `SECURITY DEFINER`: la función lee membresías con privilegios del owner, para que la política de `organization_members` no entre en recursión.
- `STABLE`: el resultado no cambia dentro de la misma sentencia.

### 5.2 Políticas

| Tabla | Política publicada | Alcance |
|---|---|---|
| `organizations` | `SELECT` | `id` está en `my_organizations()` |
| `organization_members` | `SELECT` | `organization_id` está en `my_organizations()` |
| `subscriptions` | `SELECT` | igual, por `organization_id` |
| `clients` | `FOR ALL` | por `organization_id` |
| `component_catalog` | `SELECT` | global o de mi organización |
| `component_catalog` | `FOR ALL` | solo catálogo propio |
| `projects` | `FOR ALL` | por `organization_id` |
| `project_components` | `FOR ALL` | proyecto de mi organización |
| `project_calculations` | `FOR ALL` | proyecto de mi organización |
| `quotes` | `FOR ALL` | por `organization_id` |
| `maintenance_orders` | `FOR ALL` | por `organization_id` |
| `project_monitoring` | `FOR ALL` | proyecto de mi organización |
| `project_documents` | `FOR ALL` | proyecto de mi organización |

Las tablas hijas de `projects` no repiten `organization_id` en la política: suben a `projects` y de ahí a `my_organizations()`. El aislamiento sigue siendo por tenant.

### 5.3 Qué queda fuera del snippet

- Políticas de `INSERT` / `UPDATE` / `DELETE` en `organizations`, `organization_members` y `subscriptions`.
- `WITH CHECK` explícito (en `FOR ALL`, `USING` también aplica como check si no hay `WITH CHECK`).
- Roles internos (admin de plataforma, soporte).
- Storage policies.
- Grants.

<!-- TODO Valentín: si en producción hay políticas de escritura distintas para billing o membresías, documentarlas acá sin pegar secretos -->

---

## 6. Decisiones y trade-offs

**Aislamiento en la base.** Un solo Postgres multi-tenant con RLS es más simple de operar que una base por cliente. El costo es disciplina: cada tabla nueva necesita RLS y una política correcta el día uno.

**PVGIS externo.** Cálculo creíble sin pipeline meteorológico propio. El costo es una dependencia de red en el camino crítico de la cotización.

**Defaults de Argentina.** Cotizar en 10 minutos exige valores razonables si el instalador todavía no midió tilt o azimut. El costo es que un default mal aplicado sesga ROI y TIR. Por eso orientación y pérdidas son parámetros, no constantes ocultas.

**Showcase vs. producto.** Publicar tres snippets permite auditar RLS, el contrato PVGIS y el manejo de sesión. El motor de PDF, el CRM completo y el billing quedan en el repo privado.

---

## 7. Seguridad operativa de esta muestra

- No hay API keys, service role, tokens de Mercado Pago ni URLs con credenciales en los archivos.
- Las variables del snippet de servidor son las públicas de Supabase (`NEXT_PUBLIC_*`).
- Las capturas usan datos de demostración de marketing.
- Revisión recomendada sobre el SQL publicado: fijar `search_path` en `my_organizations()` y completar políticas de escritura donde el snippet solo muestra `SELECT`.

---

## 8. Mapa del repositorio

```
README.md                 Pitch, problema, pipeline, impacto, capturas
docs/ARCHITECTURE.md      Este documento
samples/002_rls.sql       Políticas RLS
samples/pvgis.ts          Cliente PVGIS
samples/server.ts         Cliente Supabase server-side
screenshots/              Landing y carrusel de producto
```
