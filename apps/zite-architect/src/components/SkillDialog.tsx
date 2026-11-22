import { useMemo, useState } from 'react';
import { BookOpen, Check, ChevronDown, Copy, Download, ExternalLink, FileText, ListChecks, Mail, Sparkles, Split, Wand2, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { cn } from '@project/components/lib/utils';
import claudeLogo from '../assets/logos/claude.svg';
import chatgptLogo from '../assets/logos/chatgpt.svg';
import { Agent, buildIdeas, buildSkillPrompt, IdeaKind, RECOMMEND, SkillContext, SkillIdea, slug } from '../lib/skillIdeas';

const ICONS: Record<IdeaKind, typeof FileText> = {
  output: FileText,
  messages: Mail,
  coach: ListChecks,
  decide: Split,
  recommend: Sparkles,
};

const AGENTS: Record<Agent, { name: string; logo: string; url: string }> = {
  claude: { name: 'Claude', logo: claudeLogo, url: 'https://claude.ai/new' },
  chatgpt: { name: 'ChatGPT', logo: chatgptLogo, url: 'https://chatgpt.com/' },
};

const EXPLAINER_KEY = 'skill-explainer-hidden';

/** Pick part of a process, and copy a prompt that has your AI interview you and build a Skill for it. */
export default function SkillDialog({ ctx, onClose }: { ctx: SkillContext; onClose: () => void }) {
  const ideas = useMemo(() => buildIdeas(ctx), [ctx]);
  const [pickedId, setPickedId] = useState(ideas[0]?.id ?? RECOMMEND.id);
  const [agent, setAgent] = useState<Agent>('claude');
  const [hideExplainer, setHideExplainer] = useState(() => localStorage.getItem(EXPLAINER_KEY) === '1');
  const picked = [...ideas, RECOMMEND].find((i) => i.id === pickedId) ?? RECOMMEND;
  const empty = ctx.steps.length === 0;

  const toggleExplainer = (hidden: boolean) => {
    setHideExplainer(hidden);
    localStorage.setItem(EXPLAINER_KEY, hidden ? '1' : '0');
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-4xl gap-0 overflow-y-auto p-0">
        <DialogHeader className="space-y-1.5 border-b border-border px-6 py-5 text-left">
          <DialogTitle className="flex items-start gap-2 pr-6 text-lg leading-snug">
            <Wand2 className="mt-1 h-5 w-5 shrink-0 text-primary" />
            Use AI to automate parts of {ctx.processName} with a Skill
          </DialogTitle>
          <DialogDescription>
            Pick a part of this process to hand off. Your AI will ask you a few questions, then build the Skill with you.
          </DialogDescription>
          <Explainer hidden={hideExplainer} onToggle={toggleExplainer} />
        </DialogHeader>

        {empty ? (
          <div className="px-6 py-12 text-center">
            <ListChecks className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-3 font-medium">This version has no steps yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Add the steps of the process first, and ideas for Skills will show up here.</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-[1.25fr_1fr]">
            <div className="space-y-3 border-b border-border p-6 md:border-b-0 md:border-r">
              <SectionLabel>Ideas for this process</SectionLabel>
              <div className="grid gap-3 sm:grid-cols-2">
                {ideas.map((idea) => (
                  <IdeaCard key={idea.id} idea={idea} active={idea.id === pickedId} onPick={() => setPickedId(idea.id)} />
                ))}
              </div>
              <IdeaCard idea={RECOMMEND} active={pickedId === RECOMMEND.id} onPick={() => setPickedId(RECOMMEND.id)} wide />
            </div>
            <SidePanel ctx={ctx} idea={picked} agent={agent} setAgent={setAgent} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Explainer({ hidden, onToggle }: { hidden: boolean; onToggle: (hidden: boolean) => void }) {
  if (hidden) {
    return (
      <button onClick={() => onToggle(false)} className="flex items-center gap-1 pt-1 text-xs font-medium text-primary hover:underline">
        <BookOpen className="h-3.5 w-3.5" /> What's a Skill?
      </button>
    );
  }
  return (
    <div className="relative mt-3 flex gap-3 rounded-lg bg-muted/70 p-4">
      <BookOpen className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
      <div className="pr-6">
        <div className="text-sm font-semibold text-foreground">What's a Skill?</div>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          A Skill is like a recipe card you give your AI. It explains how you do one job, step by step, with examples of what good
          looks like. You make it once, and after that, whenever you ask your AI to do that job, it follows your recipe instead of guessing.
        </p>
      </div>
      <button onClick={() => onToggle(true)} aria-label="Hide" className="absolute right-2 top-2 rounded p-1 text-muted-foreground hover:bg-background hover:text-foreground">
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{children}</div>;
}

function IdeaCard({ idea, active, onPick, wide }: { idea: SkillIdea; active: boolean; onPick: () => void; wide?: boolean }) {
  const Icon = ICONS[idea.kind];
  return (
    <button
      onClick={onPick}
      className={cn(
        'w-full rounded-xl border p-4 text-left transition-all',
        wide ? 'flex items-center gap-3 border-dashed' : 'flex flex-col',
        active ? 'border-primary bg-primary/5 shadow-sm ring-1 ring-primary' : 'border-border hover:border-primary/40 hover:bg-muted/40',
      )}
    >
      <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <span className={wide ? '' : 'mt-3'}>
        <span className="block text-sm font-semibold text-foreground">{idea.title}</span>
        <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{idea.blurb}</span>
      </span>
    </button>
  );
}

function SidePanel({ ctx, idea, agent, setAgent }: { ctx: SkillContext; idea: SkillIdea; agent: Agent; setAgent: (a: Agent) => void }) {
  const [showPrompt, setShowPrompt] = useState(false);
  const prompt = useMemo(() => buildSkillPrompt(ctx, idea, agent), [ctx, idea, agent]);
  const a = AGENTS[agent];
  // "Copied" belongs to the prompt that was copied, not whatever is picked now.
  const key = `${idea.id}-${agent}`;
  const [copiedKey, setCopiedKey] = useState('');
  const isCopied = copiedKey === key;

  // Copying and opening the AI are two clicks: opening a tab in the same click
  // moves focus away, and the browser then refuses to copy.
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopiedKey(key);
      toast.success('Prompt copied. Now open ' + a.name + ' and paste it.');
    } catch {
      toast.error("Couldn't copy. Allow clipboard access and try again.");
    }
  };

  const download = () => {
    const blob = new Blob([prompt], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${slug(ctx.processName)}-${slug(idea.title)}-skill.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 p-6">
      <div className="space-y-3">
        <SectionLabel>What happens</SectionLabel>
        <ol className="space-y-2.5">
          {idea.happens.map((h, i) => (
            <li key={i} className="flex items-start gap-2.5 text-sm text-foreground">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">{i + 1}</span>
              {h}
            </li>
          ))}
        </ol>
      </div>

      <div className="space-y-2">
        <SectionLabel>Your AI</SectionLabel>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(AGENTS) as Agent[]).map((k) => (
            <button
              key={k}
              onClick={() => setAgent(k)}
              className={cn(
                'flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors',
                agent === k ? 'border-primary bg-primary/5 text-foreground ring-1 ring-primary' : 'border-border text-muted-foreground hover:bg-muted/50',
              )}
            >
              <img src={AGENTS[k].logo} alt="" className="h-4 w-4" /> {AGENTS[k].name}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <Button className="h-10 w-full" variant={isCopied ? 'outline' : 'default'} onClick={copy}>
          {isCopied ? <Check className="mr-1.5 h-4 w-4" /> : <Copy className="mr-1.5 h-4 w-4" />}
          {isCopied ? 'Copied' : 'Copy prompt'}
        </Button>
        <Button className="h-10 w-full" variant={isCopied ? 'default' : 'outline'} asChild>
          <a href={a.url} target="_blank" rel="noopener noreferrer">
            <img src={a.logo} alt="" className="mr-1.5 h-4 w-4" /> Open {a.name}
            <ExternalLink className="ml-1.5 h-3.5 w-3.5 opacity-70" />
          </a>
        </Button>
        <p className="text-center text-xs text-muted-foreground">Copy, open {a.name}, then paste it into a new chat.</p>
        <div className="flex items-center justify-center gap-4 pt-1 text-xs">
          <button onClick={download} className="flex items-center gap-1 text-muted-foreground hover:text-foreground">
            <Download className="h-3.5 w-3.5" /> Download as .md
          </button>
          <button onClick={() => setShowPrompt((v) => !v)} className="flex items-center gap-1 text-muted-foreground hover:text-foreground">
            <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', showPrompt && 'rotate-180')} /> See the full prompt
          </button>
        </div>
      </div>

      {showPrompt && (
        <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-muted p-3 font-mono text-[11px] leading-relaxed text-muted-foreground">{prompt}</pre>
      )}

      <p className="text-[11px] text-muted-foreground">
        Built from {ctx.versionState === 'Current' ? 'the live version' : `"${ctx.versionName}"`} · {ctx.steps.length} step{ctx.steps.length === 1 ? '' : 's'}
      </p>
    </div>
  );
}
