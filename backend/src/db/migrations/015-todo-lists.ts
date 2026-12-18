export const todoListsMigration = {
  version: 15,
  name: "todo-lists",
  sql: `
    ALTER TABLE todo_lists
      DROP CONSTRAINT todo_lists_household_id_key,
      ADD COLUMN name text NOT NULL DEFAULT 'General',
      ADD COLUMN is_default boolean NOT NULL DEFAULT true;

    ALTER TABLE todo_lists
      ALTER COLUMN name DROP DEFAULT,
      ALTER COLUMN is_default SET DEFAULT false,
      ADD CHECK (name = btrim(name) AND char_length(name) BETWEEN 1 AND 200),
      ADD CHECK (NOT is_default OR name = 'General');

    CREATE UNIQUE INDEX todo_lists_household_name_idx
      ON todo_lists (household_id, lower(name));
    CREATE UNIQUE INDEX todo_lists_default_idx
      ON todo_lists (household_id) WHERE is_default;

    INSERT INTO todo_lists (household_id, name, is_default)
      SELECT id, 'General', true FROM households
      WHERE NOT EXISTS (SELECT 1 FROM todo_lists WHERE household_id = households.id);

    CREATE FUNCTION create_default_todo_list() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      INSERT INTO todo_lists (household_id, name, is_default)
        VALUES (NEW.id, 'General', true);
      RETURN NEW;
    END;
    $$;
    CREATE TRIGGER household_default_todo_list AFTER INSERT ON households
      FOR EACH ROW EXECUTE FUNCTION create_default_todo_list();

    CREATE FUNCTION protect_default_todo_list() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF EXISTS (SELECT 1 FROM households WHERE id = OLD.household_id) THEN
        RAISE EXCEPTION 'Cannot remove the default to-do list' USING ERRCODE = '23514';
      END IF;
      RETURN OLD;
    END;
    $$;
    CREATE TRIGGER protect_default_todo_list
      BEFORE DELETE OR UPDATE OF household_id, is_default ON todo_lists
      FOR EACH ROW WHEN (OLD.is_default) EXECUTE FUNCTION protect_default_todo_list();
  `,
} as const;
