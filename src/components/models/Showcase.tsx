import type { CSSProperties } from 'react';
import { Shuffle } from 'lucide-react';
import { focusRing } from '@/components/github/parts';
import { metres, SHOWCASE, type Model3D } from '@/lib/models3d';
import { cn } from '@/lib/utils';
import { Poster } from './Poster';

/** The top of the page: a few models standing in a row on one floor. Pictures only, nothing here starts WebGL. */
export function Showcase({ models, onOpen }: { models: Model3D[]; onOpen: (id: string, from: HTMLElement) => void }) {
  const row = SHOWCASE.flatMap(({ id, width }) => {
    const model = models.find((m) => m.id === id);
    return model ? [{ model, width }] : [];
  });
  const animated = models.filter((m) => m.clips > 0).length;

  return (
    <header className="m3-room xl:flex xl:items-stretch">
      <div className="px-5 pt-6 sm:px-8 xl:w-[350px] xl:shrink-0 xl:self-center xl:py-6 xl:pr-0">
        <h1 className="text-[2rem] font-bold leading-none tracking-tight text-foreground sm:text-[2.5rem]">3D models</h1>
        <p className="mt-2.5 max-w-[46ch] text-[15px] leading-snug text-foreground">
          {models.length} models for games and 3D scenes, {animated} of them animated. All GLB files, all free to download.
        </p>
        <button
          type="button"
          onClick={(e) => models.length && onOpen(models[Math.floor(Math.random() * models.length)].id, e.currentTarget)}
          className={cn('mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg bg-foreground px-4 text-sm font-semibold text-background transition-opacity hover:opacity-85 sm:min-h-10', focusRing)}
        >
          <Shuffle className="h-4 w-4" aria-hidden="true" />
          Open a random model
        </button>
      </div>

      <ul aria-label="A few of the models" className="gp-scroll-hide flex min-w-0 flex-1 items-end overflow-x-auto px-3 pb-2 pt-3 sm:px-6 xl:justify-evenly xl:pl-2">
        {row.map(({ model, width }) => (
          <li key={model.id} style={{ '--m3-w': width } as CSSProperties} className="m3-standing">
            <button
              type="button"
              onClick={(e) => onOpen(model.id, e.currentTarget)}
              className={cn('m3-card flex w-full flex-col items-center rounded-lg px-1 pb-1.5 text-center', focusRing)}
            >
              <span className="m3-lift block w-full">
                <Poster id={model.id} eager grounded className="w-full" />
              </span>
              <span className="relative mt-2 block max-w-full truncate text-[13px] font-semibold leading-tight text-foreground">{model.name}</span>
              <span className="relative block text-xs leading-tight text-foreground">{metres(model.dims[1])} m tall</span>
            </button>
          </li>
        ))}
      </ul>
    </header>
  );
}
