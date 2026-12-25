import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Fab, IconButton, Screen } from '@/components/ui';
import { useTabBarBottom } from '@/hooks/useTopInset';
import { NotesBody } from '@/features/notes/NotesBody';
import { addItem } from '@/features/tabbar/tabMenus';
import { t } from '@/lib/i18n';
import { useNotes } from '@/store/hooks';

/** Notes: a page over Reminders (tap Notes at the top of the Reminders tab). */
export default function NotesScreen() {
  const notes = useNotes();
  const tabBottom = useTabBarBottom();
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const add = () => router.push('/note');
  const close = () => (router.canGoBack() ? router.back() : router.replace('/reminders'));
  return (
    <View style={{ flex: 1 }}>
      <Screen
        onBack={close}
        backLabel={t('Reminders')}
        title={t('Notes')}
        subtitle={t('Lists, ideas and things to keep')}
        contentStyle={{ paddingBottom: tabBottom + 160 }}
        right={notes.length > 0 ? <IconButton icon={searching ? 'close' : 'search'} label={t('Search')} size={20} glass onPress={() => (setSearching(!searching), setQuery(''))} /> : undefined}>
        <NotesBody notes={notes} searching={searching} query={query} setQuery={setQuery} onAdd={add} />
      </Screen>
      <Fab page label={t('New note')} onPress={add} menu={() => [addItem('note', t('New note'), 'document-text-outline', add)]} />
    </View>
  );
}
