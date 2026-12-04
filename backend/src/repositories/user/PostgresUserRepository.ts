import { DatabaseService } from "../../db/DatabaseService";
import type { IUser, IUserCredentials, UserRole } from "../../models/user";
import type { ICreateUser } from "./ICreateUser";
import type { IUserRepository } from "./IUserRepository";

interface IUserRow {
  id: string;
  household_id: string | null;
  email: string;
  display_name: string;
  role: UserRole;
  created_at: Date;
}

const userColumns = "id, household_id, email, display_name, role, created_at";

function publicUser(row: IUserRow): IUser {
  return {
    id: row.id,
    householdId: row.household_id,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    createdAt: row.created_at.toISOString(),
  };
}

export class PostgresUserRepository implements IUserRepository {
  private get pool() {
    return DatabaseService.connection;
  }

  async create(input: ICreateUser): Promise<IUser> {
    const result = await this.pool.query<IUserRow>(
      `INSERT INTO users (id, household_id, email, display_name, role, password_hash)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING ${userColumns}`,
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
      `SELECT ${userColumns}, password_hash FROM users WHERE email = $1`,
      [email],
    );
    const row = result.rows[0];
    return row
      ? { user: publicUser(row), passwordHash: row.password_hash }
      : null;
  }

  async findById(id: string): Promise<IUser | null> {
    const result = await this.pool.query<IUserRow>(
      `SELECT ${userColumns} FROM users WHERE id = $1`,
      [id],
    );
    return result.rows[0] ? publicUser(result.rows[0]) : null;
  }
}
