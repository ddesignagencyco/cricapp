import { apiDelete, apiGet, apiPatch, apiPost, extractPage } from './api/client';
import { authHeaders } from './auth';

export type CricketVideoType = 'all' | 'live' | 'highlights' | 'interview' | 'squad' | 'video';

export interface CricketVideoItem {
  id: string;
  youtubeVideoId: string;
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  embedUrl: string;
  videoType: string;
  teamTag: string | null;
  playerTags: string[];
  matchId: string | null;
  publishedAt: string;
  channelSource?: {
    id: string;
    name: string;
    handle: string | null;
    channelId?: string;
  };
}

export interface YoutubeChannelSourceAdmin {
  id: string;
  name: string;
  channelId: string;
  handle: string | null;
  teamName: string | null;
  enabled: boolean;
  includeKeywords: string[];
  excludeKeywords: string[];
  allowedTypes: string[];
  maxVideosPerSync: number;
  lastSyncedAt: string | null;
  lastStatus: string | null;
  lastError: string | null;
  videosImported: number;
}

export async function fetchCricketVideos(
  params: { page?: number; limit?: number; type?: string; team?: string; q?: string } = {},
): Promise<{ items: CricketVideoItem[]; total: number; totalPages: number }> {
  const res = await apiGet('/videos', { page: 1, limit: 12, ...params });
  const { items, meta } = extractPage<CricketVideoItem>(res);
  return { items, total: meta.total, totalPages: meta.totalPages };
}

export async function fetchCricketVideoTeams(): Promise<string[]> {
  const res = await apiGet<{ data: string[] }>('/videos/teams');
  return Array.isArray(res?.data) ? res.data : [];
}

export async function fetchAdminVideos(
  params: { page?: number; limit?: number; type?: string; q?: string } = {},
): Promise<{ items: (CricketVideoItem & { isVisible: boolean; isGeoBlockedPk: boolean })[]; total: number; totalPages: number }> {
  const res = await apiGet('/admin/videos', { page: 1, limit: 20, ...params }, { headers: authHeaders() });
  const { items, meta } = extractPage<CricketVideoItem & { isVisible: boolean; isGeoBlockedPk: boolean }>(res);
  return { items, total: meta.total, totalPages: meta.totalPages };
}

export function updateAdminVideo(
  id: string,
  input: { isVisible?: boolean; videoType?: string; matchId?: string | null },
) {
  return apiPatch(`/admin/videos/${id}`, input, { headers: authHeaders() });
}

export async function fetchYoutubeChannels(): Promise<YoutubeChannelSourceAdmin[]> {
  const res = await apiGet<{ data: YoutubeChannelSourceAdmin[] }>('/admin/videos/channels', undefined, {
    headers: authHeaders(),
  });
  return Array.isArray(res?.data) ? res.data : [];
}

export function syncAllYoutubeChannels(): Promise<{ synced: number; inserted: number }> {
  return apiPost<{ synced: number; inserted: number }>('/admin/videos/sync-all', {}, { headers: authHeaders() });
}

export function syncOneYoutubeChannel(id: string): Promise<{ name: string; fetched: number; inserted: number }> {
  return apiPost<{ name: string; fetched: number; inserted: number }>(
    `/admin/videos/channels/${id}/sync`,
    {},
    { headers: authHeaders() },
  );
}

export function updateYoutubeChannel(
  id: string,
  input: {
    enabled?: boolean;
    teamName?: string | null;
    includeKeywords?: string[];
    excludeKeywords?: string[];
    allowedTypes?: string[];
    maxVideosPerSync?: number;
  },
): Promise<YoutubeChannelSourceAdmin> {
  return apiPatch<YoutubeChannelSourceAdmin>(`/admin/videos/channels/${id}`, input, {
    headers: authHeaders(),
  });
}

export function createYoutubeChannel(input: {
  name: string;
  channelId: string;
  handle?: string;
  teamName?: string;
}): Promise<YoutubeChannelSourceAdmin> {
  return apiPost<YoutubeChannelSourceAdmin>('/admin/videos/channels', input, {
    headers: authHeaders(),
  });
}

export function deleteYoutubeChannel(id: string): Promise<{ deleted: boolean }> {
  return apiDelete<{ deleted: boolean }>(`/admin/videos/channels/${id}`, { headers: authHeaders() });
}
