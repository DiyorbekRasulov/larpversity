import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ConceptCard } from '@/components/concept-card';
import { Text } from '@/components/text';
import { colors, fonts } from '@/constants/theme';
import { conceptById } from '@/lib/concepts';
import { worked, type Beat, type Grade, type Meeting, type Reply } from '@/lib/meetings';

const GRADE_LABELS: Record<Grade, string> = {
  solid: 'That worked.',
  honest: 'Honest, and it worked.',
  vague: 'Not quite. Your cover slips.',
  blown: 'Oh no.',
};

// One moment in a meeting: someone says something, you pick what to say back,
// and the room reacts.
export function BeatView({
  meeting,
  beat,
  picked,
  onPick,
}: {
  meeting: Meeting;
  beat: Beat;
  picked: Reply | null;
  onPick: (reply: Reply) => void;
}) {
  const [cardOpen, setCardOpen] = useState(false);
  const speaker = meeting.people.find((p) => p.id === beat.speaker);
  const concept = beat.concept ? conceptById(beat.concept) : null;

  return (
    <View>
      <Text style={styles.speaker}>
        {speaker?.name}
        <Text style={styles.role}>, {speaker?.role.toLowerCase()}</Text>
      </Text>
      <Text style={styles.line}>“{beat.line}”</Text>

      {!picked ? (
        <View style={styles.replies}>
          <Text style={styles.prompt}>You say:</Text>
          {beat.replies.map((reply) => (
            <Pressable
              key={reply.text}
              accessibilityRole="button"
              onPress={() => onPick(reply)}
              style={({ pressed }) => [styles.reply, pressed && styles.replyPressed]}
            >
              <Text style={styles.replyText}>{reply.text}</Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <View style={styles.said}>
          <Text style={styles.saidLabel}>You</Text>
          <Text style={styles.saidText}>“{picked.text}”</Text>
        </View>
      )}

      {/* Always mounted, so screen readers notice when the reaction appears. */}
      <View accessibilityLiveRegion="polite">
        {picked && (
          <>
            <Text style={styles.reaction}>{picked.reaction}</Text>
            <Text style={[styles.grade, worked(picked.grade) ? styles.gradeGood : styles.gradeBad]}>
              {GRADE_LABELS[picked.grade]}
            </Text>
            <Text style={styles.note}>{beat.note}</Text>
          </>
        )}
      </View>

      {picked && concept && !cardOpen && (
        <Pressable accessibilityRole="button" onPress={() => setCardOpen(true)} style={styles.cardToggle}>
          <Text style={styles.cardToggleText}>Read the card: {concept.term}</Text>
        </Pressable>
      )}
      {picked && concept && cardOpen && <ConceptCard concept={concept} compact />}
    </View>
  );
}

const styles = StyleSheet.create({
  speaker: {
    fontFamily: fonts.bold,
    fontSize: 16,
    color: colors.text,
  },
  role: {
    fontFamily: fonts.body,
    color: colors.muted,
  },
  line: {
    marginTop: 6,
    fontFamily: fonts.hand,
    fontSize: 25,
    lineHeight: 34,
    color: colors.text,
  },
  replies: {
    marginTop: 24,
    gap: 10,
  },
  prompt: {
    fontSize: 15,
    color: colors.muted,
  },
  reply: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.text,
    backgroundColor: colors.surface,
  },
  replyPressed: {
    backgroundColor: colors.sticky,
  },
  replyText: {
    fontSize: 16,
    lineHeight: 23,
    color: colors.text,
  },
  said: {
    marginTop: 24,
    marginLeft: 32,
    padding: 16,
    backgroundColor: colors.sticky,
  },
  saidLabel: {
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.stickyMuted,
  },
  saidText: {
    marginTop: 2,
    fontFamily: fonts.hand,
    fontSize: 18,
    lineHeight: 26,
    color: colors.text,
  },
  reaction: {
    marginTop: 18,
    fontSize: 18,
    lineHeight: 26,
    color: colors.text,
  },
  grade: {
    marginTop: 20,
    fontFamily: fonts.bold,
    fontSize: 16,
  },
  gradeGood: {
    color: colors.success,
  },
  gradeBad: {
    color: colors.danger,
  },
  note: {
    marginTop: 4,
    marginBottom: 6,
    fontSize: 16,
    lineHeight: 24,
    color: colors.muted,
  },
  cardToggle: {
    paddingVertical: 8,
  },
  cardToggleText: {
    fontFamily: fonts.bold,
    color: colors.primary,
    textDecorationLine: 'underline',
  },
});
