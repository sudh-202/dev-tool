import { useState } from 'react';
import { Check, Link2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';
import type { Tool } from '@/types';

interface ToolPickerProps {
  tools: Tool[];
  value: string[];
  onChange: (ids: string[]) => void;
}

/** Pick which tools an entry is about. Lists every visible tool, shared catalog included. */
export function ToolPicker({ tools, value, onChange }: ToolPickerProps) {
  const [open, setOpen] = useState(false);
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className="min-h-11 rounded-full sm:min-h-9">
          <Link2 className="h-4 w-4" />
          {value.length ? `${value.length} tool${value.length === 1 ? '' : 's'} linked` : 'Link tools'}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(20rem,calc(100vw-2rem))] p-0">
        <Command>
          <CommandInput placeholder="Find a tool…" />
          <CommandList className="max-h-64">
            <CommandEmpty>No tools found.</CommandEmpty>
            <CommandGroup>
              {tools.map((t) => (
                <CommandItem key={t.id} value={`${t.name} ${t.id}`} onSelect={() => toggle(t.id)} className="min-h-11 sm:min-h-0">
                  <Check className={cn('mr-2 h-4 w-4 shrink-0', value.includes(t.id) ? 'opacity-100' : 'opacity-0')} />
                  <span className="truncate">{t.name}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
