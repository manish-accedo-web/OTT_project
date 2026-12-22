import {
  Prop,
  Schema,
  SchemaFactory,
} from '@nestjs/mongoose';

import {
  HydratedDocument,
  Types,
} from 'mongoose';

export type WatchProgressDocument =
  HydratedDocument<WatchProgress>;

@Schema({
  timestamps: true,
  versionKey: false,
})
export class WatchProgress {
  @Prop({
    type: Types.ObjectId,
    ref: 'User',
    required: true,
  })
  userId: Types.ObjectId;

  @Prop({
    type: String,
    required: true,
    trim: true,
  })
  titleId: string;

  @Prop({
    type: String,
    trim: true,
  })
  episodeId?: string;

  @Prop({
    type: String,
    required: true,
  })
  contentKey: string;

  @Prop({
    type: Number,
    required: true,
    min: 0,
  })
  positionSeconds: number;

  @Prop({
    type: Number,
    required: true,
    min: 1,
  })
  durationSeconds: number;

  @Prop({
    type: Boolean,
    default: false,
  })
  completed: boolean;
}

export const WatchProgressSchema =
  SchemaFactory.createForClass(WatchProgress);

// One progress document per user and content item.
WatchProgressSchema.index(
  {
    userId: 1,
    contentKey: 1,
  },
  {
    unique: true,
  },
);

// Optimized Continue Watching query.
WatchProgressSchema.index({
  userId: 1,
  completed: 1,
  updatedAt: -1,
});