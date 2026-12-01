'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Eye, EyeOff, Loader2, RefreshCw, SlidersHorizontal, Tv, X } from 'lucide-react';
import {
  fetchAdminVideos,
  fetchYoutubeChannels,
  syncAllYoutubeChannels,
  syncOneYoutubeChannel,
  updateAdminVideo,
  updateYoutubeChannel,
  type CricketVideoItem,
  type YoutubeChannelSourceAdmin,
} from '../../services/videos';

const ALL_VIDEO_TYPES = ['live', 'highlights', 'interview', 'squad', 'video'] as const;

export default function YoutubeChannelsAdminSection() {
  const [tab, setTab] = useState<'channels' | 'videos'>('channels');
  const [channels, setChannels] = useState<YoutubeChannelSourceAdmin[]>([]);
  const [videos, setVideos] = useState<(CricketVideoItem & { isVisible: boolean; isGeoBlockedPk: boolean })[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncingAll, setSyncingAll] = useState(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);

  const [editingChannel, setEditingChannel] = useState<YoutubeChannelSourceAdmin | null>(null);
  const [includeText, setIncludeText] = useState('');
  const [excludeText, setExcludeText] = useState('');
  const [allowedTypes, setAllowedTypes] = useState<string[]>([...ALL_VIDEO_TYPES]);
  const [maxVideos, setMaxVideos] = useState(50);
  const [savingFilters, setSavingFilters] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([fetchYoutubeChannels(), fetchAdminVideos({ limit: 50 })])
      .then(([chs, vids]) => {
        setChannels(chs);
        setVideos(vids.items);
      })
      .catch(() => toast.error('Could not load YouTube channels.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleSyncAll = async () => {
    setSyncingAll(true);
    try {
      const res = await syncAllYoutubeChannels();
      toast.success(`Synced ${res.synced} channels (${res.inserted} new videos).`);
      load();
    } catch {
      toast.error('Sync all failed.');
    } finally {
      setSyncingAll(false);
    }
  };

  const handleSyncOne = async (ch: YoutubeChannelSourceAdmin) => {
    setSyncingId(ch.id);
    try {
      const res = await syncOneYoutubeChannel(ch.id);
      toast.success(`${res.name}: fetched ${res.fetched}, imported ${res.inserted}.`);
      load();
    } catch {
      toast.error(`Failed to sync ${ch.name}.`);
    } finally {
      setSyncingId(null);
    }
  };

  const handleToggle = async (ch: YoutubeChannelSourceAdmin) => {
    try {
      const updated = await updateYoutubeChannel(ch.id, { enabled: !ch.enabled });
      setChannels((list) => list.map((item) => (item.id === ch.id ? updated : item)));
      toast.success(updated.enabled ? `${ch.name} enabled.` : `${ch.name} paused.`);
    } catch {
      toast.error('Could not update channel.');
    }
  };

  const openFilters = (ch: YoutubeChannelSourceAdmin) => {
    setEditingChannel(ch);
    setIncludeText((ch.includeKeywords ?? []).join(', '));
    setExcludeText((ch.excludeKeywords ?? []).join(', '));
    setAllowedTypes(ch.allowedTypes?.length ? ch.allowedTypes : [...ALL_VIDEO_TYPES]);
    setMaxVideos(ch.maxVideosPerSync || 50);
  };

  const saveFilters = async () => {
    if (!editingChannel) return;
    setSavingFilters(true);
    try {
      const splitCsv = (s: string) =>
        s
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean);
      const updated = await updateYoutubeChannel(editingChannel.id, {
        includeKeywords: splitCsv(includeText),
        excludeKeywords: splitCsv(excludeText),
        allowedTypes,
        maxVideosPerSync: maxVideos,
      });
      setChannels((list) => list.map((c) => (c.id === editingChannel.id ? updated : c)));
      toast.success(`Saved filters for ${editingChannel.name}.`);
      setEditingChannel(null);
    } catch {
      toast.error('Could not save channel filters.');
    } finally {
      setSavingFilters(false);
    }
  };

  return (
    <section
      className="space-y-4 rounded-lg p-5"
      style={{ border: '1px solid var(--admin-border)', background: 'var(--admin-card)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold" style={{ color: 'var(--admin-text)' }}>
            <Tv size={17} style={{ color: 'var(--admin-accent)' }} />
            Official Cricket YouTube Channels ({channels.length})
          </h2>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--admin-text-muted)' }}>
            Syncs via YouTube XML feeds (15 latest) or YouTube Data API v3 playlistItems (up to 200/channel when YOUTUBE_API_KEY is set), with keyword & type filters.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('channels')}
            className="rounded-md px-3 py-1.5 text-xs font-semibold"
            style={{
              background: tab === 'channels' ? 'var(--admin-accent)' : 'var(--admin-input-bg)',
              color: tab === 'channels' ? 'var(--color-brand-fg)' : 'var(--admin-text-secondary)',
            }}
          >
            Channels ({channels.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('videos')}
            className="rounded-md px-3 py-1.5 text-xs font-semibold"
            style={{
              background: tab === 'videos' ? 'var(--admin-accent)' : 'var(--admin-input-bg)',
              color: tab === 'videos' ? 'var(--color-brand-fg)' : 'var(--admin-text-secondary)',
            }}
          >
            Synced Videos ({videos.length})
          </button>
          <button
            type="button"
            disabled={syncingAll}
            onClick={handleSyncAll}
            className="btn-brand inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-bold disabled:opacity-50"
          >
            {syncingAll ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
            Sync All Channels
          </button>
        </div>
      </div>

      {loading ? (
        <p className="text-xs" style={{ color: 'var(--admin-text-muted)' }}>Loading...</p>
      ) : tab === 'channels' ? (
        <div className="table-scroll">
          <table className="w-full text-left text-xs">
            <thead>
              <tr style={{ background: 'var(--admin-table-header)', borderBottom: '1px solid var(--admin-border)' }}>
                <th className="px-3 py-2 font-bold">Channel</th>
                <th className="px-3 py-2 font-bold">Team Tag</th>
                <th className="px-3 py-2 font-bold">Limit</th>
                <th className="px-3 py-2 font-bold">Videos</th>
                <th className="px-3 py-2 font-bold">Status</th>
                <th className="px-3 py-2 font-bold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {channels.map((ch) => (
                <tr key={ch.id} style={{ borderBottom: '1px solid var(--admin-border)' }}>
                  <td className="px-3 py-2">
                    <p className="font-semibold" style={{ color: 'var(--admin-text)' }}>{ch.name}</p>
                    <p style={{ color: 'var(--admin-text-muted)' }}>{ch.handle || ch.channelId}</p>
                  </td>
                  <td className="px-3 py-2">{ch.teamName || 'Global'}</td>
                  <td className="px-3 py-2 tabular-nums">{ch.maxVideosPerSync || 50}</td>
                  <td className="px-3 py-2 tabular-nums">{ch.videosImported}</td>
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      onClick={() => handleToggle(ch)}
                      className="rounded-full px-2 py-0.5 text-[11px] font-bold"
                      style={{
                        background: ch.enabled ? 'var(--admin-success-bg)' : 'var(--admin-input-bg)',
                        color: ch.enabled ? 'var(--admin-success)' : 'var(--admin-text-muted)',
                      }}
                    >
                      {ch.enabled ? 'Enabled' : 'Paused'}
                    </button>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openFilters(ch)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold"
                        style={{ border: '1px solid var(--admin-border)', color: 'var(--admin-text-secondary)' }}
                        title="Configure filters & sync limit"
                      >
                        <SlidersHorizontal size={12} />
                        Filters
                      </button>
                      <button
                        type="button"
                        disabled={syncingId === ch.id}
                        onClick={() => handleSyncOne(ch)}
                        className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold disabled:opacity-50"
                        style={{ border: '1px solid var(--admin-border)', color: 'var(--admin-text-secondary)' }}
                      >
                        {syncingId === ch.id ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
                        Sync
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="table-scroll">
          <table className="w-full text-left text-xs">
            <thead>
              <tr style={{ background: 'var(--admin-table-header)', borderBottom: '1px solid var(--admin-border)' }}>
                <th className="px-3 py-2 font-bold">Title</th>
                <th className="px-3 py-2 font-bold">Channel / Team</th>
                <th className="px-3 py-2 font-bold">Type</th>
                <th className="px-3 py-2 font-bold">Visibility</th>
              </tr>
            </thead>
            <tbody>
              {videos.map((v) => (
                <tr key={v.id} style={{ borderBottom: '1px solid var(--admin-border)' }}>
                  <td className="max-w-[22rem] truncate px-3 py-2 font-semibold" style={{ color: 'var(--admin-text)' }}>
                    {v.title}
                  </td>
                  <td className="px-3 py-2">
                    {v.channelSource?.name} {v.teamTag ? `· ${v.teamTag}` : ''}
                  </td>
                  <td className="px-3 py-2">
                    <select
                      value={v.videoType}
                      onChange={async (e) => {
                        const nextType = e.target.value;
                        await updateAdminVideo(v.id, { videoType: nextType });
                        setVideos((list) => list.map((item) => (item.id === v.id ? { ...item, videoType: nextType } : item)));
                      }}
                      className="rounded px-2 py-1 text-xs font-semibold"
                      style={{ border: '1px solid var(--admin-border)', background: 'var(--admin-input-bg)', color: 'var(--admin-text)' }}
                    >
                      {ALL_VIDEO_TYPES.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const next = !v.isVisible;
                        await updateAdminVideo(v.id, { isVisible: next });
                        setVideos((list) => list.map((item) => (item.id === v.id ? { ...item, isVisible: next } : item)));
                      }}
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                      style={{
                        background: v.isVisible ? 'var(--admin-success-bg)' : 'var(--admin-input-bg)',
                        color: v.isVisible ? 'var(--admin-success)' : 'var(--admin-text-muted)',
                      }}
                    >
                      {v.isVisible ? <Eye size={11} /> : <EyeOff size={11} />}
                      {v.isVisible ? 'Visible' : 'Hidden'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editingChannel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md space-y-4 rounded-lg p-5" style={{ background: 'var(--admin-card)', border: '1px solid var(--admin-border)' }}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold" style={{ color: 'var(--admin-text)' }}>
                Filters: {editingChannel.name}
              </h3>
              <button type="button" onClick={() => setEditingChannel(null)} style={{ color: 'var(--admin-text-muted)' }}>
                <X size={16} />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold" style={{ color: 'var(--admin-text-secondary)' }}>
                Max Videos Per Sync (1–200, &gt;15 uses YOUTUBE_API_KEY)
              </label>
              <input
                type="number"
                min={1}
                max={200}
                value={maxVideos}
                onChange={(e) => setMaxVideos(Number(e.target.value) || 50)}
                className="w-full rounded-md px-3 py-2 text-sm outline-none"
                style={{ border: '1px solid var(--admin-border)', background: 'var(--admin-input-bg)', color: 'var(--admin-text)' }}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--admin-text-secondary)' }}>
                Allowed Video Types
              </label>
              <div className="flex flex-wrap gap-2">
                {ALL_VIDEO_TYPES.map((t) => {
                  const active = allowedTypes.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() =>
                        setAllowedTypes((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]))
                      }
                      className="rounded-md px-2.5 py-1 text-xs font-semibold capitalize"
                      style={{
                        background: active ? 'var(--admin-accent)' : 'var(--admin-input-bg)',
                        color: active ? 'var(--color-brand-fg)' : 'var(--admin-text-secondary)',
                      }}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold" style={{ color: 'var(--admin-text-secondary)' }}>
                Include Keywords (comma-separated, optional)
              </label>
              <input
                type="text"
                value={includeText}
                onChange={(e) => setIncludeText(e.target.value)}
                placeholder="highlights, psl, pakistan"
                className="w-full rounded-md px-3 py-2 text-xs outline-none"
                style={{ border: '1px solid var(--admin-border)', background: 'var(--admin-input-bg)', color: 'var(--admin-text)' }}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold" style={{ color: 'var(--admin-text-secondary)' }}>
                Exclude Keywords (comma-separated, optional)
              </label>
              <input
                type="text"
                value={excludeText}
                onChange={(e) => setExcludeText(e.target.value)}
                placeholder="#shorts, promo, behind the scenes"
                className="w-full rounded-md px-3 py-2 text-xs outline-none"
                style={{ border: '1px solid var(--admin-border)', background: 'var(--admin-input-bg)', color: 'var(--admin-text)' }}
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingChannel(null)}
                className="rounded-md px-3 py-1.5 text-xs font-semibold"
                style={{ border: '1px solid var(--admin-border)', color: 'var(--admin-text-secondary)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingFilters}
                onClick={saveFilters}
                className="btn-brand rounded-md px-4 py-1.5 text-xs font-bold disabled:opacity-50"
              >
                Save Filters
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
