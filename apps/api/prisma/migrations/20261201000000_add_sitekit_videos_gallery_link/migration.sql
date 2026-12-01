-- AlterTable
ALTER TABLE "gallery_media" ADD COLUMN "link_url" TEXT;

-- AlterTable
ALTER TABLE "site_settings" ADD COLUMN "site_kit" JSONB NOT NULL DEFAULT '{}';

-- CreateTable
CREATE TABLE "youtube_channel_sources" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "channel_id" TEXT NOT NULL,
    "handle" TEXT,
    "team_name" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "last_synced_at" TIMESTAMP(3),
    "last_status" TEXT,
    "last_error" TEXT,
    "videos_imported" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "youtube_channel_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cricket_videos" (
    "id" TEXT NOT NULL,
    "youtube_video_id" TEXT NOT NULL,
    "channel_source_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "thumbnail_url" TEXT,
    "embed_url" TEXT NOT NULL,
    "video_type" TEXT NOT NULL DEFAULT 'video',
    "team_tag" TEXT,
    "player_tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "match_id" TEXT,
    "is_geo_blocked_pk" BOOLEAN NOT NULL DEFAULT false,
    "is_visible" BOOLEAN NOT NULL DEFAULT true,
    "published_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cricket_videos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "youtube_channel_sources_channel_id_key" ON "youtube_channel_sources"("channel_id");

-- CreateIndex
CREATE INDEX "youtube_channel_sources_enabled_idx" ON "youtube_channel_sources"("enabled");

-- CreateIndex
CREATE UNIQUE INDEX "cricket_videos_youtube_video_id_key" ON "cricket_videos"("youtube_video_id");

-- CreateIndex
CREATE INDEX "cricket_videos_video_type_idx" ON "cricket_videos"("video_type");

-- CreateIndex
CREATE INDEX "cricket_videos_team_tag_idx" ON "cricket_videos"("team_tag");

-- CreateIndex
CREATE INDEX "cricket_videos_published_at_idx" ON "cricket_videos"("published_at");

-- CreateIndex
CREATE INDEX "cricket_videos_is_visible_is_geo_blocked_pk_idx" ON "cricket_videos"("is_visible", "is_geo_blocked_pk");

-- AddForeignKey
ALTER TABLE "cricket_videos" ADD CONSTRAINT "cricket_videos_channel_source_id_fkey" FOREIGN KEY ("channel_source_id") REFERENCES "youtube_channel_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;
