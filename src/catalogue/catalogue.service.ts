
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import {
  Catalogue,
  CatalogueDocument,
  ContentType,
} from './schemas/catalogue.schema.js';

import { SubscriptionTier } from '../auth/schemas/user.schema/user.schema.js';

const TIER_LEVEL: Record<SubscriptionTier, number> = {
  [SubscriptionTier.FREE]: 0,
  [SubscriptionTier.BASIC]: 1,
  [SubscriptionTier.PREMIUM]: 2,
};

@Injectable()
export class CatalogueService {
  constructor(
    @InjectModel(Catalogue.name)
    private readonly catalogueModel: Model<CatalogueDocument>,
  ) {}

  // Get all active catalogue titles.
  async findAll() {
    return this.catalogueModel
      .find({ isActive: true })
      .sort({ createdAt: -1 })
      .exec();
  }

  // Get a particular title.
  async findOne(titleId: string) {
    const title = await this.catalogueModel
      .findOne({
        titleId,
        isActive: true,
      })
      .exec();

    if (!title) {
      throw new NotFoundException(
        'Catalogue title not found',
      );
    }

    return title;
  }

  // Check subscription entitlement for playback.
  async assertCanAccess(
    titleId: string,
    userTier: SubscriptionTier,
    episodeId?: string,
  ) {
    const title = await this.findOne(titleId);

    if (
      TIER_LEVEL[userTier] <
      TIER_LEVEL[title.requiredTier]
    ) {
      throw new ForbiddenException(
        `This content requires ${title.requiredTier} subscription`,
      );
    }

    if (title.contentType === ContentType.MOVIE) {
      if (episodeId) {
        throw new BadRequestException(
          'Movies do not have episodes',
        );
      }
    }

    if (title.contentType === ContentType.SERIES) {
      if (!episodeId) {
        throw new BadRequestException(
          'Episode ID is required for series playback',
        );
      }

      const episodeExists = title.episodes.some(
        (episode) => episode.episodeId === episodeId,
      );

      if (!episodeExists) {
        throw new NotFoundException(
          'Episode not found',
        );
      }
    }

    return {
      allowed: true,
      titleId: title.titleId,
      name: title.name,
      requiredTier: title.requiredTier,
      userTier,
      episodeId: episodeId ?? null,
    };
  }

  // Insert or update catalogue seed data.
  async seedCatalogue() {
    const seedData = [
      {
        titleId: 'movie101',
        name: 'The Last Horizon',
        description: 'An adventure beyond the known world.',
        contentType: ContentType.MOVIE,
        requiredTier: SubscriptionTier.FREE,
        durationSeconds: 7200,
        episodes: [],
        isActive: true,
      },
      {
        titleId: 'movie102',
        name: 'Beyond The Stars',
        description: 'A science fiction adventure.',
        contentType: ContentType.MOVIE,
        requiredTier: SubscriptionTier.BASIC,
        durationSeconds: 8400,
        episodes: [],
        isActive: true,
      },
      {
        titleId: 'movie103',
        name: 'The Final Kingdom',
        description: 'An exclusive fantasy movie.',
        contentType: ContentType.MOVIE,
        requiredTier: SubscriptionTier.PREMIUM,
        durationSeconds: 9000,
        episodes: [],
        isActive: true,
      },
      {
        titleId: 'series101',
        name: 'The Hidden Code',
        description: 'A technology thriller series.',
        contentType: ContentType.SERIES,
        requiredTier: SubscriptionTier.BASIC,
        episodes: [
          {
            episodeId: 'episode101',
            name: 'The Beginning',
            durationSeconds: 2400,
          },
          {
            episodeId: 'episode102',
            name: 'The Discovery',
            durationSeconds: 2700,
          },
        ],
        isActive: true,
      },
      {
        titleId: 'series102',
        name: 'Dark Dimensions',
        description: 'An exclusive mystery series.',
        contentType: ContentType.SERIES,
        requiredTier: SubscriptionTier.PREMIUM,
        episodes: [
          {
            episodeId: 'episode201',
            name: 'The Arrival',
            durationSeconds: 2500,
          },
          {
            episodeId: 'episode202',
            name: 'The Secret',
            durationSeconds: 2800,
          },
        ],
        isActive: true,
      },
    ];

    const operations = seedData.map((item) => ({
      updateOne: {
        filter: {
          titleId: item.titleId,
        },
        update: {
          $set: item,
        },
        upsert: true,
      },
    }));

    const result =
      await this.catalogueModel.bulkWrite(operations);

    return {
      message: 'Catalogue seed completed',
      inserted: result.upsertedCount,
      modified: result.modifiedCount,
    };
  }
}
