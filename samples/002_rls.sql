-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

alter table organizations enable row level security;
alter table organization_members enable row level security;
alter table subscriptions enable row level security;
alter table clients enable row level security;
alter table component_catalog enable row level security;
alter table projects enable row level security;
alter table project_components enable row level security;
alter table project_calculations enable row level security;
alter table quotes enable row level security;
alter table maintenance_orders enable row level security;
alter table project_monitoring enable row level security;
alter table project_documents enable row level security;

-- Helper function
create or replace function my_organizations()
returns setof uuid as $$
  select organization_id from organization_members where user_id = auth.uid()
$$ language sql security definer stable;

-- organizations
create policy "ver propias orgs" on organizations
  for select using (id in (select my_organizations()));

-- organization_members
create policy "ver miembros de mi org" on organization_members
  for select using (organization_id in (select my_organizations()));

-- subscriptions
create policy "ver suscripción de mi org" on subscriptions
  for select using (organization_id in (select my_organizations()));

-- clients
create policy "ver clientes de mi org" on clients
  for all using (organization_id in (select my_organizations()));

-- component_catalog (globales o de mi org)
create policy "ver catálogo" on component_catalog
  for select using (organization_id is null or organization_id in (select my_organizations()));

create policy "gestionar catálogo propio" on component_catalog
  for all using (organization_id in (select my_organizations()));

-- projects
create policy "gestionar proyectos de mi org" on projects
  for all using (organization_id in (select my_organizations()));

-- project_components
create policy "gestionar componentes de mis proyectos" on project_components
  for all using (
    project_id in (select id from projects where organization_id in (select my_organizations()))
  );

-- project_calculations
create policy "gestionar cálculos de mis proyectos" on project_calculations
  for all using (
    project_id in (select id from projects where organization_id in (select my_organizations()))
  );

-- quotes
create policy "gestionar cotizaciones de mi org" on quotes
  for all using (organization_id in (select my_organizations()));

-- maintenance_orders
create policy "gestionar órdenes de mi org" on maintenance_orders
  for all using (organization_id in (select my_organizations()));

-- project_monitoring
create policy "gestionar monitoreo de mis proyectos" on project_monitoring
  for all using (
    project_id in (select id from projects where organization_id in (select my_organizations()))
  );

-- project_documents
create policy "gestionar documentos de mis proyectos" on project_documents
  for all using (
    project_id in (select id from projects where organization_id in (select my_organizations()))
  );
