import { apiGet } from './api/client';
import { authHeaders } from './auth';

export interface SiteKitStatus {
  hasServiceAccount: boolean;
  serviceAccountEmail: string | null;
  gaMeasurementId: string | null;
  gtmContainerId: string | null;
  searchConsoleToken: string | null;
  ga4PropertyId: string | null;
  searchConsoleSiteUrl: string | null;
  analyticsConnected: boolean;
  searchConsoleConnected: boolean;
}

export interface SiteKitAnalyticsReport {
  configured: boolean;
  message?: string;
  summary: {
    activeUsers: number;
    pageViews: number;
    sessions: number;
    avgSessionDurationSec: number;
  };
  topPages: Array<{ path: string; pageViews: number; activeUsers: number }>;
  channels: Array<{ channel: string; sessions: number; activeUsers: number }>;
}

export interface SiteKitSearchConsoleReport {
  configured: boolean;
  message?: string;
  summary: {
    clicks: number;
    impressions: number;
    ctr: number;
    position: number;
  };
  topQueries: Array<{ query: string; clicks: number; impressions: number; ctr: number; position: number }>;
  topPages: Array<{ page: string; clicks: number; impressions: number; ctr: number; position: number }>;
}

export interface SiteKitPageSpeedResult {
  ok: boolean;
  url: string;
  strategy: 'mobile' | 'desktop';
  message?: string;
  scores: {
    performance: number | null;
    accessibility: number | null;
    bestPractices: number | null;
    seo: number | null;
  } | null;
  vitals: {
    fcp: string | null;
    lcp: string | null;
    cls: string | null;
    tbt: string | null;
  } | null;
}

export function fetchSiteKitStatus(): Promise<SiteKitStatus> {
  return apiGet<SiteKitStatus>('/admin/site-kit/status', undefined, { headers: authHeaders() });
}

export function fetchSiteKitAnalytics(days = 28): Promise<SiteKitAnalyticsReport> {
  return apiGet<SiteKitAnalyticsReport>('/admin/site-kit/analytics', { days }, { headers: authHeaders() });
}

export function fetchSiteKitSearchConsole(days = 28): Promise<SiteKitSearchConsoleReport> {
  return apiGet<SiteKitSearchConsoleReport>('/admin/site-kit/search-console', { days }, { headers: authHeaders() });
}

export function runSiteKitPageSpeed(
  url?: string,
  strategy: 'mobile' | 'desktop' = 'mobile',
): Promise<SiteKitPageSpeedResult> {
  return apiGet<SiteKitPageSpeedResult>(
    '/admin/site-kit/pagespeed',
    { ...(url ? { url } : {}), strategy },
    { headers: authHeaders() },
  );
}
