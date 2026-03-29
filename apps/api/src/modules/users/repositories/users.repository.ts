import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq, inArray } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { users } from '@database/schema';
import { NewUser, User } from '../interfaces';

@Injectable()
export class UsersRepository {
  private readonly logger = new Logger(UsersRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async create(data: NewUser): Promise<User> {
    const [user] = await this.db.insert(users).values(data).returning();
    this.logger.log(`User created: ${user.userId}`);
    return user;
  }

  async findById(userId: string): Promise<User | undefined> {
    const [user] = await this.db.select().from(users).where(eq(users.userId, userId)).limit(1);
    return user;
  }

  async findByEmail(email: string): Promise<User | undefined> {
    const [user] = await this.db.select().from(users).where(eq(users.email, email)).limit(1);
    return user;
  }

  async findByResetToken(hashedToken: string): Promise<User | undefined> {
    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.resetToken, hashedToken))
      .limit(1);
    return user;
  }

  async findAll(page: number = 1, limit: number = 20): Promise<{ data: User[]; total: number }> {
    const offset = (page - 1) * limit;

    const [data, countResult] = await Promise.all([
      this.db.select().from(users).limit(limit).offset(offset).orderBy(users.createdAt),
      this.db.select({ count: users.userId }).from(users),
    ]);

    return { data, total: countResult.length };
  }

  async update(userId: string, data: Partial<NewUser>): Promise<User | undefined> {
    const [user] = await this.db
      .update(users)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(users.userId, userId))
      .returning();
    return user;
  }

  async delete(userId: string): Promise<boolean> {
    const result = await this.db.delete(users).where(eq(users.userId, userId)).returning();
    return result.length > 0;
  }

  async findByRoles(
    roles: ('consumer' | 'staff' | 'manager' | 'admin')[],
  ): Promise<Pick<User, 'userId' | 'email' | 'role'>[]> {
    return this.db
      .select({ userId: users.userId, email: users.email, role: users.role })
      .from(users)
      .where(inArray(users.role, roles));
  }
}
