import { Module } from '@nestjs/common';
import { CategoriesController, ProductsController } from './controllers';
import { CategoriesService, ProductsService } from './services';
import { CategoriesRepository, ProductsRepository } from './repositories';
import { ApprovalsModule } from '@modules/approvals/approvals.module';

@Module({
  imports: [ApprovalsModule],
  controllers: [CategoriesController, ProductsController],
  providers: [CategoriesService, ProductsService, CategoriesRepository, ProductsRepository],
  exports: [CategoriesService, ProductsService, CategoriesRepository, ProductsRepository],
})
export class ProductsModule {}
