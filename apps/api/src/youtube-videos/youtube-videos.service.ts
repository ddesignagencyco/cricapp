import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  createPaginatedResponse,
  getPaginationOffset,
} from '../common/pagination/pagination.util.js';
import { OFFICIAL_CRICKET_CHANNELS } from './youtube-channels.seed.js';
import {
  classifyVideoType,
  isCricketVideo,
  isGeoBlockedInPakistan,
  parseYoutubeAtomXml,
  type ParsedYoutubeEntry,
} from './youtube-xml.util.js';

@Injectable()
export class YoutubeVideosService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(YoutubeVideosService.name);
  private timer: ReturnType<typeof setInterval> | null = null;
  private syncing = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit() {
    try {
      await this.seedOfficialChannels();
      await this.purgeNonCricketVideos();
    } catch (err) {
      this.logger.debug(`Channel seed skipped: ${err instanceof Error ? err.message : String(err)}`);
    }
    if (process.env.NODE_ENV === 'test' || process.env.YOUTUBE_AUTO_SYNC === 'false') return;
    setTimeout(() => {
      void this.prisma.cricketVideo
        .count()
        .then((count) => (count === 0 ? this.syncAllEnabled() : undefined))
        .catch(() => undefined);
    }, 5_000).unref?.();
    this.timer = setInterval(() => {
      void this.syncAllEnabled();
    }, 15 * 60 * 1000);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async seedOfficialChannels() {
    await this.prisma.youtubeChannelSource.createMany({
      data: OFFICIAL_CRICKET_CHANNELS.map((c) => ({
        name: c.name,
        channelId: c.channelId,
        handle: c.handle,
        teamName: c.teamName,
        enabled: true,
      })),
      skipDuplicates: true,
    });
  }

  async listPublic(query: {
    page?: number;
    limit?: number;
    type?: string;
    team?: string;
    q?: string;
  }) {
    const { page, limit, skip } = getPaginationOffset(query.page, query.limit);
    const where: Record<string, unknown> = {
      isVisible: true,
      isGeoBlockedPk: false,
    };
    if (query.type && query.type !== 'all') where.videoType = query.type;
    if (query.team) where.teamTag = { equals: query.team, mode: 'insensitive' };
    if (query.q) {
      where.OR = [
        { title: { contains: query.q, mode: 'insensitive' } },
        { teamTag: { contains: query.q, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.cricketVideo.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ publishedAt: 'desc' }],
        include: {
          channelSource: { select: { id: true, name: true, handle: true, channelId: true } },
        },
      }),
      this.prisma.cricketVideo.count({ where }),
    ]);

    return createPaginatedResponse(items, total, page, limit);
  }

  async listPublicTeams(): Promise<{ data: string[] }> {
    const rows = await this.prisma.cricketVideo.findMany({
      where: { isVisible: true, isGeoBlockedPk: false, teamTag: { not: null } },
      distinct: ['teamTag'],
      select: { teamTag: true },
      orderBy: { teamTag: 'asc' },
    });
    return {
      data: rows.map((r) => r.teamTag).filter((t): t is string => Boolean(t)),
    };
  }

  async listChannels() {
    const channels = await this.prisma.youtubeChannelSource.findMany({
      orderBy: [{ name: 'asc' }],
    });
    return { data: channels };
  }

  async createChannel(dto: { name: string; channelId: string; handle?: string; teamName?: string }) {
    const existing = await this.prisma.youtubeChannelSource.findUnique({
      where: { channelId: dto.channelId.trim() },
    });
    if (existing) throw new ConflictException('Channel ID already exists');
    return this.prisma.youtubeChannelSource.create({
      data: {
        name: dto.name.trim(),
        channelId: dto.channelId.trim(),
        handle: dto.handle?.trim() || null,
        teamName: dto.teamName?.trim() || null,
      },
    });
  }

  async updateChannel(
    id: string,
    dto: {
      name?: string;
      handle?: string;
      teamName?: string | null;
      enabled?: boolean;
      includeKeywords?: string[];
      excludeKeywords?: string[];
      allowedTypes?: string[];
      maxVideosPerSync?: number;
    },
  ) {
    const existing = await this.prisma.youtubeChannelSource.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Channel not found');
    const cleanList = (arr?: string[]) =>
      Array.isArray(arr) ? [...new Set(arr.map((s) => s.trim()).filter(Boolean))] : undefined;
    return this.prisma.youtubeChannelSource.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.handle !== undefined ? { handle: dto.handle.trim() || null } : {}),
        ...(dto.teamName !== undefined ? { teamName: dto.teamName?.trim() || null } : {}),
        ...(dto.enabled !== undefined ? { enabled: dto.enabled } : {}),
        ...(dto.includeKeywords !== undefined ? { includeKeywords: cleanList(dto.includeKeywords) } : {}),
        ...(dto.excludeKeywords !== undefined ? { excludeKeywords: cleanList(dto.excludeKeywords) } : {}),
        ...(dto.allowedTypes !== undefined ? { allowedTypes: cleanList(dto.allowedTypes) } : {}),
        ...(dto.maxVideosPerSync !== undefined ? { maxVideosPerSync: dto.maxVideosPerSync } : {}),
      },
    });
  }

  async removeChannel(id: string) {
    const existing = await this.prisma.youtubeChannelSource.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Channel not found');
    await this.prisma.youtubeChannelSource.delete({ where: { id } });
    return { deleted: true };
  }

  async listAdminVideos(query: { page?: number; limit?: number; type?: string; q?: string }) {
    const { page, limit, skip } = getPaginationOffset(query.page, query.limit);
    const where: Record<string, unknown> = {};
    if (query.type && query.type !== 'all') where.videoType = query.type;
    if (query.q) {
      where.title = { contains: query.q, mode: 'insensitive' };
    }
    const [items, total] = await Promise.all([
      this.prisma.cricketVideo.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ publishedAt: 'desc' }],
        include: {
          channelSource: { select: { id: true, name: true, handle: true } },
        },
      }),
      this.prisma.cricketVideo.count({ where }),
    ]);
    return createPaginatedResponse(items, total, page, limit);
  }

  async updateVideo(id: string, dto: { isVisible?: boolean; videoType?: string; matchId?: string | null }) {
    const existing = await this.prisma.cricketVideo.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Video not found');
    return this.prisma.cricketVideo.update({
      where: { id },
      data: {
        ...(dto.isVisible !== undefined ? { isVisible: dto.isVisible } : {}),
        ...(dto.videoType !== undefined ? { videoType: dto.videoType } : {}),
        ...(dto.matchId !== undefined ? { matchId: dto.matchId || null } : {}),
      },
    });
  }

  private async checkPlayabilityWithoutApiKey(
    videoIds: string[],
  ): Promise<Map<string, { liveBroadcastContent?: string; isGeoBlockedPk: boolean }>> {
    const map = new Map<string, { liveBroadcastContent?: string; isGeoBlockedPk: boolean }>();
    const concurrency = 5;
    for (let i = 0; i < videoIds.length; i += concurrency) {
      const batch = videoIds.slice(i, i + concurrency);
      await Promise.all(
        batch.map(async (id) => {
          try {
            const res = await fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(id)}`, {
              headers: {
                'User-Agent': 'Mozilla/5.0',
                'Accept-Language': 'en-US,en;q=0.9',
              },
              signal: AbortSignal.timeout(4000),
            });
            if (!res.ok) return;
            const html = await res.text();
            const unplayable = /"playabilityStatus":\s*\{\s*"status":\s*"(?:UNPLAYABLE|ERROR|LOGIN_REQUIRED)"/i.test(
              html,
            );
            const isLive = /"isLiveNow":\s*true/i.test(html);
            map.set(id, {
              liveBroadcastContent: isLive ? 'live' : undefined,
              isGeoBlockedPk: unplayable,
            });
          } catch {
            // Ignore transient timeouts
          }
        }),
      );
    }
    return map;
  }

  private async fetchYoutubeApiMetadata(videoIds: string[]) {
    const apiKey = this.config.get<string>('YOUTUBE_API_KEY')?.trim();
    if (!apiKey) {
      return this.checkPlayabilityWithoutApiKey(videoIds);
    }
    const map = new Map<string, { liveBroadcastContent?: string; isGeoBlockedPk: boolean }>();
    if (videoIds.length === 0) return map;

    for (let i = 0; i < videoIds.length; i += 50) {
      const chunk = videoIds.slice(i, i + 50);
      try {
        const url = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id=${chunk.join(',')}&key=${encodeURIComponent(apiKey)}`;
        const res = await fetch(url);
        if (!res.ok) continue;
        const json = (await res.json()) as {
          items?: Array<{
            id: string;
            snippet?: { liveBroadcastContent?: string };
            contentDetails?: { regionRestriction?: { allowed?: string[]; blocked?: string[] } };
          }>;
        };
        for (const item of json.items ?? []) {
          map.set(item.id, {
            liveBroadcastContent: item.snippet?.liveBroadcastContent,
            isGeoBlockedPk: isGeoBlockedInPakistan(item.contentDetails?.regionRestriction),
          });
        }
      } catch {
        // Fallback to XML-only classification if quota or network fails
      }
    }
    return map;
  }

  private async fetchUploadsPlaylistEntries(
    channelId: string,
    maxVideos: number,
  ): Promise<ParsedYoutubeEntry[] | null> {
    const apiKey = this.config.get<string>('YOUTUBE_API_KEY')?.trim();
    if (!apiKey || !channelId.startsWith('UC') || maxVideos <= 15) return null;

    const uploadsPlaylistId = `UU${channelId.slice(2)}`;
    const entries: ParsedYoutubeEntry[] = [];
    let pageToken = '';

    try {
      while (entries.length < maxVideos) {
        const batchSize = Math.min(50, maxVideos - entries.length);
        const url = new URL('https://www.googleapis.com/youtube/v3/playlistItems');
        url.searchParams.set('part', 'snippet');
        url.searchParams.set('playlistId', uploadsPlaylistId);
        url.searchParams.set('maxResults', String(batchSize));
        url.searchParams.set('key', apiKey);
        if (pageToken) url.searchParams.set('pageToken', pageToken);

        const res = await fetch(url.toString());
        if (!res.ok) return entries.length ? entries : null;
        const json = (await res.json()) as {
          nextPageToken?: string;
          items?: Array<{
            snippet?: {
              title?: string;
              description?: string;
              publishedAt?: string;
              resourceId?: { videoId?: string };
              thumbnails?: { high?: { url?: string }; medium?: { url?: string }; default?: { url?: string } };
            };
          }>;
        };
        for (const item of json.items ?? []) {
          const sn = item.snippet;
          const videoId = sn?.resourceId?.videoId;
          const title = sn?.title;
          if (!videoId || !title) continue;
          const thumb =
            sn.thumbnails?.high?.url ||
            sn.thumbnails?.medium?.url ||
            sn.thumbnails?.default?.url ||
            `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
          entries.push({
            youtubeVideoId: videoId,
            title,
            description: sn.description ? sn.description.slice(0, 1500) : null,
            thumbnailUrl: thumb,
            embedUrl: `https://www.youtube.com/embed/${videoId}`,
            publishedAt: sn.publishedAt ? new Date(sn.publishedAt) : new Date(),
          });
        }
        if (!json.nextPageToken || !(json.items?.length)) break;
        pageToken = json.nextPageToken;
      }
      return entries.length ? entries : null;
    } catch {
      return entries.length ? entries : null;
    }
  }

  async syncChannel(id: string) {
    const channel = await this.prisma.youtubeChannelSource.findUnique({ where: { id } });
    if (!channel) throw new NotFoundException('Channel not found');

    try {
      const maxVideos = Math.max(1, Math.min(channel.maxVideosPerSync || 50, 200));
      let entries = await this.fetchUploadsPlaylistEntries(channel.channelId, maxVideos);
      if (!entries) {
        const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channel.channelId)}`;
        const res = await fetch(feedUrl, {
          headers: { 'User-Agent': 'CriczApp/1.0 (+https://criczapp.com)' },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status} fetching YouTube XML feed`);
        const xml = await res.text();
        entries = parseYoutubeAtomXml(xml).slice(0, maxVideos);
      }

      const apiMeta = await this.fetchYoutubeApiMetadata(entries.map((e) => e.youtubeVideoId));

      const players = await this.prisma.player.findMany({
        select: { fullName: true },
        take: 400,
      });
      const playerNames = players
        .map((p) => p.fullName.trim())
        .filter((n) => n.length >= 5);

      const includeKws = (channel.includeKeywords ?? []).map((k) => k.toLowerCase()).filter(Boolean);
      const excludeKws = (channel.excludeKeywords ?? []).map((k) => k.toLowerCase()).filter(Boolean);
      const allowedTypes = new Set(
        (channel.allowedTypes?.length ? channel.allowedTypes : ['live', 'highlights', 'interview', 'squad', 'video']).map((t) =>
          t.toLowerCase(),
        ),
      );

      let inserted = 0;
      let skippedFilter = 0;
      for (const entry of entries) {
        if (!isCricketVideo(entry.title, entry.description, channel.name)) {
          skippedFilter += 1;
          continue;
        }
        const meta = apiMeta.get(entry.youtubeVideoId);
        const videoType = classifyVideoType(entry.title, meta?.liveBroadcastContent);
        const isGeoBlockedPk = meta?.isGeoBlockedPk ?? false;
        const haystack = `${entry.title} ${entry.description || ''}`.toLowerCase();

        if (!allowedTypes.has(videoType)) {
          skippedFilter += 1;
          continue;
        }
        if (includeKws.length > 0 && !includeKws.some((kw) => haystack.includes(kw))) {
          skippedFilter += 1;
          continue;
        }
        if (excludeKws.some((kw) => haystack.includes(kw))) {
          skippedFilter += 1;
          continue;
        }

        const matchedPlayers = playerNames
          .filter((name) => haystack.includes(name.toLowerCase()))
          .slice(0, 5);

        const existing = await this.prisma.cricketVideo.findUnique({
          where: { youtubeVideoId: entry.youtubeVideoId },
          select: { id: true },
        });

        await this.prisma.cricketVideo.upsert({
          where: { youtubeVideoId: entry.youtubeVideoId },
          create: {
            youtubeVideoId: entry.youtubeVideoId,
            channelSourceId: channel.id,
            title: entry.title,
            description: entry.description,
            thumbnailUrl: entry.thumbnailUrl,
            embedUrl: entry.embedUrl,
            videoType,
            teamTag: channel.teamName,
            playerTags: matchedPlayers,
            isGeoBlockedPk,
            isVisible: true,
            publishedAt: entry.publishedAt,
          },
          update: {
            title: entry.title,
            description: entry.description,
            thumbnailUrl: entry.thumbnailUrl,
            videoType,
            teamTag: channel.teamName,
            playerTags: matchedPlayers,
            isGeoBlockedPk,
          },
        });

        if (!existing) inserted += 1;

        if (videoType === 'live' && !isGeoBlockedPk) {
          const existingStream = await this.prisma.liveStream.findFirst({
            where: { streamUrl: entry.embedUrl },
            select: { id: true },
          });
          if (!existingStream) {
            await this.prisma.liveStream.create({
              data: {
                title: entry.title,
                streamUrl: entry.embedUrl,
                provider: channel.name,
                thumbnailUrl: entry.thumbnailUrl,
                status: 'live',
                startedAt: entry.publishedAt,
              },
            });
          }
        }
      }

      await this.prisma.youtubeChannelSource.update({
        where: { id: channel.id },
        data: {
          lastSyncedAt: new Date(),
          lastStatus: 'ok',
          lastError: null,
          videosImported: { increment: inserted },
        },
      });

      return {
        channelId: channel.channelId,
        name: channel.name,
        fetched: entries.length,
        inserted,
        skippedFilter,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await this.prisma.youtubeChannelSource.update({
        where: { id: channel.id },
        data: {
          lastSyncedAt: new Date(),
          lastStatus: 'error',
          lastError: msg.slice(0, 500),
        },
      });
      throw err;
    }
  }

  async purgeNonCricketVideos(): Promise<{ deletedVideos: number; deletedStreams: number }> {
    const videos = await this.prisma.cricketVideo.findMany({
      select: {
        id: true,
        title: true,
        description: true,
        embedUrl: true,
        channelSource: { select: { name: true } },
      },
    });
    const badIds: string[] = [];
    const badEmbeds: string[] = [];
    for (const v of videos) {
      if (!isCricketVideo(v.title, v.description, v.channelSource?.name)) {
        badIds.push(v.id);
        badEmbeds.push(v.embedUrl);
      }
    }
    let deletedVideos = 0;
    let deletedStreams = 0;
    if (badIds.length > 0) {
      const res = await this.prisma.cricketVideo.deleteMany({ where: { id: { in: badIds } } });
      deletedVideos = res.count;
    }
    const streams = await this.prisma.liveStream.findMany({
      select: { id: true, title: true, streamUrl: true, provider: true },
    });
    const badStreamIds = streams
      .filter((s) => badEmbeds.includes(s.streamUrl) || !isCricketVideo(s.title, null, s.provider))
      .map((s) => s.id);
    if (badStreamIds.length > 0) {
      const res = await this.prisma.liveStream.deleteMany({ where: { id: { in: badStreamIds } } });
      deletedStreams = res.count;
    }
    if (deletedVideos > 0 || deletedStreams > 0) {
      this.logger.log(`Purged ${deletedVideos} non-cricket videos and ${deletedStreams} non-cricket streams`);
    }
    return { deletedVideos, deletedStreams };
  }

  async syncAllEnabled() {
    if (this.syncing) return { synced: 0, inserted: 0 };
    this.syncing = true;
    try {
      const channels = await this.prisma.youtubeChannelSource.findMany({
        where: { enabled: true },
      });
      let synced = 0;
      let inserted = 0;
      for (const ch of channels) {
        try {
          const res = await this.syncChannel(ch.id);
          synced += 1;
          inserted += res.inserted;
        } catch (err) {
          this.logger.warn(`YouTube XML sync failed for ${ch.name}: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
      return { synced, inserted };
    } finally {
      this.syncing = false;
    }
  }
}
