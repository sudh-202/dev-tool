
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Wand2 } from 'lucide-react';
import { parseSmartInput, type ParsedTool } from '@/lib/smartInput';

export type { ParsedTool };

interface SmartInputParserProps {
  onParsed: (tool: ParsedTool) => void;
}

export function SmartInputParser({ onParsed }: SmartInputParserProps) {
  const [input, setInput] = useState('');

  const parse = () => {
    if (!input.trim()) return;
    onParsed(parseSmartInput(input));
    setInput('');
  };

  return (
    <div className="space-y-3">
      <Label htmlFor="smart-input">Smart Input</Label>
      <div className="flex gap-2">
        <Textarea
          id="smart-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Try: 'Add Notion: https://notion.so for docs and planning, great for productivity and team collaboration'"
          className="flex-1"
          rows={2}
        />
        {/* type="button": it sits inside the add-tool form and must not submit it. */}
        <Button
          type="button"
          onClick={parse}
          disabled={!input.trim()}
          className="self-end"
        >
          <Wand2 className="h-4 w-4 mr-1" />
          Parse
        </Button>
      </div>
    </div>
  );
}
