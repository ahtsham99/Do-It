import type { IconKind } from './iconCatalog';

/**
 * The icons that suit each kind of thing best: the quick picks on the habit
 * and goal pages, and "Suggested" on the icon page. All free; with Premium
 * they show as their glossy version. Countdowns have none: the first group is
 * already about them.
 */
export const FAVOURITES: Record<IconKind, string[]> = {
  plan: [
    '🏋️', '📞', '🛒', '💼', '🧹', '🍽️', '🏃', '📚',
    '💊', '☕', '🧺', '📧', '🩺', '🎂', '🪴',
  ],
  habit: [
    '💧', '📖', '📚', '🏃', '🏋️', '🚴', '🧘', '😴',
    '🥗', '🍎', '☕', '💊', '❤️', '🙂', '🎵', '✍️',
    '💻', '🗣️', '🌅', '🌙', '📵', '💰', '🎨', '✅',
  ],
  goal: [
    '🎯', '🏃', '📚', '💰', '🧠', '💪', '🥗', '✈️',
    '🎓', '💼', '🎨', '🎸', '🧘', '🏠', '❤️', '🌱',
    '✍️', '💻', '🗣️', '🚭', '😴', '🧹', '📸', '🏆',
  ],
  list: [
    '📝', '🛒', '🔔', '✅', '🏠', '💼', '✈️', '🎁',
    '📚', '💊', '🎬', '🍽️', '🎯', '💰', '❤️',
  ],
  countdown: [],
};
