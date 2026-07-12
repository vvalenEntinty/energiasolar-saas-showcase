# EnergiaSolar SaaS (GestiónSolar) — Showcase

SaaS multi-tenant en producción para empresas instaladoras de paneles solares. Cada empresa gestiona sus proyectos, calcula la producción energética estimada, genera cotizaciones y monitorea la producción real de sus instalaciones — todo desde un panel con subdominio propio.

Este repo es una **muestra**: el código completo es privado porque es un producto propio en producción con clientes pagando. Acá comparto la arquitectura y algunos fragmentos representativos.

## Qué hace

- Multi-tenant real con Row Level Security de Postgres — cada empresa ve únicamente sus propios datos
- Cálculo de producción solar estimada vía la API pública **PVGIS** (Comisión Europea)
- Cotizaciones en PDF, catálogo de componentes, CRM de clientes
- Monitoreo de producción real vs. estimada (integra con inversores SolarEdge / Fronius / Huawei)
- Billing con MercadoPago / Paddle

## Mi rol

Diseño y desarrollo end-to-end: schema de base de datos y políticas RLS, integración con APIs externas (PVGIS, inversores), frontend completo, billing.

## Stack

Next.js 16 · React 19 · TypeScript · Supabase (Postgres, Auth, Storage, RLS) · Tailwind v4 · Leaflet · Recharts · React-PDF · Vitest · Sentry

## Capturas

<p float="left">
  <img src="screenshots/hero.png" width="600" alt="GestiónSolar" />
</p>
<p float="left">
  <img src="screenshots/gestionsolar-carrusel-01.png" width="260" alt="Panel de proyectos" />
  <img src="screenshots/gestionsolar-carrusel-02.png" width="260" alt="Cálculo de producción" />
  <img src="screenshots/gestionsolar-carrusel-03.png" width="260" alt="Monitoreo" />
</p>

## Código de muestra

- [`samples/002_rls.sql`](samples/002_rls.sql) — políticas RLS completas del multi-tenancy: cada tabla queda aislada por organización usando una función helper (`my_organizations()`), sin duplicar esa lógica en el frontend.
- [`samples/pvgis.ts`](samples/pvgis.ts) — integración con la API de PVGIS para calcular producción energética estimada según ubicación, orientación e inclinación de los paneles.
- [`samples/server.ts`](samples/server.ts) — cliente de Supabase server-side con manejo de cookies para el App Router de Next.js.

---

¿Querés ver más código o una demo en vivo? [Contactame](https://www.linkedin.com/in/valentin-gonzalo-fiaccola-b0ab92369/).
