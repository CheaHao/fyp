import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { userPreferences } from '@database/schema';
import { UserPreference, NewUserPreference } from '../interfaces';

@Injectable()
export class PreferencesRepository {
  private readonly logger = new Logger(PreferencesRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async findByUserId(userId: string): Promise<UserPreference | undefined> {
    const [pref] = await this.db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.userId, userId))
      .limit(1);
    return pref;
  }

  async create(data: NewUserPreference): Promise<UserPreference> {
    const [pref] = await this.db.insert(userPreferences).values(data).returning();
    this.logger.log(`Preferences created for user: ${data.userId}`);
    return pref;
  }

  async upsert(userId: string, data: Partial<NewUserPreference>): Promise<UserPreference> {
    const [pref] = await this.db
      .insert(userPreferences)
      .values({ userId, ...data })
      .onConflictDoUpdate({
        target: userPreferences.userId,
        set: {
          ...data,
          updatedAt: new Date(),
        },
      })
      .returning();
    return pref;
  }
}
