export const groceryMigration = {
  version: 9,
  name: "grocery",
  sql: `
    CREATE TABLE grocery_lists (
      id uuid PRIMARY KEY,
      household_id uuid NOT NULL REFERENCES households(id) ON DELETE CASCADE,
      name text NOT NULL CHECK (name = btrim(name) AND char_length(name) BETWEEN 1 AND 100),
      tag text CHECK (tag = lower(btrim(tag)) AND char_length(tag) BETWEEN 1 AND 40),
      created_by uuid NOT NULL REFERENCES users(id),
      completed_at timestamptz,
      completed_by uuid REFERENCES users(id),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CHECK ((completed_at IS NULL) = (completed_by IS NULL))
    );
    CREATE INDEX grocery_lists_household_idx ON grocery_lists(household_id, created_at DESC);
    CREATE INDEX grocery_lists_tag_idx ON grocery_lists(household_id, tag) WHERE tag IS NOT NULL;

    CREATE TABLE grocery_items (
      id uuid PRIMARY KEY,
      list_id uuid NOT NULL REFERENCES grocery_lists(id) ON DELETE CASCADE,
      name text NOT NULL CHECK (name = btrim(name) AND char_length(name) BETWEEN 1 AND 100),
      quantity text CHECK (quantity = btrim(quantity) AND char_length(quantity) BETWEEN 1 AND 40),
      category text CHECK (category = btrim(category) AND char_length(category) BETWEEN 1 AND 40),
      added_by uuid NOT NULL REFERENCES users(id),
      checked_at timestamptz,
      checked_by uuid REFERENCES users(id),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CHECK ((checked_at IS NULL) = (checked_by IS NULL))
    );
    CREATE INDEX grocery_items_list_id_idx ON grocery_items(list_id);
  `,
} as const;
