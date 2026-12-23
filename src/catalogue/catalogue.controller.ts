
import {
  Controller,
  Get,
  Param,
} from '@nestjs/common';

import { CatalogueService } from './catalogue.service.js';

@Controller('api/v1/catalogue')
export class CatalogueController {
  constructor(
    private readonly catalogueService: CatalogueService,
  ) {}

  // Get all active titles.
  @Get()
  async getCatalogue() {
    return this.catalogueService.findAll();
  }

  // Get a particular title.
  @Get(':titleId')
  async getTitle(
    @Param('titleId') titleId: string,
  ) {
    return this.catalogueService.findOne(titleId);
  }
}
