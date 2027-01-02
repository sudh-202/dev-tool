import { Download, Play } from 'lucide-react';
import { focusRing } from '@/components/github/parts';
import { categoryLabel, formatBytes, modelFile, shortCount, type Model3D } from '@/lib/models3d';
import { cn } from '@/lib/utils';
import { Poster } from './Poster';

export function ModelCard({ model, compact, onOpen }: { model: Model3D; compact: boolean; onOpen: (id: string, from: HTMLElement) => void }) {
  return (
    <li className="m3-card relative min-w-0">
      <div data-category={model.category} className="m3-stage relative overflow-hidden rounded-xl">
        <Poster id={model.id} className={cn('m3-lift w-full', compact ? 'p-1.5' : 'p-3')} />
        {model.clips > 0 && (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-md bg-foreground px-1.5 py-0.5 text-[11px] font-medium text-background">
            <Play className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
            Animated
          </span>
        )}
      </div>

      <div className="flex items-start gap-1 pt-2">
        <div className="min-w-0 flex-1">
          <h3 className={cn('truncate font-semibold leading-snug text-foreground', compact ? 'text-sm' : 'text-[15px]')}>
            {/* The button covers the whole card; the download link lies above it. */}
            <button type="button" data-model={model.id} onClick={(e) => onOpen(model.id, e.currentTarget)} className="m3-open max-w-full truncate text-left">
              {model.name}
            </button>
          </h3>
          <p className="mt-0.5 flex flex-wrap gap-x-2.5 text-xs leading-5 text-muted-foreground">
            {!compact && <span>{categoryLabel(model.category)}</span>}
            <span className="whitespace-nowrap tabular-nums">{formatBytes(model.size)}</span>
            <span className="whitespace-nowrap tabular-nums">
              {shortCount(model.tris)} <span className={compact ? 'sr-only' : undefined}>triangles</span>
              {compact && <span aria-hidden="true">tris</span>}
            </span>
          </p>
          {compact && <span className="sr-only">{categoryLabel(model.category)}</span>}
          {model.credit && (
            <p className="truncate text-[11px] leading-4 text-muted-foreground" title={`${model.credit.title} by ${model.credit.author}, ${model.credit.licence}`}>
              By {model.credit.author}, {model.credit.licence}
            </p>
          )}
        </div>
        <a
          href={modelFile(model.id)}
          download={`${model.id}.glb`}
          aria-label={`Download ${model.name}, GLB, ${formatBytes(model.size)}`}
          title="Download GLB"
          className={cn('relative z-10 -mr-1 grid h-11 w-11 shrink-0 place-items-center rounded-lg text-foreground transition-colors hover:bg-muted sm:h-9 sm:w-9', focusRing)}
        >
          <Download className="h-[18px] w-[18px]" aria-hidden="true" />
        </a>
      </div>
    </li>
  );
}
