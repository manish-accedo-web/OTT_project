
import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { Request } from 'express';

import { WatchProgressService } from './watch-progress.service.js';

import { SaveWatchProgressDto } from './dto/save-watch-progress.dto.js';

import { AccessTokenGuard } from '../auth/guards/access-token/access-token.guard.js';

interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    email: string;
    subscriptionTier: string;
  };
}

@Controller('api/v1/watch-progress')
@UseGuards(AccessTokenGuard)
export class WatchProgressController {
  constructor(
    private readonly watchProgressService: WatchProgressService,
  ) {}

  // Save or update progress.
  @Post()
  async saveProgress(
    @Req() req: AuthenticatedRequest,
    @Body() dto: SaveWatchProgressDto,
  ) {
    return this.watchProgressService.saveProgress(
      req.user.userId,
      dto,
    );
  }

  // Static route must be before :titleId.
  @Get('continue-watching')
  async getContinueWatching(
    @Req() req: AuthenticatedRequest,
  ) {
    return this.watchProgressService.getContinueWatching(
      req.user.userId,
    );
  }

  // Get progress for a title.
  @Get(':titleId')
  async getProgress(
    @Req() req: AuthenticatedRequest,
    @Param('titleId') titleId: string,
  ) {
    return this.watchProgressService.getProgress(
      req.user.userId,
      titleId,
    );
  }
}
