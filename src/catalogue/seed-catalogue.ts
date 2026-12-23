
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { CatalogueService } from './catalogue.service.js';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(
    AppModule,
  );

  try {
    const catalogueService =
      app.get(CatalogueService);

    const result =
      await catalogueService.seedCatalogue();

    console.log(result);
  } finally {
    await app.close();
  }
}

bootstrap().catch((error) => {
  console.error('Catalogue seeding failed:', error);
  process.exit(1);
});
