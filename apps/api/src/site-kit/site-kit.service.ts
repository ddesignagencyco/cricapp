import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SiteSettingsService } from '../site-settings/site-settings.service.js';

interface ServiceAccountCreds {
  clientEmail: string;
  privateKey: string;
}

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPES = [
  'https://www.googleapis.com/auth/analytics.readonly',
  'https://www.googleapis.com/auth/webmasters.readonly',
].join(' ');

function daysAgoIso(days: number): string {
  const d = new Date(Date.now() - days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

@Injectable()
export class SiteKitService {
  private readonly logger = new Logger(SiteKitService.name);
  private cachedToken: { token: string; expiresAt: number } | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly siteSettings: SiteSettingsService,
  ) {}

  private loadServiceAccount(): ServiceAccountCreds | null {
    const inline =
      this.config.get<string>('SITE_KIT_SERVICE_ACCOUNT_JSON') ||
      this.config.get<string>('ADSENSE_SERVICE_ACCOUNT_JSON');
    const filePath =
      this.config.get<string>('SITE_KIT_SERVICE_ACCOUNT_FILE') ||
      this.config.get<string>('ADSENSE_SERVICE_ACCOUNT_FILE');

    let raw = inline?.trim() || '';
    if (!raw && filePath?.trim()) {
      try {
        raw = readFileSync(filePath.trim(), 'utf8');
      } catch (err) {
        this.logger.warn(`Failed to read Site Kit service account file: ${err instanceof Error ? err.message : String(err)}`);
        return null;
      }
    }
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as { client_email?: string; private_key?: string };
      if (parsed.client_email && parsed.private_key) {
        return {
          clientEmail: parsed.client_email,
          privateKey: parsed.private_key.replace(/\\n/g, '\n'),
        };
      }
    } catch {
      this.logger.warn('Invalid JSON in SITE_KIT_SERVICE_ACCOUNT_JSON');
    }
    return null;
  }

  private async getAccessToken(): Promise<string | null> {
    if (this.cachedToken && this.cachedToken.expiresAt > Date.now() + 60_000) {
      return this.cachedToken.token;
    }
    const creds = this.loadServiceAccount();
    if (!creds) return null;

    const now = Math.floor(Date.now() / 1000);
    const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
    const claim = Buffer.from(
      JSON.stringify({
        iss: creds.clientEmail,
        scope: SCOPES,
        aud: TOKEN_URL,
        exp: now + 3600,
        iat: now,
      }),
    ).toString('base64url');
    const unsigned = `${header}.${claim}`;
    const signer = createSign('RSA-SHA256');
    signer.update(unsigned);
    const signature = signer.sign(creds.privateKey, 'base64url');
    const assertion = `${unsigned}.${signature}`;

    const res = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }),
    });
    if (!res.ok) {
      const text = await res.text();
      this.logger.warn(`Google OAuth token request failed (${res.status}): ${text}`);
      return null;
    }
    const data = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!data.access_token) return null;
    this.cachedToken = {
      token: data.access_token,
      expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
    };
    return data.access_token;
  }

  async getStatus() {
    const settings = await this.siteSettings.getPublic();
    const creds = this.loadServiceAccount();
    const ga4PropertyId =
      settings.siteKit.ga4PropertyId ||
      this.config.get<string>('GA4_PROPERTY_ID') ||
      null;
    const searchConsoleSiteUrl =
      settings.siteKit.searchConsoleSiteUrl ||
      this.config.get<string>('SEARCH_CONSOLE_SITE_URL') ||
      null;

    return {
      hasServiceAccount: Boolean(creds),
      serviceAccountEmail: creds?.clientEmail ?? null,
      gaMeasurementId: settings.siteKit.gaMeasurementId,
      gtmContainerId: settings.siteKit.gtmContainerId,
      searchConsoleToken: settings.siteKit.searchConsoleToken,
      ga4PropertyId,
      searchConsoleSiteUrl,
      analyticsConnected: Boolean(creds && ga4PropertyId),
      searchConsoleConnected: Boolean(creds && searchConsoleSiteUrl),
    };
  }

  async getAnalyticsReport(days = 28) {
    const status = await this.getStatus();
    if (!status.analyticsConnected || !status.ga4PropertyId) {
      return {
        configured: false,
        message: !status.hasServiceAccount
          ? 'Set SITE_KIT_SERVICE_ACCOUNT_JSON (or ADSENSE_SERVICE_ACCOUNT_JSON) on the API to enable GA4 reporting.'
          : 'Enter your GA4 Property ID in Site Kit settings to load Analytics data.',
        summary: { activeUsers: 0, pageViews: 0, sessions: 0, avgSessionDurationSec: 0 },
        topPages: [],
        channels: [],
      };
    }

    const token = await this.getAccessToken();
    if (!token) {
      return {
        configured: false,
        message: 'Could not obtain Google OAuth access token for Analytics.',
        summary: { activeUsers: 0, pageViews: 0, sessions: 0, avgSessionDurationSec: 0 },
        topPages: [],
        channels: [],
      };
    }

    const propertyPath = status.ga4PropertyId.startsWith('properties/')
      ? status.ga4PropertyId
      : `properties/${status.ga4PropertyId}`;
    const url = `https://analyticsdata.googleapis.com/v1beta/${propertyPath}:runReport`;
    const dateRanges = [{ startDate: `${Math.min(Math.max(days, 1), 365)}daysAgo`, endDate: 'today' }];

    const [totalsRes, pagesRes, channelsRes] = await Promise.all([
      fetch(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dateRanges,
          metrics: [
            { name: 'activeUsers' },
            { name: 'screenPageViews' },
            { name: 'sessions' },
            { name: 'averageSessionDuration' },
          ],
        }),
      }),
      fetch(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dateRanges,
          dimensions: [{ name: 'pagePath' }],
          metrics: [{ name: 'screenPageViews' }, { name: 'activeUsers' }],
          limit: 10,
        }),
      }),
      fetch(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dateRanges,
          dimensions: [{ name: 'sessionDefaultChannelGroup' }],
          metrics: [{ name: 'sessions' }, { name: 'activeUsers' }],
          limit: 8,
        }),
      }),
    ]);

    if (!totalsRes.ok) {
      const errText = await totalsRes.text();
      return {
        configured: false,
        message: `GA4 API error (${totalsRes.status}): ${errText.slice(0, 200)}`,
        summary: { activeUsers: 0, pageViews: 0, sessions: 0, avgSessionDurationSec: 0 },
        topPages: [],
        channels: [],
      };
    }

    const totalsJson = (await totalsRes.json()) as { rows?: Array<{ metricValues?: Array<{ value?: string }> }> };
    const metricVals = totalsJson.rows?.[0]?.metricValues ?? [];
    const pagesJson = pagesRes.ok
      ? ((await pagesRes.json()) as { rows?: Array<{ dimensionValues?: Array<{ value?: string }>; metricValues?: Array<{ value?: string }> }> })
      : { rows: [] };
    const channelsJson = channelsRes.ok
      ? ((await channelsRes.json()) as { rows?: Array<{ dimensionValues?: Array<{ value?: string }>; metricValues?: Array<{ value?: string }> }> })
      : { rows: [] };

    return {
      configured: true,
      summary: {
        activeUsers: Number(metricVals[0]?.value ?? 0),
        pageViews: Number(metricVals[1]?.value ?? 0),
        sessions: Number(metricVals[2]?.value ?? 0),
        avgSessionDurationSec: Math.round(Number(metricVals[3]?.value ?? 0)),
      },
      topPages: (pagesJson.rows ?? []).map((r) => ({
        path: r.dimensionValues?.[0]?.value ?? '/',
        pageViews: Number(r.metricValues?.[0]?.value ?? 0),
        activeUsers: Number(r.metricValues?.[1]?.value ?? 0),
      })),
      channels: (channelsJson.rows ?? []).map((r) => ({
        channel: r.dimensionValues?.[0]?.value ?? 'Direct',
        sessions: Number(r.metricValues?.[0]?.value ?? 0),
        activeUsers: Number(r.metricValues?.[1]?.value ?? 0),
      })),
    };
  }

  async getSearchConsoleReport(days = 28) {
    const status = await this.getStatus();
    if (!status.searchConsoleConnected || !status.searchConsoleSiteUrl) {
      return {
        configured: false,
        message: !status.hasServiceAccount
          ? 'Set SITE_KIT_SERVICE_ACCOUNT_JSON on the API to enable Search Console reporting.'
          : 'Enter your Search Console Site URL (e.g. https://criczapp.com or sc-domain:criczapp.com).',
        summary: { clicks: 0, impressions: 0, ctr: 0, position: 0 },
        topQueries: [],
        topPages: [],
      };
    }

    const token = await this.getAccessToken();
    if (!token) {
      return {
        configured: false,
        message: 'Could not obtain Google OAuth access token for Search Console.',
        summary: { clicks: 0, impressions: 0, ctr: 0, position: 0 },
        topQueries: [],
        topPages: [],
      };
    }

    const siteEncoded = encodeURIComponent(status.searchConsoleSiteUrl);
    const endpoint = `https://www.googleapis.com/webmasters/v3/sites/${siteEncoded}/searchAnalytics/query`;
    const startDate = daysAgoIso(Math.min(Math.max(days, 1), 365));
    const endDate = daysAgoIso(1);

    const [totalsRes, queriesRes, pagesRes] = await Promise.all([
      fetch(endpoint, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ startDate, endDate }),
      }),
      fetch(endpoint, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ startDate, endDate, dimensions: ['query'], rowLimit: 12 }),
      }),
      fetch(endpoint, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ startDate, endDate, dimensions: ['page'], rowLimit: 10 }),
      }),
    ]);

    if (!totalsRes.ok) {
      const errText = await totalsRes.text();
      return {
        configured: false,
        message: `Search Console API error (${totalsRes.status}): ${errText.slice(0, 200)}`,
        summary: { clicks: 0, impressions: 0, ctr: 0, position: 0 },
        topQueries: [],
        topPages: [],
      };
    }

    type GscRow = { keys?: string[]; clicks?: number; impressions?: number; ctr?: number; position?: number };
    const totalsJson = (await totalsRes.json()) as { rows?: GscRow[] };
    const queriesJson = queriesRes.ok ? ((await queriesRes.json()) as { rows?: GscRow[] }) : { rows: [] };
    const pagesJson = pagesRes.ok ? ((await pagesRes.json()) as { rows?: GscRow[] }) : { rows: [] };
    const t = totalsJson.rows?.[0];

    return {
      configured: true,
      summary: {
        clicks: Math.round(t?.clicks ?? 0),
        impressions: Math.round(t?.impressions ?? 0),
        ctr: Number(((t?.ctr ?? 0) * 100).toFixed(2)),
        position: Number((t?.position ?? 0).toFixed(1)),
      },
      topQueries: (queriesJson.rows ?? []).map((r) => ({
        query: r.keys?.[0] ?? '',
        clicks: Math.round(r.clicks ?? 0),
        impressions: Math.round(r.impressions ?? 0),
        ctr: Number(((r.ctr ?? 0) * 100).toFixed(2)),
        position: Number((r.position ?? 0).toFixed(1)),
      })),
      topPages: (pagesJson.rows ?? []).map((r) => ({
        page: r.keys?.[0] ?? '',
        clicks: Math.round(r.clicks ?? 0),
        impressions: Math.round(r.impressions ?? 0),
        ctr: Number(((r.ctr ?? 0) * 100).toFixed(2)),
        position: Number((r.position ?? 0).toFixed(1)),
      })),
    };
  }

  async runPageSpeedAudit(targetUrl?: string, strategy: 'mobile' | 'desktop' = 'mobile') {
    const fallbackUrl = this.config.get<string>('PUBLIC_WEB_URL', 'https://criczapp.com');
    const url = targetUrl?.trim() || fallbackUrl;
    const apiKey = this.config.get<string>('PAGESPEED_API_KEY');

    const params = new URLSearchParams({
      url,
      strategy,
    });
    for (const cat of ['performance', 'accessibility', 'best-practices', 'seo']) {
      params.append('category', cat);
    }
    if (apiKey?.trim()) params.set('key', apiKey.trim());

    const res = await fetch(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?${params.toString()}`);
    if (!res.ok) {
      const text = await res.text();
      return {
        ok: false,
        url,
        strategy,
        message: `PageSpeed API error (${res.status}): ${text.slice(0, 200)}`,
        scores: null,
        vitals: null,
      };
    }

    const data = (await res.json()) as {
      lighthouseResult?: {
        categories?: Record<string, { score?: number | null }>;
        audits?: Record<string, { displayValue?: string }>;
      };
    };
    const cats = data.lighthouseResult?.categories ?? {};
    const audits = data.lighthouseResult?.audits ?? {};
    const pct = (key: string) => {
      const s = cats[key]?.score;
      return typeof s === 'number' ? Math.round(s * 100) : null;
    };

    return {
      ok: true,
      url,
      strategy,
      scores: {
        performance: pct('performance'),
        accessibility: pct('accessibility'),
        bestPractices: pct('best-practices'),
        seo: pct('seo'),
      },
      vitals: {
        fcp: audits['first-contentful-paint']?.displayValue ?? null,
        lcp: audits['largest-contentful-paint']?.displayValue ?? null,
        cls: audits['cumulative-layout-shift']?.displayValue ?? null,
        tbt: audits['total-blocking-time']?.displayValue ?? null,
      },
    };
  }
}
