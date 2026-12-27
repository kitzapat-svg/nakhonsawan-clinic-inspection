import { eq } from 'drizzle-orm';
import type { AppDb } from '../db';
import { officers } from '../db/schema';

export class OfficerRepository {
  constructor(private readonly db: AppDb) {}

  async findByUsername(username: string) {
    const rows = await this.db
      .select()
      .from(officers)
      .where(eq(officers.username, username.trim().toLowerCase()))
      .limit(1);
    return rows[0] ?? null;
  }

  async findById(id: string) {
    const rows = await this.db.select().from(officers).where(eq(officers.id, id)).limit(1);
    return rows[0] ?? null;
  }

  async listActive() {
    return this.db
      .select({
        id: officers.id,
        username: officers.username,
        fullName: officers.fullName,
        position: officers.position,
        role: officers.role,
      })
      .from(officers)
      .where(eq(officers.isActive, true));
  }
}
