import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Chip, Empty, Fab, IconButton, Press, ReorderList, Screen, Section, Text, showDialog, showToast } from '@/components/ui';
import { CountdownCard } from '@/features/countdowns/CountdownCard';
import { isUpcoming, sortCountdowns } from '@/features/countdowns/logic';
import { ALL_FOLDERS, FolderMenu, FolderNamePrompt, folderName } from '@/features/goals/FolderMenu';
import { GoalCard } from '@/features/goals/GoalCard';
import { useQuick } from '@/features/tabbar/quick';
import { addItem } from '@/features/tabbar/tabMenus';
import { useTabBarBottom } from '@/hooks/useTopInset';
import { GOAL_TEMPLATES } from '@/features/goals/logic';
import { recall, remember } from '@/lib/uiMemory';
import { addGoalFolder, deleteGoalFolder, folderIdOf, renameGoalFolder, restoreGoalFolder } from '@/store/actions/goalFolders';
import { reorderGoals } from '@/store/actions/goals';
import { useCountdowns, useGoalFolders, useGoals } from '@/store/hooks';
import { MAIN_GOAL_FOLDER, type Goal } from '@/store/types';
import { FAB_CLEARANCE, TAB_BAR_SPACE, space, useTheme } from '@/theme';
import { t } from '@/lib/i18n';

/** Goals, kept in folders (e.g. "2027", "Gym"), and the days you're counting down to. */
export default function GoalsScreen() {
  const { c } = useTheme();
  const tabBottom = useTabBarBottom();
  const goals = useGoals();
  const folders = useGoalFolders();
  const countdowns = useCountdowns();
  const upcoming = sortCountdowns(countdowns.filter((x) => isUpcoming(x)));
  const [dragging, setDragging] = useState(false);
  const [menu, setMenu] = useState(false);
  const [prompt, setPrompt] = useState<null | { mode: 'new' } | { mode: 'rename'; id: string; name: string }>(null);

  const [picked, setPickedState] = useState(() => recall('goals.folder', ALL_FOLDERS));
  const setPicked = (id: string) => (remember('goals.folder', id), setPickedState(id));
  // Hold the Goals tab → pick a folder.
  useQuick('goals', (id) => setPicked(id));
  // A folder that was deleted (here or on another device) falls back to All.
  const current = picked === ALL_FOLDERS || folders.some((f) => f.id === picked) ? picked : ALL_FOLDERS;
  const folder = folders.find((f) => f.id === current);

  const byFolder = useMemo(() => {
    const m: Record<string, Goal[]> = {};
    for (const g of goals) (m[folderIdOf(g, folders)] ??= []).push(g);
    return m;
  }, [goals, folders]);
  const counts = useMemo(() => Object.fromEntries(folders.map((f) => [f.id, (byFolder[f.id] ?? []).filter((g) => !g.completedAt).length])), [folders, byFolder]);

  const shown = current === ALL_FOLDERS ? goals : (byFolder[current] ?? []);
  const active = shown.filter((g) => !g.completedAt);
  const achieved = shown.filter((g) => g.completedAt);
  const addHere = () => router.push({ pathname: '/goal', params: { folder: current === ALL_FOLDERS ? MAIN_GOAL_FOLDER : current } });

  const subtitle = shown.length
    ? `${t('{n} in progress', { n: active.length })}${achieved.length ? ` · ${t('{n} achieved', { n: achieved.length })}` : ''}`
    : current === ALL_FOLDERS
      ? t('Goals and the days you’re counting down to')
      : t('Nothing in this folder yet');

  const folderOptions = () => {
    if (!folder) return;
    const name = folderName(folder);
    showDialog({
      title: name,
      actions: [
        { label: t('Add a goal here'), onPress: addHere },
        { label: t('Rename folder'), onPress: () => setPrompt({ mode: 'rename', id: folder.id, name }) },
        ...(folder.id === MAIN_GOAL_FOLDER
          ? []
          : [
              {
                label: t('Delete folder'),
                destructive: true,
                onPress: () =>
                  showDialog({
                    title: t('Delete “{name}”?', { name }),
                    message: (byFolder[folder.id] ?? []).length ? t('Your goals in it aren’t deleted. They move to {main}.', { main: folderName(folders.find((f) => f.id === MAIN_GOAL_FOLDER)) }) : undefined,
                    actions: [
                      {
                        label: t('Delete folder'),
                        destructive: true,
                        onPress: () => {
                          const moved = deleteGoalFolder(folder.id);
                          setPicked(ALL_FOLDERS);
                          showToast(t('Folder deleted'), 'folder-outline', { label: t('Undo'), onPress: () => (restoreGoalFolder(folder.id, moved), setPicked(folder.id)) });
                        },
                      },
                    ],
                  }),
              },
            ]),
      ],
    });
  };

  const list = (items: Goal[]) => <ReorderList items={items} gap={space.sm} onReorder={reorderGoals} onDragging={setDragging} renderItem={(g) => <GoalCard goal={g} />} />;
  const achievedList = (items: Goal[]) =>
    items.length > 0 && (
      <Section title={t('Achieved')}>
        <View style={{ gap: space.sm }}>
          {items.map((g) => (
            <GoalCard key={g.id} goal={g} compact />
          ))}
        </View>
      </Section>
    );

  let body;
  if (goals.length === 0) {
    body = (
      <>
        <Empty icon="flag-outline" title={t('Set your first goal')} body={t('Pick something you’d be proud of, then break it into steps small enough to start today.')} action={t('Set a goal')} onAction={addHere} />
        <Section title={t('Ideas to start from')}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {GOAL_TEMPLATES.map((tpl, i) => (
              <Chip key={tpl.title} label={`${tpl.icon}  ${t(tpl.title)}`} onPress={() => router.push({ pathname: '/goal', params: { template: String(i), folder: current === ALL_FOLDERS ? MAIN_GOAL_FOLDER : current } })} />
            ))}
          </View>
        </Section>
      </>
    );
  } else if (current === ALL_FOLDERS) {
    // Every folder that has goals, as its own section.
    const withGoals = folders.filter((f) => (byFolder[f.id] ?? []).some((g) => !g.completedAt));
    body = (
      <>
        {withGoals.map((f) => (
          <Section
            key={f.id}
            title={folders.length > 1 ? folderName(f) : undefined}
            right={
              folders.length > 1 && (
              <Press onPress={() => setPicked(f.id)} hitSlop={8}>
                <Text variant="small" tone="muted">
                  {t('Open ›')}
                </Text>
              </Press>
              )
            }>
            {list((byFolder[f.id] ?? []).filter((g) => !g.completedAt))}
          </Section>
        ))}
        {active.length === 0 && (
          <Text tone="muted" style={{ textAlign: 'center', paddingVertical: space.md }}>
            {t('Every goal achieved. Time for a new one?')}
          </Text>
        )}
        {achievedList(achieved)}
      </>
    );
  } else if (shown.length === 0) {
    body = <Empty icon="folder-open-outline" title={t('Nothing in this folder yet')} body={t('Add the goals that belong here.')} action={t('Add a goal')} onAction={addHere} />;
  } else {
    body = (
      <>
        <View style={{ gap: space.sm }}>
          {list(active)}
          {active.length === 0 && (
            <Text tone="muted" style={{ textAlign: 'center', paddingVertical: space.md }}>
              {t('Every goal achieved. Time for a new one?')}
            </Text>
          )}
        </View>
        {achievedList(achieved)}
      </>
    );
  }

  return (
    <>
      <FolderMenu visible={menu} folders={folders} current={current} counts={counts} onPick={setPicked} onNew={() => setPrompt({ mode: 'new' })} onClose={() => setMenu(false)} />
      {prompt && (
      <FolderNamePrompt
        visible
        title={prompt?.mode === 'rename' ? t('Rename folder') : t('New folder')}
        initial={prompt?.mode === 'rename' ? prompt.name : ''}
        onClose={() => setPrompt(null)}
        onSave={(name) => {
          if (prompt?.mode === 'rename') renameGoalFolder(prompt.id, name);
          else setPicked(addGoalFolder(name).id);
        }}
      />
      )}
      <Screen
        scrollEnabled={!dragging}
        title={current === ALL_FOLDERS ? t('Goals') : folderName(folder)}
        onTitlePress={() => setMenu(true)}
        titleTour="goals.folders"
        subtitle={subtitle}
        contentStyle={{ paddingBottom: TAB_BAR_SPACE + tabBottom + FAB_CLEARANCE }}
        right={folder ? <IconButton icon="ellipsis-horizontal" label={t('Folder options')} size={20} onPress={folderOptions} glass /> : undefined}>
        {body}
        {active.length > 1 && (
          <Text variant="small" tone="faint" style={{ textAlign: 'center' }}>
            {t('Press and hold to move')}
          </Text>
        )}

        <Section
          title={t('Countdowns')}
          right={
            <View style={{ flexDirection: 'row', gap: space.lg }}>
              <Press onPress={() => router.push('/countdown')} hitSlop={8}>
                <Text variant="small" color={c.accent} style={{ fontWeight: '600' }}>
                  {t('+ Add')}
                </Text>
              </Press>
              {countdowns.length > 0 && (
                <Press onPress={() => router.push('/countdowns')} hitSlop={8}>
                  <Text variant="small" tone="muted">
                    {t('All ›')}
                  </Text>
                </Press>
              )}
            </View>
          }>
          {upcoming.length ? (
            <View style={{ gap: space.sm }}>
              {upcoming.slice(0, 4).map((x) => (
                <CountdownCard key={x.id} item={x} />
              ))}
            </View>
          ) : (
            <Text variant="small" tone="muted">
              {t('Exams, trips, birthdays — add the days you’re counting down to.')}
            </Text>
          )}
        </Section>
      </Screen>
      <Fab tour="goals.add" label={t('Add goal')} onPress={addHere} menu={() => [
          addItem('goal', t('New goal'), 'flag-outline', addHere, folderName(folder ?? folders.find((f) => f.id === MAIN_GOAL_FOLDER))),
          // Straight into another folder.
          ...folders
            .filter((f) => f.id !== (current === ALL_FOLDERS ? MAIN_GOAL_FOLDER : current))
            .slice(0, 4)
            .map((f) => addItem(`goal-${f.id}`, t('New goal'), 'folder-outline', () => router.push({ pathname: '/goal', params: { folder: f.id } }), folderName(f))),
          addItem('folder', t('New folder'), 'folder-open-outline', () => setPrompt({ mode: 'new' })),
          addItem('countdown', t('New countdown'), 'hourglass-outline', () => router.push('/countdown')),
        ]} />
    </>
  );
}
