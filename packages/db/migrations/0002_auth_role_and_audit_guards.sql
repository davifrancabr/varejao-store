ALTER TABLE users
  ALTER COLUMN role SET DEFAULT 'customer',
  ADD CONSTRAINT users_role_check
    CHECK (role IS NULL OR role IN ('customer', 'admin', 'manager', 'stock_clerk', 'sales'));

CREATE OR REPLACE FUNCTION prevent_append_only_mutation()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Table % is append-only', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_logs_append_only
BEFORE UPDATE OR DELETE ON audit_logs
FOR EACH ROW EXECUTE FUNCTION prevent_append_only_mutation();
