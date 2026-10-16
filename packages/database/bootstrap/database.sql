-- Creates one Travel OS database owned by tos_owner (psql variable :dbname). Run by a cluster administrator
-- after roles.sql. Nobody but the listed roles may connect; runtime roles get no CREATE or TEMPORARY.
SET client_min_messages = warning;
SELECT format('CREATE DATABASE %I OWNER tos_owner ENCODING ''UTF8'' TEMPLATE template0', :'dbname')
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = :'dbname') \gexec
SELECT format('REVOKE ALL ON DATABASE %I FROM PUBLIC', :'dbname') \gexec
SELECT format('GRANT CONNECT ON DATABASE %I TO tos_migrator, app_api, app_auth, app_ingress, app_worker, app_field, app_portal, app_reporting, app_relay', :'dbname') \gexec

\connect :dbname
-- Large objects live outside row-level security: nobody but administrators may create them.
REVOKE EXECUTE ON FUNCTION pg_catalog.lo_creat(integer), pg_catalog.lo_create(oid), pg_catalog.lo_from_bytea(oid, bytea) FROM PUBLIC;
