import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { readJson } from '@/lib/jsonTool';

export default function Utilities() {
  const [text, setText] = useState('');
  const [copied, setCopied] = useState(false);
  const result = text.trim() ? readJson(text) : null;

  const write = (indent: number) => {
    if (result?.ok) setText(JSON.stringify(result.value, null, indent));
  };
  const copy = () =>
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    });

  return (
    <AppLayout contribute={false}>
      <div className="mx-auto w-full max-w-4xl px-4 py-8">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">Developer utilities</h1>
        <h2 className="mt-6 text-lg font-semibold text-foreground">JSON formatter and validator</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Runs in your browser. What you paste is not sent anywhere. Suggested by Amol Navsupe.
        </p>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="JSON"
          placeholder='{"paste": "your JSON here"}'
          spellCheck={false}
          className="mt-4 min-h-[45vh] font-mono text-sm"
        />
        <p role="status" className={`mt-2 min-h-5 text-sm [overflow-wrap:anywhere] ${result && !result.ok ? 'text-destructive' : 'text-muted-foreground'}`}>
          {result ? (result.ok ? 'Valid JSON.' : `Not valid: ${result.message}`) : ''}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button onClick={() => write(2)} disabled={!result?.ok}>Format</Button>
          <Button variant="outline" onClick={() => write(0)} disabled={!result?.ok}>Minify</Button>
          <Button variant="outline" onClick={copy} disabled={!text}>{copied ? 'Copied' : 'Copy'}</Button>
          <Button variant="ghost" onClick={() => setText('')} disabled={!text}>Clear</Button>
        </div>
        <p className="mt-8 text-sm text-muted-foreground">
          Missing a utility? <Link to="/suggest" className="underline underline-offset-4 hover:text-foreground">Suggest a tool</Link>.
        </p>
      </div>
    </AppLayout>
  );
}
