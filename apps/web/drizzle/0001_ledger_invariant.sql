-- Rule R1 (docs/02-DATA-MODEL.md): ledger entries of one transaction must sum to 0.
-- Deferred constraint trigger: checked at COMMIT, so entries can be inserted one by one inside a DB transaction.
CREATE FUNCTION check_ledger_balanced() RETURNS trigger AS $$
DECLARE
  tx uuid;
  total bigint;
  n integer;
BEGIN
  tx := COALESCE(NEW.transaction_id, OLD.transaction_id);
  SELECT COALESCE(SUM(amount), 0), COUNT(*) INTO total, n FROM ledger_entry WHERE transaction_id = tx;
  IF n > 0 AND total <> 0 THEN
    RAISE EXCEPTION 'ledger_entry amounts for transaction % must sum to 0 (got %)', tx, total
      USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER ledger_entry_balanced
  AFTER INSERT OR UPDATE OR DELETE ON ledger_entry
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION check_ledger_balanced();
