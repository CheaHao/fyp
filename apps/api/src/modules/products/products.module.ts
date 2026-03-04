import { Module } from '@nestjs/common';
import { CategoriesController, ProductsController } from './controllers';
import { CategoriesService, ProductsService } from './services';
import { CategoriesRepository, ProductsRepository } from './repositories';

@Module({
  controllers: [CategoriesController, ProductsController],
  providers: [CategoriesService, ProductsService, CategoriesRepository, ProductsRepository],
  exports: [CategoriesService, ProductsService, CategoriesRepository, ProductsRepository],
})
export class ProductsModule {}
