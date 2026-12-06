import { showToast } from '@/components/ui';
import { t, tn } from '@/lib/i18n';

/** After a stopwatch is finished: say what was saved (or that it was too short to keep). */
export function savedToast(minutes: number) {
  showToast(minutes ? tn(minutes, 'Saved {n} focused minute', 'Saved {n} focused minutes') : t('Under a minute, not saved'), minutes ? 'checkmark-circle-outline' : 'information-circle-outline');
}
