
import {
  Prop,
  Schema,
  SchemaFactory,
} from '@nestjs/mongoose';

import { HydratedDocument } from 'mongoose';
import { SubscriptionTier } from '../../auth/schemas/user.schema/user.schema.js';

export enum ContentType {
  MOVIE = 'MOVIE',
  SERIES = 'SERIES',
}

@Schema({
  _id: false,
})
export class CatalogueEpisode {
  @Prop({
    required: true,
    trim: true,
  })
  episodeId: string;

  @Prop({
    required: true,
    trim: true,
  })
  name: string;

  @Prop({
    required: true,
    min: 1,
  })
  durationSeconds: number;
}

export const CatalogueEpisodeSchema =
  SchemaFactory.createForClass(CatalogueEpisode);

export type CatalogueDocument =
  HydratedDocument<Catalogue>;

@Schema({
  timestamps: true,
  versionKey: false,
})
export class Catalogue {
  @Prop({
    required: true,
    unique: true,
    trim: true,
  })
  titleId: string;

  @Prop({
    required: true,
    trim: true,
  })
  name: string;

  @Prop({
    required: true,
    trim: true,
  })
  description: string;

  @Prop({
    type: String,
    enum: ContentType,
    required: true,
  })
  contentType: ContentType;

  @Prop({
    type: String,
    enum: SubscriptionTier,
    required: true,
    default: SubscriptionTier.FREE,
  })
  requiredTier: SubscriptionTier;

  @Prop({
    type: Number,
    min: 1,
  })
  durationSeconds?: number;

  @Prop({
    type: [CatalogueEpisodeSchema],
    default: [],
  })
  episodes: CatalogueEpisode[];

  @Prop({
    type: Boolean,
    default: true,
  })
  isActive: boolean;
}

export const CatalogueSchema =
  SchemaFactory.createForClass(Catalogue);

CatalogueSchema.index({
  requiredTier: 1,
  isActive: 1,
});
