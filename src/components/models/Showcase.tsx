import { useEffect, useRef, useState } from 'react';
import { Shuffle } from 'lucide-react';
import { focusRing } from '@/components/github/parts';
import { metres, SHOWCASE, type Model3D } from '@/lib/models3d';
import { cn } from '@/lib/utils';
import { picturesOnly, useMedia, whenIdle } from './live';
import type { LiveStage } from './live3d';
import { Poster } from './Poster';

/** The large model of the header: its picture, and on large screens the model itself in the same place once the page is idle. */
function Feature({ model, quiet, onOpen }: { model: Model3D; quiet: boolean; onOpen: () => void }) {
  const figure = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const wide = useMedia('(min-width: 1024px)');
  const still = useMedia('(prefers-reduced-motion: reduce)');
  const [stage, setStage] = useState<LiveStage | null>(null);
  /** Nothing loads before the header has been in sight with no model open. */
  const [begun, setBegun] = useState(false);
  const [drawn, setDrawn] = useState('');
  const { id, size } = model;
  const wanted = wide && !still && !picturesOnly();

  useEffect(() => {
    if (!wanted || quiet || begun || !figure.current) return;
    const seen = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setBegun(true);
    });
    seen.observe(figure.current);
    return () => seen.disconnect();
  }, [wanted, quiet, begun]);

  useEffect(() => {
    if (!wanted || !begun) return;
    let gone = false;
    let made: LiveStage | null = null;
    const end = () => {
      gone = true;
      setStage(null);
      setDrawn('');
      made?.dispose();
      made = null;
    };
    const callOff = whenIdle(() => {
      import('./live3d').then(
        ({ createLiveStage }) => {
          if (gone) return;
          // When the graphics chip lets go of the canvas, the picture takes over for good.
          made = createLiveStage(3, end);
          setStage(made);
        },
        () => undefined
      );
    });
    return () => {
      callOff();
      end();
    };
  }, [wanted, begun]);

  useEffect(() => {
    if (!stage || !host.current) return;
    const call = new AbortController();
    stage.show(host.current, { id, bytes: size }, { signal: call.signal, sway: true }).then(
      () => {
        if (!call.signal.aborted) setDrawn(id);
      },
      // The picture stays.
      () => undefined
    );
    return () => {
      call.abort();
      stage.hide();
      setDrawn('');
    };
  }, [stage, id, size]);

  useEffect(() => {
    stage?.setPaused(quiet);
  }, [stage, quiet]);

  return (
    <div ref={figure} className="m3-feature">
      <Poster id={id} eager className={cn('h-full w-full', drawn === id && 'opacity-0')} />
      <div ref={host} className="absolute inset-0" />
      {/* For the mouse only: the button below does the same and has a name. */}
      <button type="button" tabIndex={-1} aria-hidden="true" onClick={onOpen} className="absolute inset-0 cursor-pointer" />
    </div>
  );
}

/** The top of the page: a studio with one model in it, and a few more to choose from. */
export function Showcase({ models, quiet, onOpen }: { models: Model3D[]; /** A model is open: nothing moves here. */ quiet: boolean; onOpen: (id: string, from: HTMLElement) => void }) {
  const choices = SHOWCASE.flatMap((id) => models.find((m) => m.id === id) ?? []);
  const [chosen, setChosen] = useState(choices[0]?.id);
  const openButton = useRef<HTMLButtonElement>(null);
  const model = choices.find((m) => m.id === chosen) ?? choices[0];
  const moving = models.filter((m) => m.clips > 0).length;
  const open = () => {
    if (model && openButton.current) onOpen(model.id, openButton.current);
  };

  return (
    <header className="m3-stage m3-hero">
      <div className="m3-hero-text px-5 pt-6 sm:px-8 lg:self-center lg:py-6 lg:pr-0">
        <h1 className="text-[2.25rem] font-bold leading-none tracking-tight text-foreground sm:text-[2.75rem]">3D models</h1>
        <p className="mt-3 max-w-[40ch] text-base leading-snug text-foreground">
          {models.length} models for games and 3D scenes, {moving} of them with motions in the file. Every one is a GLB, free to download.
        </p>
        <button
          type="button"
          onClick={(e) => models.length && onOpen(models[Math.floor(Math.random() * models.length)].id, e.currentTarget)}
          className={cn('m3-outline mt-5 hidden h-10 items-center gap-2 px-3.5 text-sm font-medium sm:inline-flex', focusRing)}
        >
          <Shuffle className="h-4 w-4" aria-hidden="true" />
          Open a random model
        </button>
      </div>

      {model && (
        <>
          <div className="m3-hero-model">
            <Feature model={model} quiet={quiet} onOpen={open} />
          </div>

          <div className="m3-hero-bar flex flex-wrap items-center justify-between gap-x-5 gap-y-3 px-5 pb-4 sm:px-8">
            <div className="flex min-w-0 flex-[1_1_260px] items-center justify-between gap-4 lg:justify-start">
              <p className="min-w-0" aria-live="polite">
                <span className="block text-[15px] font-semibold leading-tight text-foreground">{model.name}</span>
                <span className="mt-1 flex flex-wrap gap-x-3 text-[13px] leading-tight tabular-nums text-[color:var(--m3-ink)]">
                  <span className="whitespace-nowrap">{metres(model.dims[1])} m tall</span>
                  <span className="whitespace-nowrap">{model.tris.toLocaleString('en')} triangles</span>
                </span>
                {model.credit && (
                  <span className="mt-0.5 block text-xs leading-tight text-[color:var(--m3-ink)]">
                    By {model.credit.author}, {model.credit.licence}
                  </span>
                )}
              </p>
              <button ref={openButton} type="button" onClick={open} className={cn('m3-solid h-11 shrink-0 px-4 text-sm font-semibold sm:h-10', focusRing)}>
                Open model
              </button>
            </div>
            <div role="group" aria-label="Choose the model shown here" className="gp-scroll-hide -mx-5 flex min-w-0 gap-1.5 overflow-x-auto px-5 py-1 sm:mx-0 sm:px-1">
              {choices.map((m) => (
                <button key={m.id} type="button" aria-label={m.name} title={m.name} aria-pressed={m.id === model.id} onClick={() => setChosen(m.id)} className={cn('m3-thumb', focusRing)}>
                  <Poster id={m.id} eager className="h-full w-full" />
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </header>
  );
}
