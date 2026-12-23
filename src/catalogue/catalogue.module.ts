
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { CatalogueController } from './catalogue.controller.js';
import { CatalogueService } from './catalogue.service.js';

import {
  Catalogue,
  CatalogueSchema,
} from './schemas/catalogue.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Catalogue.name,
        schema: CatalogueSchema,
      },
    ]),
  ],
  controllers: [CatalogueController],
  providers: [CatalogueService],
  exports: [CatalogueService],
})
export class CatalogueModule {}
