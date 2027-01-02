import { useEffect, useRef, useState } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { Check, Copy, Download, Link } from 'lucide-react';
import { focusRing } from '@/components/github/parts';
import { fiberSnippet, formatBytes, htmlSnippet, isNonCommercial, metres, modelFile, threeSnippet, type Model3D } from '@/lib/models3d';
import { cn } from '@/lib/utils';

const ring = cn(focusRing, 'focus-visible:ring-offset-card');

function CopyButton({ text, label, icon: Icon, className }: { text: () => string; label: string; icon: typeof Link; className?: string }) {
  const [state, setState] = useState<'' | 'Copied' | 'Could not copy'>('');
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = () => {
    const done = (next: 'Copied' | 'Could not copy') => {
      setState(next);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setState(''), 1800);
    };
    if (!navigator.clipboard) return done('Could not copy');
    navigator.clipboard.writeText(text()).then(
      () => done('Copied'),
      () => done('Could not copy')
    );
  };
  return (
    <button type="button" onClick={copy} className={cn('inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium', ring, className)}>
      {state === 'Copied' ? <Check className="h-4 w-4 shrink-0" aria-hidden="true" /> : <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
      <span aria-live="polite">{state || label}</span>
    </button>
  );
}

const CODE: { id: string; label: string; code: (model: Model3D) => string }[] = [
  { id: 'three', label: 'Three.js', code: threeSnippet },
  { id: 'fiber', label: 'React Three Fiber', code: fiberSnippet },
  { id: 'html', label: 'HTML', code: htmlSnippet },
];

const heading = 'text-base font-semibold text-foreground';
const outLink = cn('rounded-sm font-medium text-foreground underline underline-offset-2 hover:no-underline', ring);

/** Beside the 3D view: the download, the numbers, the code and the licence. */
export function Facts({ model }: { model: Model3D }) {
  const { credit } = model;
  const unpaid = !!credit && isNonCommercial(credit);
  const facts: [string, string][] = [
    ['Width', `${metres(model.dims[0])} m`],
    ['Height', `${metres(model.dims[1])} m`],
    ['Depth', `${metres(model.dims[2])} m`],
    ['Triangles', model.tris.toLocaleString('en')],
    ['File size', formatBytes(model.size)],
    ['Motions in the file', model.clips ? String(model.clips) : 'None'],
    ['Skeleton', model.rigged ? 'Rigged' : 'None'],
    ['Textures', model.textured ? 'Included' : 'Plain colours'],
  ];
  return (
    <>
      <div className="mt-3 flex flex-wrap gap-2">
        <a href={modelFile(model.id)} download={`${model.id}.glb`} className={cn('m3-solid flex h-11 flex-[1_1_170px] items-center justify-center gap-2 px-4 text-[15px] font-semibold', ring)}>
          <Download className="h-[18px] w-[18px]" aria-hidden="true" />
          Download GLB
        </a>
        {/* Keyed, so that "Copied" does not stay when the next model is shown. */}
        <CopyButton key={model.id} label="Copy link" icon={Link} text={() => `${window.location.origin}/models?model=${model.id}`} className="m3-outline h-11 flex-[0_1_130px] px-3" />
      </div>
      {unpaid && <p className="mt-2 text-sm font-medium text-foreground">For non-commercial use only.</p>}

      <dl className="mt-5 grid grid-cols-2 gap-x-5 text-sm">
        {facts.map(([name, value]) => (
          <div key={name} className="min-w-0 border-t border-border py-2">
            <dt className="text-[13px] leading-5 text-muted-foreground">{name}</dt>
            <dd className="font-medium leading-5 tabular-nums text-foreground">{value}</dd>
          </div>
        ))}
      </dl>

      <section aria-label="Use it in your project" className="mt-5">
        <h3 className={heading}>Use it in your project</h3>
        <Tabs.Root defaultValue={CODE[0].id} className="mt-2 overflow-hidden rounded-[10px] border border-border">
          <Tabs.List aria-label="Kind of code" className="flex overflow-x-auto border-b border-border px-1 gp-scroll-hide">
            {CODE.map((c) => (
              <Tabs.Trigger key={c.id} value={c.id} className={cn('m3-tab m3-tab-small', focusRing, 'focus-visible:ring-inset focus-visible:ring-offset-0')}>
                {c.label}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          {CODE.map((c) => (
            <Tabs.Content key={c.id} value={c.id} tabIndex={-1} className="outline-none">
              <pre tabIndex={0} aria-label={`${c.label} code`} className={cn('max-h-[260px] overflow-auto bg-muted px-3.5 py-3 font-mono text-xs leading-[1.65] text-foreground', focusRing, 'focus-visible:ring-inset focus-visible:ring-offset-0')}>
                <code>{c.code(model)}</code>
              </pre>
              <CopyButton key={model.id} label="Copy code" icon={Copy} text={() => c.code(model)} className="h-11 w-full border-t border-border text-foreground transition-colors hover:bg-muted focus-visible:ring-inset focus-visible:ring-offset-0 min-[900px]:h-10" />
            </Tabs.Content>
          ))}
        </Tabs.Root>
      </section>

      <section aria-label="Licence" className="mt-6">
        <h3 className={heading}>Licence</h3>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          {credit ? (
            <>
              Based on{' '}
              <a href={credit.url} target="_blank" rel="noopener noreferrer" className={outLink}>
                {credit.title} by {credit.author}
              </a>
              , changed for this library. Licence:{' '}
              <a href={credit.licenceUrl} target="_blank" rel="noopener noreferrer" className={outLink}>
                {credit.licence}
              </a>
              .{unpaid && ' It is for non-commercial use: do not put it in work that you sell or earn money with.'}
              {credit.licence.startsWith('CC BY') && ' Name the author when you use it.'}
              {/\bSA\b/.test(credit.licence) && ' Share your own changed versions under the same licence.'}
            </>
          ) : (
            'Made by DevTools. Free to use in your projects.'
          )}
        </p>
      </section>

      <details className="mt-4 text-sm text-muted-foreground">
        <summary className={cn('inline-flex min-h-11 cursor-pointer items-center rounded-sm font-medium text-foreground underline underline-offset-4 min-[900px]:min-h-8', ring)}>How to move around</summary>
        <p className="mt-1 leading-relaxed">
          Drag to turn, scroll or pinch to zoom. On a keyboard, left and right change the model, Shift with an arrow turns it, plus and minus zoom.
        </p>
      </details>
    </>
  );
}
