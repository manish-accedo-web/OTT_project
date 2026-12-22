
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AuthModule } from '../auth/auth.module.js';

import { WatchProgressController } from './watch-progress.controller.js';
import { WatchProgressService } from './watch-progress.service.js';

import {
  WatchProgress,
  WatchProgressSchema,
} from './schemas/watch-progress.schema.js';

@Module({
  imports: [
    AuthModule,

    MongooseModule.forFeature([
      {
        name: WatchProgress.name,
        schema: WatchProgressSchema,
      },
    ]),
  ],

  controllers: [
    WatchProgressController,
  ],

  providers: [
    WatchProgressService,
  ],

  exports: [
    WatchProgressService,
  ],
})
export class WatchProgressModule {}
