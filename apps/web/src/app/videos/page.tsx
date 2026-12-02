import CricketVideosSection from '../../components/CricketVideosSection';

export const metadata = {
  title: 'Cricket Videos & Highlights',
  description: 'Watch official cricket highlights, press conferences, interviews, and squad announcements.',
};

export default function VideosPage() {
  return (
    <div className="mx-auto max-w-site px-4 py-8 sm:px-6">
      <CricketVideosSection standalone />
    </div>
  );
}
