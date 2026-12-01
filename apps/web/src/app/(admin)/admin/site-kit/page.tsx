'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Activity,
  BarChart3,
  Gauge,
  Globe,
  Loader2,
  MousePointerClick,
  Save,
  Search,
  Users,
} from 'lucide-react';
import {
  AdminField,
  AdminInput,
  AdminPageHeader,
  LoadingState,
} from '../../../../components/admin/AdminShared';
import { saveSiteSettings } from '../../../../services/siteSettings';
import {
  fetchSiteKitAnalytics,
  fetchSiteKitSearchConsole,
  fetchSiteKitStatus,
  runSiteKitPageSpeed,
  type SiteKitAnalyticsReport,
  type SiteKitPageSpeedResult,
  type SiteKitSearchConsoleReport,
  type SiteKitStatus,
} from '../../../../services/siteKit';

export default function AdminSiteKitPage() {
  const [days, setDays] = useState(28);
  const [status, setStatus] = useState<SiteKitStatus | null>(null);
  const [analytics, setAnalytics] = useState<SiteKitAnalyticsReport | null>(null);
  const [gsc, setGsc] = useState<SiteKitSearchConsoleReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [gaMeasurementId, setGaMeasurementId] = useState('');
  const [gtmContainerId, setGtmContainerId] = useState('');
  const [searchConsoleToken, setSearchConsoleToken] = useState('');
  const [ga4PropertyId, setGa4PropertyId] = useState('');
  const [searchConsoleSiteUrl, setSearchConsoleSiteUrl] = useState('');

  const [psiUrl, setPsiUrl] = useState('');
  const [psiStrategy, setPsiStrategy] = useState<'mobile' | 'desktop'>('mobile');
  const [psiLoading, setPsiLoading] = useState(false);
  const [psiResult, setPsiResult] = useState<SiteKitPageSpeedResult | null>(null);

  const load = useCallback(async (rangeDays = days) => {
    setLoading(true);
    try {
      const [st, ga, sc] = await Promise.all([
        fetchSiteKitStatus(),
        fetchSiteKitAnalytics(rangeDays),
        fetchSiteKitSearchConsole(rangeDays),
      ]);
      setStatus(st);
      setAnalytics(ga);
      setGsc(sc);
      setGaMeasurementId(st.gaMeasurementId || '');
      setGtmContainerId(st.gtmContainerId || '');
      setSearchConsoleToken(st.searchConsoleToken || '');
      setGa4PropertyId(st.ga4PropertyId || '');
      setSearchConsoleSiteUrl(st.searchConsoleSiteUrl || '');
      setPsiUrl((cur) => cur || st.searchConsoleSiteUrl || 'https://criczapp.com');
    } catch {
      toast.error('Could not load Site Kit data.');
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    void load(days);
  }, [days, load]);

  const handleSaveConfig = async () => {
    setSaving(true);
    try {
      await saveSiteSettings({
        siteKit: {
          gaMeasurementId: gaMeasurementId.trim() || null,
          gtmContainerId: gtmContainerId.trim() || null,
          searchConsoleToken: searchConsoleToken.trim() || null,
          ga4PropertyId: ga4PropertyId.trim() || null,
          searchConsoleSiteUrl: searchConsoleSiteUrl.trim() || null,
        },
      });
      toast.success('Site Kit configuration saved.');
      await load(days);
    } catch {
      toast.error('Failed to save Site Kit configuration.');
    } finally {
      setSaving(false);
    }
  };

  const handleRunPsi = async () => {
    setPsiLoading(true);
    try {
      const res = await runSiteKitPageSpeed(psiUrl.trim() || undefined, psiStrategy);
      setPsiResult(res);
      if (!res.ok) toast.error(res.message || 'PageSpeed audit failed.');
    } catch {
      toast.error('PageSpeed audit failed.');
    } finally {
      setPsiLoading(false);
    }
  };

  if (loading && !status) return <LoadingState />;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Google Site Kit"
        subtitle="Manage GA4, Tag Manager, Search Console verification & reporting, and PageSpeed Insights."
        actions={
          <div className="flex items-center gap-1.5">
            {[7, 28, 90].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className="rounded-md px-3 py-1.5 text-xs font-semibold"
                style={{
                  background: days === d ? 'var(--admin-accent)' : 'var(--admin-card)',
                  color: days === d ? 'var(--color-brand-fg)' : 'var(--admin-text-secondary)',
                  border: days === d ? 'none' : '1px solid var(--admin-border)',
                }}
              >
                {d}d
              </button>
            ))}
          </div>
        }
      />

      {/* Config Card */}
      <section
        className="space-y-4 rounded-lg p-5"
        style={{ border: '1px solid var(--admin-border)', background: 'var(--admin-card)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold" style={{ color: 'var(--admin-text)' }}>
              Tracking & Verification Settings
            </h2>
            <p className="text-xs" style={{ color: 'var(--admin-text-muted)' }}>
              {status?.hasServiceAccount
                ? `Service account connected: ${status.serviceAccountEmail}`
                : 'Set SITE_KIT_SERVICE_ACCOUNT_JSON (or ADSENSE_SERVICE_ACCOUNT_JSON) on the API to unlock GA4 & Search Console reporting.'}
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveConfig}
            className="btn-brand inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-bold disabled:opacity-50"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            Save Config
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <AdminField label="GA4 Measurement ID" hint="Injected in root layout.tsx">
            <AdminInput value={gaMeasurementId} onChange={(e) => setGaMeasurementId(e.target.value)} placeholder="G-XXXXXXXXXX" />
          </AdminField>
          <AdminField label="Google Tag Manager ID" hint="Optional GTM container">
            <AdminInput value={gtmContainerId} onChange={(e) => setGtmContainerId(e.target.value)} placeholder="GTM-XXXXXXX" />
          </AdminField>
          <AdminField label="Search Console Meta Token" hint="google-site-verification content">
            <AdminInput value={searchConsoleToken} onChange={(e) => setSearchConsoleToken(e.target.value)} placeholder="Verification token..." />
          </AdminField>
          <AdminField label="GA4 Property ID" hint="Numeric property ID for API reports">
            <AdminInput value={ga4PropertyId} onChange={(e) => setGa4PropertyId(e.target.value)} placeholder="123456789" />
          </AdminField>
          <AdminField label="Search Console Site URL" hint="https://... or sc-domain:...">
            <AdminInput value={searchConsoleSiteUrl} onChange={(e) => setSearchConsoleSiteUrl(e.target.value)} placeholder="https://criczapp.com" />
          </AdminField>
        </div>
      </section>

      {/* Google Analytics (GA4) */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <BarChart3 size={16} style={{ color: 'var(--admin-accent)' }} />
          <h2 className="text-sm font-bold" style={{ color: 'var(--admin-text)' }}>
            Google Analytics (Last {days} Days)
          </h2>
        </div>

        {!analytics?.configured ? (
          <div className="rounded-lg p-4 text-xs" style={{ border: '1px solid var(--admin-border)', background: 'var(--admin-card)', color: 'var(--admin-text-secondary)' }}>
            {analytics?.message || 'GA4 reporting is not configured yet.'}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                { label: 'Active Users', value: analytics.summary.activeUsers.toLocaleString(), icon: Users },
                { label: 'Pageviews', value: analytics.summary.pageViews.toLocaleString(), icon: Activity },
                { label: 'Sessions', value: analytics.summary.sessions.toLocaleString(), icon: Globe },
                { label: 'Avg Session (s)', value: `${analytics.summary.avgSessionDurationSec}s`, icon: Activity },
              ].map((kpi) => {
                const Icon = kpi.icon;
                return (
                  <div key={kpi.label} className="rounded-lg p-4" style={{ border: '1px solid var(--admin-border)', background: 'var(--admin-card)' }}>
                    <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--admin-text-secondary)' }}>
                      <span>{kpi.label}</span>
                      <Icon size={14} style={{ color: 'var(--admin-accent)' }} />
                    </div>
                    <p className="mt-2 text-2xl font-bold tabular-nums" style={{ color: 'var(--admin-text)' }}>{kpi.value}</p>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-lg overflow-hidden" style={{ border: '1px solid var(--admin-border)', background: 'var(--admin-card)' }}>
                <div className="px-4 py-2.5 text-xs font-bold" style={{ borderBottom: '1px solid var(--admin-border)', color: 'var(--admin-text)' }}>Top Pages</div>
                <div className="divide-y" style={{ borderColor: 'var(--admin-border)' }}>
                  {analytics.topPages.map((row) => (
                    <div key={row.path} className="flex items-center justify-between px-4 py-2 text-xs">
                      <span className="truncate font-medium" style={{ color: 'var(--admin-text)' }}>{row.path}</span>
                      <span className="shrink-0 tabular-nums font-semibold" style={{ color: 'var(--admin-text-secondary)' }}>{row.pageViews.toLocaleString()} views</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-lg overflow-hidden" style={{ border: '1px solid var(--admin-border)', background: 'var(--admin-card)' }}>
                <div className="px-4 py-2.5 text-xs font-bold" style={{ borderBottom: '1px solid var(--admin-border)', color: 'var(--admin-text)' }}>Traffic Channels</div>
                <div className="divide-y" style={{ borderColor: 'var(--admin-border)' }}>
                  {analytics.channels.map((row) => (
                    <div key={row.channel} className="flex items-center justify-between px-4 py-2 text-xs">
                      <span className="truncate font-medium" style={{ color: 'var(--admin-text)' }}>{row.channel}</span>
                      <span className="shrink-0 tabular-nums font-semibold" style={{ color: 'var(--admin-text-secondary)' }}>{row.sessions.toLocaleString()} sessions</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Search Console */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Search size={16} style={{ color: 'var(--admin-accent)' }} />
          <h2 className="text-sm font-bold" style={{ color: 'var(--admin-text)' }}>
            Google Search Console (Last {days} Days)
          </h2>
        </div>

        {!gsc?.configured ? (
          <div className="rounded-lg p-4 text-xs" style={{ border: '1px solid var(--admin-border)', background: 'var(--admin-card)', color: 'var(--admin-text-secondary)' }}>
            {gsc?.message || 'Search Console reporting is not configured yet.'}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                { label: 'Total Clicks', value: gsc.summary.clicks.toLocaleString() },
                { label: 'Impressions', value: gsc.summary.impressions.toLocaleString() },
                { label: 'Average CTR', value: `${gsc.summary.ctr}%` },
                { label: 'Avg Position', value: String(gsc.summary.position) },
              ].map((kpi) => (
                <div key={kpi.label} className="rounded-lg p-4" style={{ border: '1px solid var(--admin-border)', background: 'var(--admin-card)' }}>
                  <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--admin-text-secondary)' }}>
                    <span>{kpi.label}</span>
                    <MousePointerClick size={14} style={{ color: 'var(--admin-accent)' }} />
                  </div>
                  <p className="mt-2 text-2xl font-bold tabular-nums" style={{ color: 'var(--admin-text)' }}>{kpi.value}</p>
                </div>
              ))}
            </div>

            <div className="rounded-lg overflow-hidden" style={{ border: '1px solid var(--admin-border)', background: 'var(--admin-card)' }}>
              <div className="px-4 py-2.5 text-xs font-bold" style={{ borderBottom: '1px solid var(--admin-border)', color: 'var(--admin-text)' }}>Top Search Queries</div>
              <div className="table-scroll">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr style={{ background: 'var(--admin-table-header)', borderBottom: '1px solid var(--admin-border)' }}>
                      <th className="px-4 py-2 font-bold">Query</th>
                      <th className="px-4 py-2 font-bold">Clicks</th>
                      <th className="px-4 py-2 font-bold">Impressions</th>
                      <th className="px-4 py-2 font-bold">CTR</th>
                      <th className="px-4 py-2 font-bold">Pos</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gsc.topQueries.map((q) => (
                      <tr key={q.query} style={{ borderBottom: '1px solid var(--admin-border)' }}>
                        <td className="px-4 py-2 font-medium" style={{ color: 'var(--admin-text)' }}>{q.query}</td>
                        <td className="px-4 py-2 tabular-nums">{q.clicks.toLocaleString()}</td>
                        <td className="px-4 py-2 tabular-nums">{q.impressions.toLocaleString()}</td>
                        <td className="px-4 py-2 tabular-nums">{q.ctr}%</td>
                        <td className="px-4 py-2 tabular-nums">{q.position}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </section>

      {/* PageSpeed Insights */}
      <section
        className="space-y-4 rounded-lg p-5"
        style={{ border: '1px solid var(--admin-border)', background: 'var(--admin-card)' }}
      >
        <div className="flex items-center gap-2">
          <Gauge size={16} style={{ color: 'var(--admin-accent)' }} />
          <h2 className="text-sm font-bold" style={{ color: 'var(--admin-text)' }}>
            PageSpeed Insights Audit
          </h2>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <AdminInput value={psiUrl} onChange={(e) => setPsiUrl(e.target.value)} placeholder="https://criczapp.com" />
          <select
            value={psiStrategy}
            onChange={(e) => setPsiStrategy(e.target.value as 'mobile' | 'desktop')}
            className="rounded-md px-3 py-2 text-xs font-semibold outline-none"
            style={{ border: '1px solid var(--admin-border)', background: 'var(--admin-input-bg)', color: 'var(--admin-text)' }}
          >
            <option value="mobile">Mobile</option>
            <option value="desktop">Desktop</option>
          </select>
          <button
            type="button"
            disabled={psiLoading}
            onClick={handleRunPsi}
            className="btn-brand inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md px-4 py-2 text-xs font-bold disabled:opacity-50"
          >
            {psiLoading ? <Loader2 size={14} className="animate-spin" /> : <Gauge size={14} />}
            Run Audit
          </button>
        </div>

        {psiResult?.ok && psiResult.scores && (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: 'Performance', value: psiResult.scores.performance },
              { label: 'SEO', value: psiResult.scores.seo },
              { label: 'Accessibility', value: psiResult.scores.accessibility },
              { label: 'Best Practices', value: psiResult.scores.bestPractices },
            ].map((s) => (
              <div key={s.label} className="rounded-md p-3" style={{ border: '1px solid var(--admin-border)', background: 'var(--admin-bg)' }}>
                <p className="text-xs font-semibold" style={{ color: 'var(--admin-text-secondary)' }}>{s.label}</p>
                <p className="mt-1 text-2xl font-bold tabular-nums" style={{ color: 'var(--admin-text)' }}>
                  {s.value ?? '—'}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
