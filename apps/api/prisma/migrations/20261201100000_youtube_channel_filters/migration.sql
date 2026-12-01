-- AlterTable
ALTER TABLE "youtube_channel_sources"
ADD COLUMN "include_keywords" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "exclude_keywords" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "allowed_types" TEXT[] NOT NULL DEFAULT ARRAY['live', 'highlights', 'interview', 'squad', 'video']::TEXT[],
ADD COLUMN "max_videos_per_sync" INTEGER NOT NULL DEFAULT 50;
