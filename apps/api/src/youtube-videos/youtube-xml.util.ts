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

const NON_CRICKET_SPORTS_RX =
  /\b(football|soccer|futsal|la\s*liga|laliga|premier\s*league|champions\s*league|uefa|fifa|ucl|europa\s*league|bundesliga|serie\s*a|ligue\s*1|saudi\s*pro|barcelona|fc\s*barcelona|real\s*madrid|atletico\s*madrid|hansi\s*flick|manchester\s*united|manchester\s*city|man\s*utd|man\s*city|liverpool|arsenal|chelsea|tottenham|bayern|psg|juventus|inter\s*milan|ac\s*milan|messi|ronaldo|mbappe|lamine\s*yamal|neymar|nba|basketball|ufc|mma|boxing|tennis|wimbledon|grand\s*slam|atp|wta|formula\s*1|f1\s*gp|motogp|badminton|kabaddi|field\s*hockey|ice\s*hockey|snooker|golf|pga)\b/i;

const DEDICATED_CRICKET_CHANNEL_RX = /\b(cricket|icc|acc|ecn|pcb|ecb|windies)\b/i;

const CRICKET_KEYWORDS_RX =
  /\b(cricket|psl|ilt20|ipl|wpl|bbl|wbbl|cpl|bpl|lpl|sa20|mlc|the\s*hundred|test\s*match|odi|t20i?|wicket|wickets|innings|batter|batsman|bowler|bowling|batting|stumps|century|fifty|sixes|fours|run\s*out|lbw|caught|bowled|super\s*over|asia\s*cup|world\s*cup|champions\s*trophy|ashes|pcb|icc|acc|bcci|babar|shaheen|rizwan|fakhar|kohli|rohit|bumrah|cummins|starc|smith|root|stokes|kane\s*williamson|karachi\s*kings|lahore\s*qalandars|islamabad\s*united|peshawar\s*zalmi|quetta\s*gladiators|multan\s*sultans|mi\s*emirates|knight\s*riders|desert\s*vipers|dubai\s*capitals|sharjah\s*warriorz|gulf\s*giants)\b/i;

export function isCricketVideo(
  title: string,
  description?: string | null,
  channelName?: string | null,
): boolean {
  const text = `${title} ${description || ''}`;
  if (NON_CRICKET_SPORTS_RX.test(text)) return false;
  if (channelName && !DEDICATED_CRICKET_CHANNEL_RX.test(channelName)) {
    return CRICKET_KEYWORDS_RX.test(text);
  }
  return true;
}
