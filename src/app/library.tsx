import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ConceptCard } from '@/components/concept-card';
import { Text, TextInput } from '@/components/text';
import { colors, fonts } from '@/constants/theme';
import { CONCEPT_TRACKS, CONCEPTS, searchConcepts, type Concept } from '@/lib/concepts';
import { goBack } from '@/lib/nav';
import { loadCompletions, PATH_NODES } from '@/lib/path';

// Every concept card, searchable. Cards from lessons you've finished get a check.
export default function Library() {
  const [query, setQuery] = useState('');
  const [track, setTrack] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [learned, setLearned] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    loadCompletions()
      .then((done) => {
        if (cancelled) return;
        const ids = new Set<string>();
        for (const c of done) {
          const node = PATH_NODES.find((n) => n.id === c.node_id);
          for (const id of node?.lessonConcepts[c.lesson_index] ?? []) ids.add(id);
        }
        setLearned(ids);
      })
      // The library still works without progress; it just shows no checks.
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const results = useMemo(() => searchConcepts(query, track), [query, track]);

  function renderItem({ item }: { item: Concept }) {
    const open = item.id === openId;
    return (
      <View style={styles.item}>
        {open ? (
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: true }} onPress={() => setOpenId(null)}>
            <ConceptCard concept={item} />
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: false }}
            onPress={() => setOpenId(item.id)}
            style={styles.row}
          >
            <Text style={styles.rowTerm}>
              {learned.has(item.id) ? '✓ ' : ''}
              {item.term}
            </Text>
            <Text style={styles.rowDefinition} numberOfLines={2}>
              {item.definition}
            </Text>
          </Pressable>
        )}
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <FlatList
        data={results}
        keyExtractor={(c) => c.id}
        renderItem={renderItem}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View>
            <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={goBack} style={styles.back}>
              <Text style={styles.muted}>‹ Back</Text>
            </Pressable>
            <Text style={styles.title}>Library</Text>
            <Text style={styles.subtitle}>
              {CONCEPTS.length} cards · {learned.size} learned on the path. Tap a card for the example and the line to
              say.
            </Text>
            <TextInput
              style={styles.search}
              placeholder="Search terms, like idempotent or Sharpe"
              placeholderTextColor={colors.muted}
              value={query}
              onChangeText={setQuery}
              accessibilityLabel="Search the library"
              autoCorrect={false}
              autoCapitalize="none"
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {[{ id: null, name: 'All' }, ...CONCEPT_TRACKS].map(({ id, name }) => {
                const selected = id === track;
                return (
                  <Pressable
                    key={id ?? 'all'}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setTrack(id)}
                    style={StyleSheet.flatten([styles.chip, selected && styles.chipOn])}
                  >
                    <Text style={StyleSheet.flatten([styles.chipText, selected && styles.chipTextOn])}>{name}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        }
        ListEmptyComponent={<Text style={styles.muted}>No cards match “{query}”.</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    padding: 24,
    paddingTop: 48,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  back: {
    alignSelf: 'flex-start',
    paddingVertical: 6,
    marginBottom: 12,
  },
  muted: {
    color: colors.muted,
  },
  title: {
    fontSize: 32,
    fontFamily: fonts.hand,
    color: colors.text,
  },
  subtitle: {
    marginTop: 6,
    color: colors.muted,
    lineHeight: 20,
  },
  search: {
    marginTop: 16,
    padding: 14,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.muted,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 16,
  },
  chips: {
    gap: 8,
    paddingVertical: 12,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipOn: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    color: colors.muted,
    fontFamily: fonts.bold,
  },
  chipTextOn: {
    color: colors.onPrimary,
  },
  item: {
    marginBottom: 10,
  },
  row: {
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
    backgroundColor: colors.surface,
  },
  rowTerm: {
    color: colors.text,
    fontSize: 16,
    fontFamily: fonts.bold,
  },
  rowDefinition: {
    marginTop: 4,
    color: colors.muted,
    lineHeight: 20,
  },
});
