import { Mascot } from '@/components/Mascot';

// Development-only page for checking every mascot pose at a glance.
const NAMES = ['All', 'Favorites', 'Recently Used', 'Design', 'AI Tools', 'Productivity', 'Frontend', 'Backend', 'DevOps', 'Deployment Platform', 'Build System', 'Monitoring', 'Data Management', 'API', 'Automation', 'Unreal Engine', 'Containerization', 'Games', 'Movies', 'Domain', 'Web Inspired', 'Seo', 'Email Integration', 'Research', 'Food', 'Japanese', 'Prompt Engineering', 'PPT', 'Stationary online', 'New', 'Animation Library', 'UI Framework', 'AI Model Development', 'Development', 'UI Design Tools', 'Backend', 'Custom Stuff', 'Other'];

export default function MascotGallery() {
  return (
    <div className="grid grid-cols-6 gap-4 p-6">
      {NAMES.map((n) => (
        <div key={n} className="flex flex-col items-center gap-1 rounded-2xl border border-border bg-card p-3 text-xs">
          <Mascot category={n} size={104} play="always" />
          <div className="flex items-end gap-2"><Mascot category={n} size={40} play="always" /><Mascot category={n} size={24} /></div>
          {n}
        </div>
      ))}
    </div>
  );
}
