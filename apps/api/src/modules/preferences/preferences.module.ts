import { Module } from '@nestjs/common';
import { DatabaseModule } from '@database/database.module';
import { PreferencesController } from './controllers';
import { PreferencesService } from './services';
import { PreferencesRepository } from './repositories';

@Module({
  imports: [DatabaseModule],
  controllers: [PreferencesController],
  providers: [PreferencesService, PreferencesRepository],
  exports: [PreferencesService],
})
export class PreferencesModule {}
