'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Play, Search, Tv, X } from 'lucide-react';
import { fetchCricketVideos, fetchCricketVideoTeams, type CricketVideoItem } from '../services/videos';
import RemoteImage from './RemoteImage';
import Pagination from './Pagination';

const VIDEO_TABS = [
  { key: 'all', label: 'All Videos' },
  { key: 'highlights', label: 'Highlights' },
  { key: 'interview', label: 'Interviews & Pressers' },
  { key: 'squad', label: 'Squads & Previews' },
  { key: 'live', label: 'Live' },
] as const;

type CricketVideosSectionProps = {
  standalone?: boolean;
  limit?: number;
  columnsClassName?: string;
};

export default function CricketVideosSection({
  standalone = false,
  limit = 12,
  columnsClassName = 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3',
}: CricketVideosSectionProps) {
  const [type, setType] = useState<string>('all');
  const [team, setTeam] = useState<string>('');
  const [teams, setTeams] = useState<string[]>([]);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<CricketVideoItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [activeVideo, setActiveVideo] = useState<CricketVideoItem | null>(null);

  useEffect(() => {
    fetchCricketVideoTeams().then(setTeams).catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      fetchCricketVideos({ page, limit, type, team: team || undefined, q: q.trim() || undefined })
        .then((res) => {
          if (cancelled) return;
          setItems(res.items);
          setTotal(res.total);
          setTotalPages(Math.max(1, res.totalPages));
        })
        .catch(() => {
          if (!cancelled) setItems([]);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [type, team, q, page, limit]);

  return (
    <section className={standalone ? 'space-y-5' : 'space-y-4 border-t border-lborder pt-6'}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <p className="text-xs font-medium uppercase tracking-wider text-accent">Official Channels</p>
            {!standalone && (
              <Link
                href="/videos"
                className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
              >
                All videos <ArrowRight size={12} aria-hidden="true" />
              </Link>
            )}
          </div>
          {standalone ? (
            <h1 className="mt-1 flex items-center gap-2 text-2xl font-semibold text-mtext">
              <Tv size={20} className="text-accent" aria-hidden="true" />
              Cricket Video & Media Hub
            </h1>
          ) : (
            <h2 className="mt-1 flex items-center gap-2 text-xl font-semibold text-mtext">
              <Tv size={18} className="text-accent" aria-hidden="true" />
              Cricket Video & Media Hub
            </h2>
          )}
          <p className="mt-0.5 text-sm text-stext">
            Auto-curated highlights, press conferences, and squad announcements from official cricket boards.
          </p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
          <select
            value={team}
            onChange={(e) => {
              setTeam(e.target.value);
              setPage(1);
            }}
            aria-label="Filter videos by team"
            className="rounded-lg border border-lborder bg-card px-3 py-2 text-xs font-semibold text-mtext outline-none focus:border-accent"
          >
            <option value="">All Teams</option>
            {teams.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <div className="relative w-full sm:w-64">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stext" />
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search videos or teams..."
              className="w-full rounded-lg border border-lborder bg-card py-2 pl-8 pr-3 text-xs text-mtext outline-none focus:border-accent"
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {VIDEO_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => {
              setType(t.key);
              setPage(1);
            }}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              type === t.key
                ? 'btn-brand'
                : 'border border-lborder bg-card text-stext hover:text-mtext'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className={columnsClassName}>
          {Array.from({ length: Math.min(limit, 6) }).map((_, i) => (
            <div key={i} className="aspect-video animate-pulse rounded-xl bg-secondary" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-lborder bg-card p-8 text-center text-sm text-stext">
          No official videos synced for this filter yet.
        </div>
      ) : (
        <>
          <div className={columnsClassName}>
            {items.map((video) => (
              <button
                key={video.id}
                type="button"
                onClick={() => setActiveVideo(video)}
                className="card-interactive group flex flex-col overflow-hidden rounded-xl border border-lborder bg-card text-left"
              >
                <div className="relative aspect-video w-full overflow-hidden bg-secondary">
                  {video.thumbnailUrl ? (
                    <RemoteImage
                      src={video.thumbnailUrl}
                      alt={video.title}
                      fill
                      sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : null}
                  <span className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                  <span className="absolute left-2.5 top-2.5 rounded bg-black/70 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    {video.videoType}
                  </span>
                  <span className="absolute inset-0 grid place-items-center">
                    <span className="grid h-11 w-11 place-items-center rounded-full bg-white/90 text-[var(--color-brand)] shadow-md transition-transform group-hover:scale-110">
                      <Play size={18} className="ml-0.5 fill-current" />
                    </span>
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-1.5 p-3.5">
                  <p className="line-clamp-2 text-sm font-semibold leading-snug text-mtext group-hover:text-accent">
                    {video.title}
                  </p>
                  <div className="mt-auto flex flex-wrap items-center gap-2 pt-1 text-[11px] text-stext">
                    {video.channelSource?.name && <span className="font-semibold">{video.channelSource.name}</span>}
                    {video.teamTag && <span>· {video.teamTag}</span>}
                    <span>· {new Date(video.publishedAt).toLocaleDateString()}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
          {totalPages > 1 && (
            <Pagination page={page} totalPages={totalPages} total={total} limit={limit} onPageChange={setPage} />
          )}
        </>
      )}

      {activeVideo && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={activeVideo.title}
          onClick={() => setActiveVideo(null)}
        >
          <div
            className="w-full max-w-4xl overflow-hidden rounded-2xl border border-lborder bg-card shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-lborder px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-mtext">{activeVideo.title}</p>
                <p className="text-xs text-stext">
                  {activeVideo.channelSource?.name}
                  {activeVideo.teamTag ? ` · ${activeVideo.teamTag}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-lborder text-stext hover:text-mtext"
                aria-label="Close video"
              >
                <X size={16} />
              </button>
            </div>
            <div className="aspect-video w-full bg-black">
              <iframe
                src={`${activeVideo.embedUrl}?autoplay=1`}
                title={activeVideo.title}
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
