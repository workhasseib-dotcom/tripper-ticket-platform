-- One schema per bounded context (04 §1), all owned by tos_owner. No grants here: each table migration
-- grants exactly what each runtime role needs (fail closed until then).
REVOKE ALL ON SCHEMA public FROM PUBLIC;

CREATE SCHEMA tenancy;
CREATE SCHEMA iam;
CREATE SCHEMA audit;
CREATE SCHEMA rules;
CREATE SCHEMA customer;
CREATE SCHEMA catalog;
CREATE SCHEMA supply;
CREATE SCHEMA sales;
CREATE SCHEMA quote;
CREATE SCHEMA booking;
CREATE SCHEMA ops;
CREATE SCHEMA pay;
CREATE SCHEMA fin;
CREATE SCHEMA fx;
CREATE SCHEMA comm;
CREATE SCHEMA doc;
CREATE SCHEMA integ;
CREATE SCHEMA intake;
CREATE SCHEMA wf;
CREATE SCHEMA ai;
CREATE SCHEMA report;
CREATE SCHEMA outbox;
CREATE SCHEMA platform;

-- Table classification: every table outside `sys` must be registered; the conformance check applies the
-- tenant rules (RLS ENABLE + FORCE, policy, UNIQUE (tenant_id, id), composite FKs) to class 'tenant'.
CREATE TABLE sys.table_class (
  schema_name text NOT NULL,
  table_name  text NOT NULL,
  class       text NOT NULL CHECK (class IN ('tenant', 'global', 'technical')),
  reason      text NOT NULL CHECK (length(reason) > 0),
  PRIMARY KEY (schema_name, table_name)
);

-- Functions are not executable by PUBLIC unless granted explicitly (PostgreSQL's default is the opposite).
ALTER DEFAULT PRIVILEGES FOR ROLE tos_owner REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE tos_owner REVOKE ALL ON TABLES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE tos_owner REVOKE ALL ON SEQUENCES FROM PUBLIC;
