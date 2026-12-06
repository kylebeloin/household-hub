import { Database } from "../../db/Database";
import type { IUser, IUserCredentials, UserRole } from "../../models/user";
import type { IUserSettings } from "../../models/user-settings";
import { defaultSettings, settingsJson } from "../user-settings";
import type { ICreateUser } from "./ICreateUser";
import type { IUserRepository } from "./IUserRepository";

interface IUserRow {
  id: string;
  household_id: string | null;
  email: string;
  display_name: string;
  role: UserRole;
  created_at: Date;
  settings?: IUserSettings;
}

const insertedColumns =
  "id, household_id, email, display_name, role, created_at";
const userColumns = `u.id, u.household_id, u.email, u.display_name, u.role, u.created_at, ${settingsJson} AS settings`;
const userSource = "users u LEFT JOIN user_settings s ON s.user_id = u.id";

function publicUser(row: IUserRow): IUser {
  return {
    id: row.id,
    householdId: row.household_id,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    createdAt: row.created_at.toISOString(),
    settings: row.settings ?? defaultSettings,
  };
}

export class PostgresUserRepository implements IUserRepository {
  private get pool() {
    return Database.connection;
  }

  async create(input: ICreateUser): Promise<IUser> {
    const result = await this.pool.query<IUserRow>(
      `INSERT INTO users (id, household_id, email, display_name, role, password_hash)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING ${insertedColumns}`,
      [
        input.id,
        input.householdId,
        input.email,
        input.displayName,
        input.role,
        input.passwordHash,
      ],
    );
    return publicUser(result.rows[0]);
  }

  async findByEmail(email: string): Promise<IUserCredentials | null> {
    const result = await this.pool.query<IUserRow & { password_hash: string }>(
      `SELECT ${userColumns}, u.password_hash FROM ${userSource} WHERE u.email = $1`,
      [email],
    );
    const row = result.rows[0];
    return row
      ? { user: publicUser(row), passwordHash: row.password_hash }
      : null;
  }

  async findById(id: string): Promise<IUser | null> {
    const result = await this.pool.query<IUserRow>(
      `SELECT ${userColumns} FROM ${userSource} WHERE u.id = $1`,
      [id],
    );
    return result.rows[0] ? publicUser(result.rows[0]) : null;
  }
}
