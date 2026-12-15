import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { useGoneItem } from '@/hooks/useGoneItem';
import { ColorPicker, DateTimeField, IconPicker } from '@/components/pickers';
import { Button, Card, Checkbox, Chip, Field, Glyph, Icon, IconButton, Label, Press, Segmented, SheetHeader, Text, Toggle, showDialog, showToast, SheetScreen } from '@/components/ui';
import { GOAL_ICONS, GOAL_TEMPLATES, daysLeftLabel, goalProgress, isSimple } from '@/features/goals/logic';
import { addDays, todayKey } from '@/lib/dates';
import { addGoal, deleteGoal, linkHabit, logProgress, newStep, setAchieved, toggleStep, updateGoal, type GoalInput } from '@/store/actions/goals';
import { addTask } from '@/store/actions/tasks';
import { folderName } from '@/features/goals/FolderMenu';
import { folderIdOf } from '@/store/actions/goalFolders';
import { useGoalFolders, useHabits } from '@/store/hooks';
import { useStore } from '@/store/store';
import { MAIN_GOAL_FOLDER, type Goal, type GoalKind, type GoalStep } from '@/store/types';
import { SERIF, SWATCHES, font, hexAlpha, radius, space, useTheme } from '@/theme';
import { t } from '@/lib/i18n';

function celebrate(title: string) {
  showDialog({
    title: t('Goal achieved 🎉'),
    message: t('“{title}” is done. You started, you kept going, and you finished.', { title }),
    actions: [{ label: t('Lovely'), onPress: () => {} }],
  });
}

/**
 * Create or work on a goal. For an existing goal every change saves straight
 * away, so ticking a step or logging progress feels instant.
 */
export default function GoalScreen() {
  const { c, fonts, paint } = useTheme();
  const params = useLocalSearchParams<{ id?: string; template?: string; folder?: string }>();
  const folders = useGoalFolders();
  const existing = useStore((s) => s.goals.find((g) => g.id === params.id && !g.deletedAt));
  useGoneItem(params.id, !!existing, '/goals');
  const habits = useHabits();
  const template = params.template != null ? GOAL_TEMPLATES[Number(params.template)] : undefined;

  const [draft, setDraft] = useState<GoalInput>(() =>
    existing
      ? { ...existing }
      : {
          title: template ? t(template.title) : '',
          why: template?.why ? t(template.why) : '',
          icon: template?.icon ?? '🎯',
          color: SWATCHES[0],
          kind: template?.kind ?? 'steps',
          targetDate: null,
          steps: (template?.steps ?? []).map((x) => newStep(t(x))),
          target: template?.target ?? 10,
          current: 0,
          unit: template?.unit ? t(template.unit) : '',
          folderId: params.folder || MAIN_GOAL_FOLDER,
        },
  );
  const [stepText, setStepText] = useState('');

  // The live goal (for an existing one) or the draft (for a new one).
  const g: GoalInput = existing ?? draft;
  const apply = (patch: Partial<Goal>) => {
    setDraft((d) => ({ ...d, ...patch }));
    if (existing && updateGoal(existing.id, patch)) celebrate(existing.title);
  };

  const canSave = g.title.trim().length > 0;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/goals'));
  const save = () => {
    if (!canSave) return;
    if (!existing) {
      const created = addGoal({ ...draft, title: draft.title.trim(), why: draft.why?.trim() || undefined });
      showToast(t('Goal set. Start with the first small step.'), 'flag-outline');
      router.replace({ pathname: '/goal', params: { id: created.id } });
      return;
    }
    close();
  };

  const tick = (step: GoalStep) => {
    if (existing) {
      if (toggleStep(existing.id, step.id)) celebrate(existing.title);
    } else {
      apply({ steps: g.steps.map((s) => (s.id === step.id ? { ...s, doneAt: s.doneAt ? null : Date.now() } : s)) });
    }
  };
  const addOne = () => {
    if (!stepText.trim()) return;
    apply({ steps: [...g.steps, newStep(stepText)] });
    setStepText('');
  };
  const log = (delta: number) => {
    if (existing) {
      if (logProgress(existing.id, delta)) celebrate(existing.title);
    } else apply({ current: Math.max(0, (g.current ?? 0) + delta) });
  };

  const col = paint(g.color);
  const p = goalProgress(g as Goal);
  const simple = isSimple(g);
  const left = daysLeftLabel(g as Goal);
  const linked = habits.filter((h) => existing && h.goalId === existing.id);
  const unlinked = habits.filter((h) => !h.goalId);

  return (
    <SheetScreen>
      <View>
        <SheetHeader title={existing ? t('Goal') : t('New goal')} onSave={save} saveLabel={existing ? t('Done') : t('Save')} canSave={canSave} cancelLabel={existing ? t('Close') : t('Cancel')} />
      </View>
      <ScrollView keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <View style={[styles.icon, { borderColor: col, backgroundColor: hexAlpha(col, 0.12) }]}>
            <Glyph value={g.icon} size={28} color={col} />
          </View>
          <View style={{ flex: 1 }}>
            <Field placeholder={t('What do you want to achieve?')} value={g.title} onChangeText={(title) => apply({ title })}  />
          </View>
        </View>

        {folders.length > 1 && (
          <View style={{ gap: space.sm }}>
            <Label>{t('Folder')}</Label>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: space.sm }}>
              {folders.map((f) => (
                <Chip key={f.id} label={folderName(f)} selected={folderIdOf(g, folders) === f.id} onPress={() => apply({ folderId: f.id })} />
              ))}
            </ScrollView>
          </View>
        )}

        {!existing && !template && !draft.title && (
          <View style={{ gap: space.sm }}>
            <Label>{t('Or start from an idea')}</Label>
            <View style={styles.wrap}>
              {GOAL_TEMPLATES.map((tpl) => (
                <Chip
                  key={tpl.title}
                  label={`${tpl.icon}  ${t(tpl.title)}`}
                  onPress={() => setDraft((d) => ({ ...d, title: t(tpl.title), icon: tpl.icon, kind: tpl.kind, steps: (tpl.steps ?? []).map((x) => newStep(t(x))), target: tpl.target ?? d.target, unit: tpl.unit ? t(tpl.unit) : '' }))}
                />
              ))}
            </View>
          </View>
        )}

        {/* Progress — only once there's something to measure */}
        <Card style={{ gap: simple ? space.sm : space.lg }}>
          {simple && (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Text variant="caption" tone="muted" style={{ textTransform: 'uppercase' }}>
                {t('Small steps · optional')}
              </Text>
              {left && (
                <Text variant="small" tone={left.includes('past') ? 'danger' : 'muted'} style={{ fontWeight: '500' }}>
                  {left}
                </Text>
              )}
            </View>
          )}
          {!simple && (
          <>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
            <View>
              <Text variant="caption" tone="muted" style={{ textTransform: 'uppercase' }}>
                {t('Progress')}
              </Text>
              <Text style={{ fontFamily: SERIF, fontSize: 56, lineHeight: 60 }}>
                {Math.round(p * 100)}
                <Text tone="muted"> %</Text>
              </Text>
            </View>
            {left && (
              <Text variant="small" tone={left.includes('past') ? 'danger' : 'muted'} style={{ fontWeight: '500', paddingBottom: 10 }}>
                {left}
              </Text>
            )}
          </View>
          <View style={[styles.track, { backgroundColor: c.surfaceAlt }]}>
            <View style={{ width: `${Math.max(p * 100, p > 0 ? 3 : 0)}%`, height: '100%', borderRadius: radius.pill, backgroundColor: col }} />
          </View>
          </>
          )}

          {g.kind === 'steps' ? (
            <View>
              {g.steps.length === 0 && (
                <Text variant="small" tone="muted" style={{ marginBottom: space.xs }}>
                  {t('If it helps, break it into steps you could start in 10 minutes. Progress shows once you add one.')}
                </Text>
              )}
              {g.steps.map((s, i) => (
                <View key={s.id} style={[styles.step, i < g.steps.length - 1 && { borderBottomWidth: 1, borderBottomColor: c.border }]}>
                  <Checkbox checked={!!s.doneAt} onToggle={() => tick(s)} color={col} label={t('Complete {title}', { title: s.title })} />
                  <Text style={[{ flex: 1 }, !!s.doneAt && { textDecorationLine: 'line-through' }]} tone={s.doneAt ? 'faint' : 'default'}>
                    {s.title}
                  </Text>
                  {existing && !s.doneAt && (
                    <Press
                      onPress={() => {
                        addTask({ title: s.title, date: todayKey(), repeat: 'none', reminder: null, time: null });
                        showToast(t('Added to today’s plan.'), 'calendar-outline');
                      }}
                      accessibilityLabel={t('Add {title} to today', { title: s.title })}
                      style={[styles.mini, { backgroundColor: c.surfaceAlt }]}>
                      <Text variant="small" style={{ fontWeight: '600' }}>
                        {t('Today')}
                      </Text>
                    </Press>
                  )}
                  <Press onPress={() => apply({ steps: g.steps.filter((x) => x.id !== s.id) })} hitSlop={10} accessibilityLabel={`Remove ${s.title}`}>
                    <Icon name="close" size={18} color={c.textFaint} />
                  </Press>
                </View>
              ))}
              <View style={[styles.addStep, { borderColor: c.border }]}>
                <Icon name="add" size={20} color={c.textFaint} />
                <TextInput
                  value={stepText}
                  onChangeText={setStepText}
                  onSubmitEditing={addOne}
                  submitBehavior="submit"
                  returnKeyType="done"
                  placeholder={t('Add a small step…')}
                  placeholderTextColor={c.textFaint}
                  style={[font.body, { flex: 1, height: 48, color: c.text, fontFamily: fonts.text(400), outlineStyle: 'none' } as object]}
                />
                {stepText.trim().length > 0 && <IconButton keepKeyboard icon="arrow-up" label={t('Add step')} size={16} diameter={34} bg={c.accent} color={c.accentText} onPress={addOne} />}
              </View>
            </View>
          ) : (
            <View style={{ gap: space.md }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.lg }}>
                <IconButton icon="remove" label={t('Less')} onPress={() => log(-1)} />
                <Text style={{ fontFamily: SERIF, fontSize: 40, lineHeight: 44, minWidth: 120, textAlign: 'center' }}>
                  {g.current ?? 0}
                  <Text tone="muted" style={{ fontSize: 20 }}>
                    {' '}
                    / {g.target ?? 0}
                  </Text>
                </Text>
                <IconButton icon="add" label={t('More')} onPress={() => log(1)} bg={c.accent} color={c.accentText} />
              </View>
              {g.unit ? (
                <Text variant="small" tone="muted" style={{ textAlign: 'center' }}>
                  {g.unit}
                </Text>
              ) : null}
            </View>
          )}
        </Card>

        <Field label={t('Why does this matter to you?')} placeholder={t('e.g. So I feel proud of myself')} value={g.why ?? ''} onChangeText={(why) => apply({ why })} multiline />

        <Card style={{ gap: space.md }}>
          <View style={styles.row}>
            <Text>{t('Target date')}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              {g.targetDate && <DateTimeField mode="date" value={g.targetDate} onChange={(targetDate) => apply({ targetDate })} />}
              <Toggle value={!!g.targetDate} onValueChange={(v) => apply({ targetDate: v ? addDays(todayKey(), 30) : null })} />
            </View>
          </View>
        </Card>

        <View style={{ gap: space.sm }}>
          <Label>{t('Track progress by')}</Label>
          <Segmented<GoalKind>
            options={[
              { value: 'steps', label: t('Small steps'), icon: 'list-outline' },
              { value: 'number', label: t('A number'), icon: 'stats-chart-outline' },
            ]}
            value={g.kind}
            onChange={(kind) => apply({ kind })}
          />
          {g.kind === 'number' && (
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <View style={{ flex: 1 }}>
                <Field
                  label={t('Target')}
                  keyboardType="numeric"
                  value={String(g.target ?? '')}
                  onChangeText={(v) => apply({ target: Math.max(0, Number(v.replace(/[^0-9.]/g, '')) || 0) })}
                />
              </View>
              <View style={{ flex: 1.4 }}>
                <Field label={t('Unit')} placeholder={t('books, km, £…')} value={g.unit ?? ''} onChangeText={(unit) => apply({ unit })} />
              </View>
            </View>
          )}
        </View>

        {existing && habits.length > 0 && (
          <View style={{ gap: space.sm }}>
            <Label>{t('Habits that help')}</Label>
            {linked.length > 0 && (
              <View style={styles.wrap}>
                {linked.map((h) => (
                  <Chip key={h.id} label={`${h.icon}  ${h.name}`} selected onPress={() => linkHabit(h.id, null)} />
                ))}
              </View>
            )}
            {unlinked.length > 0 && (
              <>
                <Text variant="small" tone="muted">
                  {t('Tap a habit to link it to this goal.')}
                </Text>
                <View style={styles.wrap}>
                  {unlinked.map((h) => (
                    <Chip key={h.id} label={`${h.icon}  ${h.name}`} onPress={() => linkHabit(h.id, existing.id)} />
                  ))}
                </View>
              </>
            )}
          </View>
        )}

        <View style={{ gap: space.sm }}>
          <Label>{t('Colour')}</Label>
          <ColorPicker colors={SWATCHES} value={g.color} onChange={(color) => apply({ color })} />
        </View>
        <View style={{ gap: space.sm }}>
          <Label>{t('Icon')}</Label>
          <IconPicker icons={GOAL_ICONS} value={g.icon} color={col} onChange={(icon) => apply({ icon })} />
        </View>

        {!existing && <Button label={t('Set this goal')} icon="flag-outline" onPress={save} disabled={!canSave} />}
        {existing && simple && (
          existing.completedAt ? (
            <Button kind="secondary" icon="refresh" label={t('Reopen this goal')} onPress={() => setAchieved(existing.id, false)} />
          ) : (
            <Button
              icon="trophy-outline"
              label={t('Mark as achieved')}
              onPress={() => {
                setAchieved(existing.id, true);
                celebrate(existing.title);
              }}
            />
          )
        )}
        {existing && (
          <Button
            kind="secondary"
            icon="timer-outline"
            label={t('Focus on this goal for 5 minutes')}
            onPress={() => {
              close();
              router.push('/focus');
            }}
          />
        )}
        {existing && (
          <Button
            kind="danger"
            icon="trash-outline"
            label={t('Delete goal')}
            onPress={() =>
              showDialog({
                title: t('Delete goal?'),
                message: t('“{title}” and its steps will be removed. Linked habits stay.', { title: existing.title }),
                actions: [{ label: t('Delete'), destructive: true, onPress: () => (deleteGoal(existing.id), close()) }],
              })
            }
          />
        )}
      </ScrollView>
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.xl, paddingBottom: space.xxl * 2, maxWidth: 640, width: '100%', alignSelf: 'center' },
  icon: { width: 58, height: 58, borderRadius: 29, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  track: { height: 10, borderRadius: radius.pill, overflow: 'hidden' },
  step: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56 },
  mini: { height: 32, paddingHorizontal: 12, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  addStep: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderTopWidth: 1, marginTop: 2, paddingTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40 },
});
