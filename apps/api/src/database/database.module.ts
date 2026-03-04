import { Global, Module } from '@nestjs/common';
import { drizzleProvider, redisProvider } from './database.providers';

@Global()
@Module({
  providers: [drizzleProvider, redisProvider],
  exports: [drizzleProvider, redisProvider],
})
export class DatabaseModule {}
