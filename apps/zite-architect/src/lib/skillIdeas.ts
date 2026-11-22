import type { GetProcessGraphOutputType } from 'zitejs/api';

type Step = GetProcessGraphOutputType['steps'][number];
type Connection = GetProcessGraphOutputType['connections'][number];
type Ref = NonNullable<Step['performedBy']>;

export type Agent = 'claude' | 'chatgpt';
export type IdeaKind = 'output' | 'messages' | 'coach' | 'decide' | 'recommend';

export interface SkillIdea {
  id: string;
  kind: IdeaKind;
  title: string;
  blurb: string;
  /** The three plain steps shown on the right of the dialog. */
  happens: [string, string, string];
  /** What the skill-creator should focus the skill on. */
  focus: string;
}

export interface SkillContext {
  processName: string;
  processDescription: string;
  versionName: string;
  versionState: string;
  steps: Step[];
  connections: Connection[];
}

const MESSAGE_APPS = /gmail|outlook|e-?mail|slack|teams|whatsapp|sms|text|intercom|discord|aircall|quo|lemlist|instantly|smartlead/i;

const ordered = (steps: Step[]) => [...steps].sort((a, b) => a.sequence - b.sequence);

/** Skill ideas that fit this process, picked from its steps. */
export function buildIdeas(ctx: SkillContext): SkillIdea[] {
  const steps = ordered(ctx.steps);
  const ideas: SkillIdea[] = [];

  // Things the process makes: a report, a proposal, a contract.
  const outputs = new Map<string, { ref: Ref; n: number; step: Step }>();
  steps.forEach((s, i) => {
    for (const p of s.produces) if (!outputs.has(p.id)) outputs.set(p.id, { ref: p, n: i + 1, step: s });
  });
  for (const { ref, n, step } of [...outputs.values()].slice(0, 3)) {
    ideas.push({
      id: `output-${ref.id}`,
      kind: 'output',
      title: `Build the ${ref.name}`,
      blurb: `Drafts the ${ref.name} you make in step ${n}`,
      happens: [
        'Your AI asks a few easy questions',
        `You paste in an old ${ref.name} as an example`,
        'It builds your Skill and helps you save it',
      ],
      focus: `Create a Skill that drafts the "${ref.name}", which is produced in step ${n} ("${step.title}"). The Skill should turn the details the person gives it into a finished ${ref.name} that matches their example in structure, tone and level of detail.`,
    });
  }

  // Emails and chat messages sent along the way.
  const msgApps = new Map<string, string>();
  for (const s of steps) {
    for (const r of [s.performedBy, ...s.uses]) if (r && MESSAGE_APPS.test(r.name)) msgApps.set(r.id, r.name);
  }
  if (msgApps.size) {
    const names = [...msgApps.values()];
    ideas.push({
      id: 'messages',
      kind: 'messages',
      title: 'Draft my messages',
      blurb: `Writes the messages you send in ${names.slice(0, 2).join(' and ')}${names.length > 2 ? ' and more' : ''}`,
      happens: [
        'Your AI asks who you write to and when',
        'You paste in a couple of messages you were happy with',
        'It builds your Skill and helps you save it',
      ],
      focus: `Create a Skill that drafts the emails and chat messages sent during this process (in ${names.join(', ')}). It should know which step each message belongs to, who it goes to, and write it in the person's own voice, ready to copy and send.`,
    });
  }

  ideas.push({
    id: 'coach',
    kind: 'coach',
    title: 'Step-by-step coach',
    blurb: `Walks you through all ${steps.length} step${steps.length === 1 ? '' : 's'}`,
    happens: [
      'Your AI asks which steps are yours',
      'You tell it where you usually get stuck',
      'It builds your Skill and helps you save it',
    ],
    focus: 'Create a Skill that coaches the person through this process one step at a time: it says what to do next, what to check before moving on, who to hand off to, and drafts anything they need along the way.',
  });

  const decision = steps.find((s) => s.stepType === 'Decision');
  if (decision) {
    const q = decision.title.trim();
    ideas.push({
      id: 'decide',
      kind: 'decide',
      title: 'Help me decide',
      blurb: q.endsWith('?') ? q : `For "${q}"`,
      happens: [
        'Your AI asks how you make this call today',
        'You share a past example of each outcome',
        'It builds your Skill and helps you save it',
      ],
      focus: `Create a Skill that helps the person make the decisions in this process (such as "${q}"). Given the facts of a case, it should recommend an outcome, explain why in plain words, and say what happens next for each outcome. The person always makes the final call.`,
    });
  }

  return ideas;
}

export const RECOMMEND: SkillIdea = {
  id: 'recommend',
  kind: 'recommend',
  title: 'Not sure? Let AI recommend',
  blurb: 'It asks about your work, then suggests the best ideas',
  happens: [
    'Your AI asks about your part of this process',
    'It suggests two or three Skills that would save you time',
    'You pick one, and it builds it and helps you save it',
  ],
  focus: 'Do not decide on a Skill yet. First interview the person, then recommend two or three Skills that would save them the most time in this process, each in one plain sentence with a rough sense of the time it saves. Let them pick one, then build that one.',
};

function refName(r: Ref | null) {
  return r ? r.name : 'Unassigned';
}

function processText(ctx: SkillContext) {
  const steps = ordered(ctx.steps);
  const byId = new Map(steps.map((s, i) => [s.id, { s, n: i + 1 }]));
  const lines = steps.map((s, i) => {
    const parts = [`${i + 1}. ${s.title}${s.stepType && s.stepType !== 'Task' ? ` [${s.stepType}]` : ''}`];
    parts.push(`   Done by: ${refName(s.performedBy)}${s.performedBy?.actorClass === 'System' ? ' (an app, runs on its own)' : ''}`);
    if (s.description.trim()) parts.push(`   What happens: ${s.description.trim()}`);
    if (s.uses.length) parts.push(`   Uses: ${s.uses.map((u) => u.name).join(', ')}`);
    if (s.produces.length) parts.push(`   Produces: ${s.produces.map((u) => u.name).join(', ')}`);
    if (s.checklist.length) parts.push(`   Checklist: ${s.checklist.map((c) => c.text).join('; ')}`);
    if (s.minutesPerRun) parts.push(`   Takes about: ${s.minutesPerRun} min`);
    const next = ctx.connections
      .filter((c) => c.fromStepId === s.id && byId.has(c.toStepId))
      .map((c) => {
        const t = byId.get(c.toStepId)!;
        return `${c.label ? `${c.label} → ` : ''}step ${t.n} (${refName(t.s.performedBy)})`;
      });
    if (next.length) parts.push(`   Next: ${next.join('; ')}`);
    return parts.join('\n');
  });
  return lines.join('\n');
}

const SETUP: Record<Agent, string> = {
  claude: `SAVING IT IN CLAUDE
Walk me through it one click at a time, and wait for me to say "done" after each one.
- The simplest way is a Claude Project: open Projects in the left sidebar, create a new project named after the Skill, open its project instructions, and paste the Skill in. From then on, every chat I start inside that project uses it.
- If my Claude account has the Skills feature turned on (under Settings, then Capabilities), offer that as another option: the Skill is saved as a file named SKILL.md inside a folder named after the Skill, zipped and uploaded there.
- Screens change over time. If what I describe doesn't match your directions, ask me what I see and adjust.`,
  chatgpt: `SAVING IT IN CHATGPT
Walk me through it one click at a time, and wait for me to say "done" after each one.
- The simplest way is a Custom GPT: open GPTs in the sidebar, choose Create, switch to Configure, give it the Skill's name, and paste the Skill into Instructions. If I attached an example earlier, add it under Knowledge too. Then save it, just for me.
- If I can't create GPTs on my plan, use a ChatGPT Project instead: create a project named after the Skill and paste the Skill into the project's instructions.
- Screens change over time. If what I describe doesn't match your directions, ask me what I see and adjust.`,
};

/** The full skill-creator prompt for one idea. */
export function buildSkillPrompt(ctx: SkillContext, idea: SkillIdea, agent: Agent) {
  const live = ctx.versionState === 'Current';
  return `You are a friendly Skill coach. Help me turn part of my work into a Skill for you, my AI assistant.

A Skill is like a recipe card for you: it explains how I do one job, step by step, with examples of what good looks like, so you follow my way instead of guessing. I am not technical, so keep everything simple.

WHAT WE'RE MAKING
${idea.focus}

THE PROCESS
Process: ${ctx.processName}
${ctx.processDescription.trim() ? `About it: ${ctx.processDescription.trim()}\n` : ''}Version: ${ctx.versionName} (${live ? 'how we work today' : ctx.versionState === 'Future' ? 'a planned new way of working, not live yet' : ctx.versionState})

Steps:
${processText(ctx)}

HOW TO TALK TO ME
- Use short, plain sentences, the way you'd explain it to a smart 8th grader. No jargon. If you must use a technical word, explain it in a few words.
- Ask ONE question at a time and wait for my answer. Give a short example answer with each question so I know what you mean.
- I can say "skip" to any question. Make a sensible guess and tell me what you guessed.

1. SAY HELLO
In two sentences, tell me what Skill we're making together and that it takes about 5 minutes.

2. INTERVIEW ME
Ask about these, one at a time:
- My role, and which of the steps above I do myself.
- An example of great work for this job. Ask me to paste in something real, like an old report, a past email or notes. Tell me to remove anything private first.
- How often I do this, and which part is slowest or most annoying.
Then ask any follow-up you truly need, at most two more questions.

3. BUILD THE SKILL
- Write the finished Skill in one code block so it's easy to copy. Use this layout:
  ---
  name: a-short-name-with-dashes
  description: One sentence saying what this Skill does and when to use it.
  ---
  # Skill name
  ## When to use this
  ## What you need from me
  ## Steps
  ## What good looks like (based on my example)
  ## Rules
- Write it for you, the AI, so you can follow it later without this chat.
- The Skill can mention apps like the ones in the steps, but say clearly that I do anything inside those apps myself, unless my AI tool is actually connected to them.
- Decisions and approvals always stay with me: the Skill recommends, and I decide.
- Then try it once with me on a small, made-up example, and ask if anything should change. Update it if so.

4. ${SETUP[agent]}

When it's saved, tell me in one sentence how to use it next time.

Start now with step 1.`;
}

export function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'skill';
}
