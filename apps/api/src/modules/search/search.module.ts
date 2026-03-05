import { Module } from '@nestjs/common';
import { SEARCH_ENGINE } from './interfaces';
import { PostgresFtsEngine } from './repositories';
import { SearchService } from './services';
import { SearchController } from './controllers';

@Module({
  controllers: [SearchController],
  providers: [
    {
      provide: SEARCH_ENGINE,
      useClass: PostgresFtsEngine,
    },
    SearchService,
  ],
  exports: [SearchService],
})
export class SearchModule {}
