export type VideoCategoryType = 'live' | 'highlights' | 'interview' | 'squad' | 'video';

export interface ParsedYoutubeEntry {
  youtubeVideoId: string;
  title: string;
  description: string | null;
  thumbnailUrl: string;
  embedUrl: string;
  publishedAt: Date;
}

function decodeXml(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function extractXmlTag(block: string, tag: string): string | null {
  const escaped = tag.replace(':', '\\:');
  const match = block.match(new RegExp(`<${escaped}[^>]*>([\\s\\S]*?)<\\/${escaped}>`, 'i'));
  return match ? decodeXml(match[1].trim()) : null;
}

export function parseYoutubeAtomXml(xml: string): ParsedYoutubeEntry[] {
  const entries: ParsedYoutubeEntry[] = [];
  for (const match of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/gi)) {
    const block = match[1];
    const videoId = extractXmlTag(block, 'yt:videoId');
    const title = extractXmlTag(block, 'title');
    if (!videoId || !title) continue;

    const description = extractXmlTag(block, 'media:description');
    const publishedRaw = extractXmlTag(block, 'published');
    const publishedAt = publishedRaw ? new Date(publishedRaw) : new Date();
    const thumbMatch = block.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i);
    const thumbnailUrl = thumbMatch?.[1] || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

    entries.push({
      youtubeVideoId: videoId,
      title,
      description: description ? description.slice(0, 1500) : null,
      thumbnailUrl,
      embedUrl: `https://www.youtube.com/embed/${videoId}`,
      publishedAt: Number.isNaN(publishedAt.getTime()) ? new Date() : publishedAt,
    });
  }
  return entries;
}

export function classifyVideoType(
  title: string,
  liveBroadcastContent?: string | null,
): VideoCategoryType {
  if (liveBroadcastContent === 'live') return 'live';
  const lower = title.toLowerCase();
  if (/\b(highlights|full match|extended highlights|match recap)\b/.test(lower)) {
    return 'highlights';
  }
  if (/\b(press conference|presser|interview|media talk|reaction|post[- ]match talk)\b/.test(lower)) {
    return 'interview';
  }
  if (/\b(squad|announced|promo|preview|trailer|selection)\b/.test(lower)) {
    return 'squad';
  }
  return 'video';
}

export function isGeoBlockedInPakistan(
  regionRestriction?: { allowed?: string[]; blocked?: string[] } | null,
): boolean {
  if (!regionRestriction) return false;
  if (Array.isArray(regionRestriction.blocked) && regionRestriction.blocked.includes('PK')) {
    return true;
  }
  if (
    Array.isArray(regionRestriction.allowed) &&
    regionRestriction.allowed.length > 0 &&
    !regionRestriction.allowed.includes('PK')
  ) {
    return true;
  }
  return false;
}
