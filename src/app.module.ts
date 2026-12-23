import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.ts';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule } from '@nestjs/config';
import { RedisModule } from './redis/redis.module.js';
import { WatchProgressModule } from './watch-progress/watch-progress.module.js';
import { CatalogueModule } from './catalogue/catalogue.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    AuthModule,
    MongooseModule.forRoot(process.env.MONGODB_URI as string, {}),
    RedisModule,
    WatchProgressModule,
    CatalogueModule
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
