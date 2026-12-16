import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Check, ChevronDown, Shuffle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { icon } from './coast-ui-kit.mjs';

// Radix menus normally skip Tab. Include the editable seed in keyboard navigation.
function navigate(event) {
  if (event.key !== 'Tab') return;
  event.preventDefault();
  const controls = [...event.currentTarget.querySelectorAll('input, [role=menuitem]:not([data-disabled])')];
  const index = controls.indexOf(event.target);
  controls[(index + (event.shiftKey ? -1 : 1) + controls.length) % controls.length].focus();
}

function IslandMenu({ lang, getSeed, seedLimit, start }) {
  const t = (en, es) => lang === 'es' ? es : en;
  const [draft, setDraft] = useState(getSeed);
  const canApply = draft.trim().length > 0;

  function deal(event, pinned) {
    event.preventDefault();
    start(pinned);
    setDraft(getSeed());
  }

  function edit(event) {
    if (event.key === 'Escape' || event.key === 'Tab') return;
    // Don't let menu typeahead or Home/End intercept text editing.
    event.stopPropagation();
    if (event.key === 'Enter' && !event.nativeEvent.isComposing && canApply) deal(event, draft);
  }

  return (
    <DropdownMenu onOpenChange={() => setDraft(getSeed())}>
      <DropdownMenuTrigger asChild>
        <Button className="ac-new" title={t('Island seed', 'Semilla de la isla')}>
          <span aria-hidden="true" dangerouslySetInnerHTML={{ __html:icon('islands', 19) }} />
          {t('Island', 'Isla')}
          <ChevronDown aria-hidden="true" data-icon="inline-end" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" collisionPadding={8} className="w-52" onKeyDown={navigate}>
        <div className="flex flex-col gap-2 p-2">
          <Label htmlFor="coast-seed-input">{t('Island seed', 'Semilla de la isla')}</Label>
          <Input id="coast-seed-input" value={draft} maxLength={seedLimit} autoComplete="off" spellCheck={false}
            onChange={event => setDraft(event.target.value)} onKeyDown={edit} />
        </div>
        <DropdownMenuGroup>
          <DropdownMenuItem disabled={!canApply} onSelect={event => deal(event, draft)}>
            <Check aria-hidden="true" /> {t('Apply seed', 'Aplicar semilla')}
          </DropdownMenuItem>
          <Separator className="my-1" />
          <DropdownMenuItem onSelect={event => deal(event)}>
            <Shuffle aria-hidden="true" /> {t('New island', 'Nueva isla')}
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function mountIslandMenu(host, props) {
  const root = createRoot(host);
  root.render(<IslandMenu {...props} />);
  return root;
}
