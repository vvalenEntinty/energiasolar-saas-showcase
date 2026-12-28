# GestiónSolar

**English summary.** GestiónSolar ([gestionsolar.com.ar](https://gestionsolar.com.ar)) is Valentín Fiaccola's multi-tenant SaaS for solar panel installers in Argentina. Installers used to quote by hand: old bills, eyeballed production, Excel, then a PDF over WhatsApp. The product puts CRM, PVGIS-based energy yield, ROI/IRR, branded PDF quotes, job tracking and real-vs-estimated monitoring in one app. Each company only sees its own data, enforced with PostgreSQL Row Level Security. Stack: Next.js, TypeScript, Supabase, PostgreSQL, Mercado Pago. This public repo is a showcase: architecture notes, screenshots and representative snippets. The full production code stays private.

SaaS multi-tenant en producción para empresas instaladoras de paneles solares. Un instalador carga cliente, ubicación y consumo, obtiene producción estimada con datos satelitales de **PVGIS**, calcula retorno (ROI y TIR), arma una cotización en PDF con su marca y sigue la obra y el monitoreo desde el mismo panel.

Producto: [https://gestionsolar.com.ar](https://gestionsolar.com.ar)

Este repositorio es una **muestra pública**. El código completo es privado porque es un producto propio en producción. Acá están la arquitectura, el pipeline y fragmentos representativos para que un recruiter o un tech lead entienda el sistema en pocos minutos.

---

## En 30 segundos

| | |
|---|---|
| **Qué es** | Sistema operativo para instaladores solares: CRM, cálculo, cotización, obra y monitoreo. |
| **Problema** | Cotizar a mano llevaba del orden de **2 horas** por cliente: factura vieja, producción "a ojo", Excel y PDF por WhatsApp. |
| **Solución** | Un flujo único: dirección y consumo, PVGIS, números de retorno, PDF con marca, seguimiento de obra. |
| **Cómo está hecho** | Next.js + TypeScript, Supabase (Auth, Postgres, Storage), RLS por organización, PVGIS, Mercado Pago. |
| **Aislamiento** | Multi-tenant real. Cada empresa ve solo sus datos, aplicado en la base con Row Level Security. |
| **Rol** | Diseño y desarrollo end-to-end del producto propio: schema, RLS, APIs externas, frontend y billing. |

---

## El problema antes

Las capturas de producto describen el flujo manual que el sistema reemplaza:

1. Buscar el consumo en una factura vieja.
2. Estimar la producción "a ojo" o en otra web.
3. Armar los números en Excel.
4. Pasar el resultado a un PDF y mandarlo por WhatsApp.

Eso se repetía por cada cliente. El material de producto indica que una cotización llevaba **2 horas** y que el objetivo del flujo nuevo es cotizar una instalación en **10 minutos**, sin planillas y sin volver a la oficina.

<!-- TODO Valentín: horas ahorradas por semana (o por cotización, si preferís medirlo así) -->
<!-- TODO Valentín: cantidad de empresas / usuarios activos, si podés publicarlo -->
<!-- TODO Valentín: cotizaciones o proyectos gestionados con el sistema, si podés publicarlo -->

---

## La solución

GestiónSolar cubre el ciclo comercial y operativo de una instaladora:

- **CRM de clientes** y proyectos de cada organización.
- **Cálculo de producción** con la API pública de PVGIS (Comisión Europea), según latitud, longitud, potencia pico, inclinación, orientación y pérdidas.
- **Motor de ROI y TIR** alimentado con esos datos de PVGIS (dato del producto; el snippet publicado muestra la integración PVGIS).
- **Cotizaciones en PDF** con la marca de la instaladora.
- **Catálogo de componentes** (ítems globales o propios de cada organización).
- **Obra**: órdenes de mantenimiento y documentos por proyecto.
- **Monitoreo** de producción real frente a la estimada.
- **Suscripciones** con Mercado Pago.

Entrada mínima del cálculo, según la captura de producto: dirección y consumo mensual. El sistema geocodifica la ubicación y consulta PVGIS. No usa promedios genéricos de tabla.

---

## Arquitectura y pipeline

Vista de punta a punta. El detalle de cada etapa, las tablas y las políticas RLS está en [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

```mermaid
flowchart LR
  subgraph users [Usuarios]
    Inst[Instalador]
    Emp[Empresa / organización]
  end

  subgraph fe [Frontend]
    UI[Next.js App Router]
  end

  subgraph be [Backend]
    SC[Cliente Supabase server-side]
    PV[Integración PVGIS]
    PDF[Cotización PDF]
    BILL[Billing]
  end

  subgraph data [Datos]
    AUTH[Supabase Auth]
    PG[(PostgreSQL + RLS)]
    ST[Supabase Storage]
  end

  subgraph ext [Servicios externos]
    PVGIS[API PVGIS]
    MP[Mercado Pago]
    INV[Inversores / producción real]
  end

  Inst --> UI
  Emp --> UI
  UI --> SC
  SC --> AUTH
  SC --> PG
  UI --> PV
  PV --> PVGIS
  PV --> PG
  UI --> PDF
  PDF --> PG
  PDF --> ST
  UI --> BILL
  BILL --> MP
  BILL --> PG
  INV --> PG
```

### Pipeline de una cotización

```mermaid
flowchart TD
  A[Instalador autenticado] --> B[Carga dirección y consumo]
  B --> C[Coordenadas del sitio]
  C --> D[PVGIS PVcalc: producción mensual y anual]
  D --> E[ROI y TIR]
  E --> F[Catálogo: paneles, inversores y resto de equipos]
  F --> G[Cotización PDF con marca]
  G --> H[Proyecto / obra]
  H --> I[Monitoreo: real vs estimado PVGIS]
```

### Multi-tenancy

Cada fila de negocio pertenece a una `organization_id`. La función `my_organizations()` resuelve las organizaciones del usuario autenticado (`auth.uid()`). Las políticas RLS filtran con esa función, así el aislamiento vive en Postgres y no depende de que el frontend "se acuerde" de filtrar.

El fragmento publicado habilita RLS en **12 tablas**. El producto se describe con **14 tablas** en PostgreSQL con RLS.

<!-- TODO Valentín: nombres de las 2 tablas que no aparecen en samples/002_rls.sql -->

---

## Stack

![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-61DAFB?style=flat&logo=react&logoColor=black)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=flat&logo=supabase&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat&logo=postgresql&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat&logo=tailwindcss&logoColor=white)
![Mercado Pago](https://img.shields.io/badge/Mercado_Pago-00B1EA?style=flat)

| Capa | Tecnología |
|---|---|
| App | Next.js 16, React 19, TypeScript, Tailwind v4 |
| Datos y auth | Supabase (PostgreSQL, Auth, Storage, RLS) |
| Mapas y gráficos | Leaflet, Recharts |
| Documentos | React-PDF |
| Cálculo solar | API PVGIS v5.2 (`PVcalc`) |
| Pagos | Mercado Pago (suscripciones) |
| Calidad y ops | Vitest, Sentry |

La versión anterior de este README también mencionaba Paddle junto a Mercado Pago.

<!-- TODO Valentín: confirmar si Paddle sigue en producción o si el billing es solo Mercado Pago -->

---

## Funcionalidades clave

- Multi-organización con RLS: una instaladora no lee proyectos, clientes ni cotizaciones de otra.
- Cálculo PVGIS con defaults pensados para Argentina: inclinación 30°, pérdidas 14 %, orientación norte (`aspect` 180 en la convención PVGIS).
- Conversión de orientación en texto (`Norte`, `Noreste`, etc.) a azimut PVGIS.
- Performance ratio derivado: producción anual / (kWp × irradiación anual en el plano).
- Catálogo mixto: componentes globales (`organization_id` nulo) o propios de la empresa.
- Cotizaciones PDF, documentos de proyecto y órdenes de mantenimiento, siempre acotados a la organización.
- Panel con subdominio propio por empresa (descrito en la versión anterior de este README).
- Monitoreo de producción real vs. estimada. La versión anterior citaba integración con SolarEdge, Fronius y Huawei.

<!-- TODO Valentín: confirmar marcas de inversores o si hoy el monitoreo entra por importación de archivos -->

---

## Capturas

Landing y propuesta de valor. El mock del panel muestra proyectos, kWp, tasa de cierre y producción real vs. PVGIS. Esas cifras del mock son ilustrativas, no métricas publicadas de clientes.

![Landing de GestiónSolar](screenshots/hero.png)

El problema comercial: una cotización manual de unas 2 horas, repetida por cada cliente.

![Problema: cotización manual de 2 horas](screenshots/gestionsolar-carrusel-02.png)

Entrada del cálculo: dirección, consumo, tarifa y coordenadas. PVGIS aporta irradiación del sitio.

![Carga de dirección, consumo y PVGIS](screenshots/gestionsolar-carrusel-03.png)

Promesa del flujo nuevo: cotizar una instalación en 10 minutos.

![Cotizá una instalación solar en 10 minutos](screenshots/gestionsolar-carrusel-01.png)

---

## Decisiones técnicas y trade-offs

**RLS en Postgres, no solo filtros en el frontend.** El aislamiento multi-tenant se aplica en cada tabla. Un bug de UI no debería alcanzar para leer datos de otra organización, porque la sesión de Supabase ya llega filtrada por `my_organizations()`.

**Helper `SECURITY DEFINER`.** `my_organizations()` lee `organization_members` como definer para evitar recursión de políticas al consultar membresías. Es el patrón habitual en Supabase. El trade-off es que la función hay que mantenerla estable y acotada: solo devuelve IDs de organización del usuario actual.

**PVGIS como fuente de verdad de irradiación.** Evita mantener un dataset meteorológico propio. El trade-off es depender de una API pública: hay que tolerar latencia, errores HTTP y cambios de versión (`v5_2` en el snippet).

**Defaults locales.** Si faltan tilt, pérdidas u orientación, el cálculo usa 30°, 14 % y norte. Sirve para cotizar rápido en Argentina. Un relevamiento fino puede pisar esos valores.

**Catálogo global o propio.** `component_catalog` permite ítems compartidos (`organization_id is null`) y ítems de cada empresa. Simplifica el onboarding y deja personalizar precios y equipos.

**Cliente server-side con cookies.** El snippet de Next.js App Router crea el cliente Supabase en el servidor, lee y escribe cookies de sesión y usa la anon key pública. Las operaciones privilegiadas, si existen en el producto, no están en esta muestra.

**Showcase privado el código de producción.** Publicar RLS, PVGIS y el cliente de sesión alcanza para evaluar criterio técnico sin exponer el producto completo ni datos de clientes.

---

## Seguridad

Lo que esta muestra permite afirmar:

- RLS habilitado en las tablas de negocio del fragmento SQL.
- Políticas por organización, directa (`organization_id`) o indirecta (`project_id` de un proyecto de la organización).
- Auth de sesión vía cookies en el servidor (`samples/server.ts`).
- El snippet usa `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Son variables públicas de Supabase. La muestra **no** incluye service role key ni secretos de Mercado Pago.

Notas para quien revise el SQL:

- En `organizations`, `organization_members` y `subscriptions` el fragmento solo declara políticas `SELECT`. El resto de las tablas de negocio usa `FOR ALL`.
- `my_organizations()` es `SECURITY DEFINER` y no fija `search_path` en el snippet. En un hardening de producción conviene revisarlo.
- Las capturas usan datos de demostración (por ejemplo una dirección y coordenadas de ejemplo). No hay DNI, teléfonos ni secretos en los archivos versionados.

---

## Impacto

Lo que ya está respaldado por el material de este repo o por el producto:

| Hecho | Fuente |
|---|---|
| Cotización manual: del orden de **2 horas** | Captura `gestionsolar-carrusel-02.png` |
| Objetivo del flujo nuevo: **10 minutos** | Captura `gestionsolar-carrusel-01.png` |
| Cálculo con datos satelitales de PVGIS, por ubicación | Capturas y `samples/pvgis.ts` |
| Aislamiento por empresa con RLS | `samples/002_rls.sql` |
| Producto propio en producción | Este README y [gestionsolar.com.ar](https://gestionsolar.com.ar) |

Números de negocio para completar con datos reales:

- <!-- TODO Valentín: horas ahorradas por semana -->
- <!-- TODO Valentín: tiempo medio real de una cotización hoy, si ya no es 10 minutos de marketing -->
- <!-- TODO Valentín: empresas usando el sistema -->
- <!-- TODO Valentín: cotizaciones generadas -->
- <!-- TODO Valentín: proyectos / kWp gestionados, si podés publicarlo -->
- <!-- TODO Valentín: qué problema operativo resolvió además de la cotización (obra, monitoreo, cobro) -->

Las cifras del mock de la landing (14 proyectos, 186 kWp, 34 % de cierre) **no** se presentan acá como impacto real.

---

## Código de muestra

| Archivo | Qué muestra |
|---|---|
| [`samples/002_rls.sql`](samples/002_rls.sql) | RLS multi-tenant: 12 tablas, helper `my_organizations()`, políticas por organización o por proyecto. |
| [`samples/pvgis.ts`](samples/pvgis.ts) | Cliente PVGIS: query `PVcalc`, producción mensual/anual, irradiación, performance ratio y mapa de orientación a azimut. |
| [`samples/server.ts`](samples/server.ts) | Cliente Supabase server-side con cookies para Next.js App Router. |

---

## Documentación

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): pipeline, modelo de datos visible, RLS, PVGIS, auth y límites de esta muestra.

---

## Autor

Valentín Fiaccola. Producto propio: [GestiónSolar](https://gestionsolar.com.ar).

Contacto: [LinkedIn](https://www.linkedin.com/in/valentin-gonzalo-fiaccola-b0ab92369/)
