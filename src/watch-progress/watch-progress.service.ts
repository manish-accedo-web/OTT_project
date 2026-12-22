
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import {
  WatchProgress,
  WatchProgressDocument,
} from './schemas/watch-progress.schema.js';

import { SaveWatchProgressDto } from './dto/save-watch-progress.dto.js';

@Injectable()
export class WatchProgressService {
  constructor(
    @InjectModel(WatchProgress.name)
    private readonly watchProgressModel: Model<WatchProgressDocument>,
  ) {}

  // 1. Save or update watch progress
  async saveProgress(
    userId: string,
    dto: SaveWatchProgressDto,
  ) {
    const {
      titleId,
      episodeId,
      positionSeconds,
      durationSeconds,
    } = dto;

    if (positionSeconds > durationSeconds) {
      throw new BadRequestException(
        'Playback position cannot exceed video duration',
      );
    }

    // Identify the movie or individual episode.
    const contentKey = episodeId
      ? `episode:${titleId}:${episodeId}`
      : `movie:${titleId}`;

    // A content item is completed at 90%.
    const completed =
      positionSeconds / durationSeconds >= 0.9;

    const updateData: Partial<WatchProgress> = {
      userId: userId as any,
      titleId,
      contentKey,
      positionSeconds,
      durationSeconds,
      completed,
    };

    // Avoid storing undefined episodeId.
    if (episodeId) {
      updateData.episodeId = episodeId;
    }

    const progress =
      await this.watchProgressModel.findOneAndUpdate(
        {
          userId,
          contentKey,
        },
        {
          $set: updateData,
        },
        {
          new: true,
          upsert: true,
          runValidators: true,
          setDefaultsOnInsert: true,
        },
      ).exec();

    return {
      message: 'Watch progress saved successfully',
      progress,
    };
  }

  // 2. Get progress for a particular title.
  // Returns all episode records belonging to the title.
  async getProgress(
    userId: string,
    titleId: string,
  ) {
    const progress =
      await this.watchProgressModel
        .find({
          userId,
          titleId,
        })
        .sort({
          updatedAt: -1,
        })
        .exec();

    if (progress.length === 0) {
      throw new NotFoundException(
        'Watch progress not found for this title',
      );
    }

    return {
      titleId,
      count: progress.length,
      progress,
    };
  }

  // 3. Get Continue Watching items.
  async getContinueWatching(userId: string) {
    const progress =
      await this.watchProgressModel
        .find({
          userId,
          completed: false,
          positionSeconds: {
            $gt: 0,
          },
        })
        .sort({
          updatedAt: -1,
        })
        .limit(20)
        .exec();

    return {
      count: progress.length,
      items: progress,
    };
  }
}
