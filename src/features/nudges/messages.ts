import type { Tone } from '@/store/types';
import { t, tn } from '@/lib/i18n';

/**
 * Copy for nudges. Each situation has lines per tone; `pick` chooses one
 * deterministically per day so text doesn't change on every render.
 */
type Bank = Record<Tone, string[]>;

export const MESSAGES = {
  // ---- Morning: plan your day (notification body) ----
  planPrompt: {
    gentle: [
      'A few quiet minutes of planning makes the whole day lighter.',
      'What would make today feel like a good day?',
      'Start small. Choose what matters most.',
      'Pick one thing that would make today count.',
      'Coffee, then a quick plan. You’ve got this.',
    ],
    balanced: [
      'Take two minutes to shape your day.',
      'Choose your few important things for today.',
      'A clear plan now makes the rest of the day easier.',
      'Decide your top three before the day decides for you.',
      'Two minutes now saves an hour of drifting later.',
      'Before the day plans you, plan the day.',
    ],
    savage: [
      'Up! Decide what today is for before anything else.',
      'No plan, no progress. Set your day now!',
      'Pick the one thing you’ll finish today. Go!',
      'Phone down, plan up. Two minutes. Now!',
      'Today won’t plan itself. Open the app and do it!',
      'Before the day plans you, plan the day.',
    ],
  },
  // ---- Morning briefing (after the list of today's plans) ----
  morningBrief: {
    gentle: ['This is your day. One step at a time.', 'Start with the first one. The rest gets easier.', 'Small steps today, a better you tomorrow.'],
    balanced: ['This is your day. Make it count.', 'Start with the hardest one. Momentum does the rest.', 'You planned it. Now keep your word to yourself.'],
    savage: ['This is your day. Don’t waste it!', 'No snoozing on your goals. Start now!', 'You planned it. Now go do it!'],
  },
  // ---- Night: plan your day for tomorrow (notification body) ----
  planTomorrow: {
    gentle: [
      'Tomorrow-you will thank you. Take 2 minutes to plan your day.',
      'Things left unplanned get forgotten. Two calm minutes sets tomorrow up.',
      'Each plan you make is a small step toward who you want to be.',
      'Choose what matters for tomorrow, then rest knowing it’s handled.',
    ],
    balanced: [
      'Tomorrow-you will thank you. Take 2 minutes to plan your day.',
      'Disciplined people plan the night before. Your turn.',
      'Don’t leave tomorrow to chance. Plan it now.',
      'Discipline starts tonight. Choose tomorrow’s top three.',
      'Don’t leave it for later. Plan tomorrow now and wake up ready.',
      'Better every day: two minutes tonight beats a slow start tomorrow.',
    ],
    savage: [
      'Disciplined people plan the night before. Your turn.',
      'Don’t leave tomorrow to chance. Plan it now.',
      'Putting it off is how things get forgotten. Plan tomorrow now!',
      'Disciplined people decide tonight. Open the app and plan it!',
      'No more “later”. Set tomorrow up before you sleep. Go!',
    ],
  },
  // ---- Overdue plans (on Today, and added to the morning notification) ----
  overdue: {
    gentle: [
      'A few things are still waiting. Pick one whenever you’re ready.',
      'No rush. Choose one of these and begin.',
      'Some things carried over. That’s okay. Start with one.',
    ],
    balanced: [
      'These are still waiting. Move them to today, or let them go.',
      'Give each of these a new day, or cross it off for good.',
      'Old plans pile up. Decide: today, later, or never.',
    ],
    savage: [
      'These have waited long enough. Finish one now!',
      'Stop scrolling. Start with the oldest one. Go!',
      'Every day you skip these, they get heavier. Clear one now!',
    ],
  },
  // ---- Evening: what's left ----
  unfinished: {
    gentle: ['There’s still time for one more, if you’d like.', 'Almost there. One more?', 'Whatever’s left can wait for tomorrow. Or try one now.'],
    balanced: ['A little left for today. Finish what you can.', 'Close the day well. One more tick.', 'Finish one more, then move the rest to tomorrow.'],
    savage: ['You planned these. Finish one before you rest!', 'The day’s not over. Get one more done!', 'Not done yet. Five minutes. Go!'],
  },
  /** Evening on a day with nothing left (or a future day). */
  eveningReview: {
    gentle: ['How did today go? Take a moment to look back.', 'Nice work today. Plan tomorrow while it’s fresh?'],
    balanced: ['Check today off and set up tomorrow.', 'Two minutes: review today, plan tomorrow.'],
    savage: ['Review today. Plan tomorrow. Then rest!', 'Tomorrow starts tonight. Plan it now!'],
  },
  // ---- Streak ----
  streakRisk: {
    gentle: ['One small thing today keeps your streak going.', 'Your streak would love one small tick today.'],
    balanced: ['Your streak is waiting. One habit or one plan keeps it going.', 'Don’t lose your streak. One small thing is enough.'],
    savage: ['Your streak dies at midnight! Do one thing now!', 'All that work, gone at midnight? Tick one thing now!'],
  },
  // ---- Celebrations (in the app) ----
  done: {
    gentle: ['Nicely done.', 'One less thing.', 'Lovely.', 'Well done.', 'That’s progress.'],
    balanced: ['Done. Well done.', 'That’s one more.', 'Good progress.', 'Steady work.', 'Ticked off.'],
    savage: ['Done! Keep the momentum!', 'Good. On to the next!', 'That’s how days get finished!', 'Yes! Next one!'],
  },
  allDone: {
    gentle: ['Everything’s done. Rest well.', 'All clear. Enjoy your evening.'],
    balanced: ['All done for today. Enjoy the quiet.', 'Everything ticked. Good day.'],
    savage: ['Every task finished. That’s a full day!', 'All done! That’s how it’s done!'],
  },
  // ---- Reminders: plain for Gentle and Firm, pushy for Relentless ----
  /** A timed plan, at its time. */
  remindNow: {
    gentle: ['It’s time for this.'],
    balanced: ['It’s time for this.', 'You said you’d do this. Keep your word to yourself.', 'Putting it off is how it gets forgotten. Do it now.', '5 minutes on this beats an hour of worrying about it.'],
    savage: [
      'Still not done? Do it now!',
      'No more waiting. Go!',
      'Now. Not later. Go!',
      'Stop thinking about it. Start it.',
      'This is the moment. Don’t let it slip.',
      'Drop what you’re doing. This comes first.',
      'You planned this for a reason. Go!',
      'You said you’d do this. Keep your word to yourself.',
      'Putting it off is how it gets forgotten. Do it now.',
      '5 minutes on this beats an hour of worrying about it.',
    ],
  },
  /** An untimed plan for today, or an early heads-up. */
  remindToday: {
    gentle: ['On your list for today.'],
    balanced: ['On your list for today.', 'You said you’d do this. Keep your word to yourself.', 'Putting it off is how it gets forgotten. Do it now.', '5 minutes on this beats an hour of worrying about it.'],
    savage: ['Still on your list. Get it done today!', 'Today. No excuses!', 'This won’t do itself. Go!', 'You said you’d do this. Keep your word to yourself.', 'Putting it off is how it gets forgotten. Do it now.', '5 minutes on this beats an hour of worrying about it.'],
  },
  /** An early heads-up before a timed plan. */
  remindSoon: {
    gentle: ['Coming up soon.'],
    balanced: ['Coming up soon.'],
    savage: ['Get ready. No excuses!', 'Be ready to start!'],
  },
  /** Something you asked to remember (Reminders tab). */
  remindAsked: {
    gentle: ['You asked to be reminded.'],
    balanced: ['You asked to be reminded.'],
    savage: [
      'You said you’d do this. Do it now!',
      'Reminder! Get it done now!',
      'Don’t ignore this one. Do it!',
      'Past you asked for this. Don’t let them down.',
      'Two minutes. Just do it and be free of it.',
    ],
  },
  /** A snoozed plan coming back. */
  remindAgain: {
    gentle: ['Here it is again, as you asked.'],
    balanced: ['Reminding you again, as you asked.'],
    savage: ['You snoozed this. Not again. Do it now!', 'Back again! Stop putting it off!'],
  },
  /** The reminder card on Today. */
  remindCard: {
    gentle: ['A reminder:'],
    balanced: ['A reminder:'],
    savage: ['Do it now!'],
  },
  /**
   * Relentless follow-ups when a reminder is ignored. Ordered by how hard they
   * push: three lines per level, four levels (see `chaseLine`).
   */
  chase: {
    gentle: [],
    balanced: [],
    savage: [
      'Still not done. Get up and do it.',
      'You said you would. Prove it. Now!',
      'Every minute you wait makes it harder. Go!',
      'Still nothing? Stop scrolling. Start now!',
      'Excuses don’t tick boxes. Move!',
      'Another few minutes gone. Don’t lose more.',
      'This is getting embarrassing. Do it now!',
      'Future you is watching. Don’t let them down.',
      'No more delays. Two minutes. Start!',
      'Last warning. Do it or admit you skipped it.',
      'I won’t stop until you tick this. Go!',
      'Still here. Still waiting. Do it now!',
    ],
  },
  /** Wake-up mode: the follow-ups for early-morning reminders. Same layout as `chase`. */
  wake: {
    gentle: [],
    balanced: [],
    savage: [
      'Wake up! Feet on the floor. Now!',
      'Eyes open. Sit up. Go!',
      'Rise. The day starts now.',
      'Still in bed? Get up!',
      'Snooze is not a plan. Up!',
      'Blanket off. Get up now!',
      'Stand up. Splash some water. Start!',
      'The day is starting without you. Up!',
      'Lights on. Out of bed. Move!',
      'I’ll keep going until you’re up. Get up!',
      'Last call. Out of bed. Now!',
      'You set this for a reason. Get up!',
    ],
  },
  // ---- Focus timer ----
  focusDone: {
    gentle: ['Nicely done. Take a short break, or keep going.', 'Well focused. Rest your eyes for a minute.'],
    balanced: ['Session done. Take a break, or start another.', 'Good session. Break, or keep the streak going.'],
    savage: ['Session done! Quick break, then go again!', 'That’s one! Don’t stop now!'],
  },
  breakDone: {
    gentle: ['Ready for another round?', 'Whenever you’re ready, the next round is waiting.'],
    balanced: ['Break’s over. Back to it.', 'Time for the next round.'],
    savage: ['Break’s over! Back to work!', 'Enough rest. Go!'],
  },
  // ---- Goals ----
  goalWeek: {
    gentle: ['A little progress this week is enough.', 'One small step this week keeps it moving.'],
    balanced: ['Pick one step for this week and do it.', 'Keep it moving: one step this week.'],
    savage: ['This week, move it forward. No skipping!', 'Goals don’t wait. One step this week, minimum!'],
  },
  goalDue: {
    gentle: ['Your target date is tomorrow. One more step today?'],
    balanced: ['Target date is tomorrow. Make today count.'],
    savage: ['Tomorrow’s the deadline! Push today!'],
  },
} satisfies Record<string, Bank>;

export type Situation = keyof typeof MESSAGES;

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function pick(situation: Situation, tone: Tone, seed: string | number = new Date().toDateString()) {
  const list = MESSAGES[situation][tone];
  return t(list[hash(`${situation}:${seed}`) % list.length]);
}

/** A follow-up line for the `level`th ignored ping (0 = first, pushes harder each level). */
export function chaseLine(kind: 'chase' | 'wake', level: number, seed: string) {
  const list = MESSAGES[kind].savage;
  const per = 3;
  const start = Math.min(level, list.length / per - 1) * per;
  return t(list[start + (hash(`${kind}:${seed}:${level}`) % per)]);
}

export function randomLine(situation: Situation, tone: Tone) {
  const list = MESSAGES[situation][tone];
  return t(list[Math.floor(Math.random() * list.length)]);
}

/**
 * Notification titles per tone. `n` is a count; `name` is optional.
 */
export function titleFor(kind: 'plan' | 'evening' | 'review' | 'streak', tone: Tone, o: { n?: number; name?: string; streak?: number } = {}) {
  const name = o.name?.trim();
  switch (kind) {
    case 'plan':
      return tone === 'savage' ? (name ? t('{name}, plan your day!', { name }) : t('Plan your day!')) : name ? t('Good morning, {name}', { name }) : t('Good morning');
    case 'evening':
      return tone === 'savage' ? tn(o.n ?? 0, '{n} thing still not done!', '{n} things still not done!') : tn(o.n ?? 0, '{n} thing left today', '{n} things left today');
    case 'review':
      return tone === 'savage' ? t('Plan tomorrow now!') : name ? t('How did today go, {name}?', { name }) : t('How did today go?');
    case 'streak':
      return tone === 'savage' ? t('🔥 {n}-day streak at risk!', { n: o.streak }) : t('🔥 Keep your {n}-day streak', { n: o.streak });
  }
}

export function greeting(hour = new Date().getHours()) {
  if (hour < 5) return t('Up late');
  if (hour < 12) return t('Good morning');
  if (hour < 18) return t('Good afternoon');
  return t('Good evening');
}
