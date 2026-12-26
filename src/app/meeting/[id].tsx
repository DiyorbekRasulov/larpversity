import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, ScrollView, Share, StyleSheet, View, type ScrollViewInstance } from 'react-native';

import { BeatView } from '@/components/beat-view';
import { Button } from '@/components/button';
import { Centered } from '@/components/centered';
import { ProgressBar } from '@/components/progress-bar';
import { Text } from '@/components/text';
import { colors, fonts } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import {
  coverAfter,
  meetingById,
  MEETINGS,
  meetingUrl,
  saveBest,
  verdict,
  worked,
  type Meeting,
  type Reply,
} from '@/lib/meetings';
import { goBackOr } from '@/lib/nav';
import { supabase } from '@/lib/supabase';

// Pre-render every meeting so a shared link opens straight into it.
export function generateStaticParams() {
  return MEETINGS.map((m) => ({ id: m.id }));
}

export default function MeetingScreen() {
  const { session } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [round, setRound] = useState(0);
  const meeting = meetingById(id);
  if (!meeting) {
    return (
      <Centered>
        <Text style={styles.title}>That meeting was cancelled</Text>
        <Button label="Back" onPress={() => router.replace(homeFor(!!session))} />
      </Centered>
    );
  }
  // Keyed by round, so going again starts clean.
  return <Room key={`${meeting.id}/${round}`} meeting={meeting} onAgain={() => setRound(round + 1)} />;
}

// "/" is behind sign-in, so visitors go back to the landing page instead.
const homeFor = (signedIn: boolean) => (signedIn ? '/meetings' : '/sign-in');

function Room({ meeting, onAgain }: { meeting: Meeting; onAgain: () => void }) {
  const { session } = useAuth();
  const [picks, setPicks] = useState<Reply[]>([]);
  // The beat on screen. It trails `picks` by one while you read the reaction.
  const [index, setIndex] = useState(0);
  const [over, setOver] = useState(false);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const topRef = useRef<ComponentRef<typeof View>>(null);

  const cover = coverAfter(picks.map((p) => p.grade));
  const beat = meeting.beats[index];
  const picked = picks[index] ?? null;
  const last = index === meeting.beats.length - 1 || cover === 0;

  // The button you just pressed is gone, so move keyboard and screen reader
  // focus to the top of the new content.
  useEffect(() => {
    if (Platform.OS === 'web' && (index > 0 || over)) topRef.current?.focus();
  }, [index, over]);

  function pick(reply: Reply) {
    if (!picked) setPicks([...picks, reply]);
  }

  function next() {
    if (last) {
      saveBest(meeting.id, cover);
      setOver(true);
    } else {
      setIndex(index + 1);
    }
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }

  return (
    <ScrollView ref={scrollRef} style={styles.screen} contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => goBackOr(homeFor(!!session))} hitSlop={8}>
          <Text style={styles.leave}>Leave meeting</Text>
        </Pressable>
        {!over && (
          <Text style={styles.muted}>
            {index + 1} of {meeting.beats.length}
          </Text>
        )}
      </View>

      <View ref={topRef} tabIndex={-1} />
      {over ? (
        <Debrief meeting={meeting} picks={picks} cover={cover} onAgain={onAgain} />
      ) : (
        <>
          <View style={styles.meter}>
            <Text style={styles.meterLabel}>Your cover: {cover}%</Text>
            <ProgressBar value={cover / 100} label="Your cover" tone={cover < 40 ? 'danger' : 'primary'} />
          </View>
          {index === 0 && !picked && (
            <View style={styles.setup}>
              <Text style={styles.title} accessibilityRole="header">
                {meeting.title}
              </Text>
              <Text style={styles.when}>{meeting.when}</Text>
              <Text style={styles.setupText}>{meeting.setup}</Text>
            </View>
          )}
          <BeatView key={index} meeting={meeting} beat={beat} picked={picked} onPick={pick} />
          {picked && <Button label={last ? 'See how it went' : 'Keep going'} onPress={next} />}
        </>
      )}
    </ScrollView>
  );
}

// What they made of you, and what would have worked where you slipped.
function Debrief({
  meeting,
  picks,
  cover,
  onAgain,
}: {
  meeting: Meeting;
  picks: Reply[];
  cover: number;
  onAgain: () => void;
}) {
  const { session } = useAuth();
  const [shared, setShared] = useState<string | null>(null);
  const { title, detail } = verdict(cover);
  const slips = picks.flatMap((pick, i) => (worked(pick.grade) ? [] : [{ pick, beat: meeting.beats[i] }]));

  // Straight into the app as a guest. The landing page sits underneath, so it
  // is what's left on screen (with its own button) if that doesn't work.
  async function startLearning() {
    goBackOr('/sign-in');
    await supabase.auth.signInAnonymously();
  }

  async function share() {
    const result = cover === 0 ? 'I got kicked out of' : `I kept ${cover}% of my cover in`;
    const text = `${result} “${meeting.title}” on Larpversity.`;
    const url = meetingUrl(meeting.id);
    try {
      if (Platform.OS !== 'web') {
        await Share.share({ message: `${text} ${url}` });
      } else if (navigator.share) {
        await navigator.share({ text, url });
      } else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        setShared('Copied. Paste it anywhere.');
      }
    } catch (e) {
      // Closing the share sheet also lands here, and that's not a problem.
      if ((e as Error).name !== 'AbortError') setShared("Couldn't share from this browser.");
    }
  }

  return (
    <View>
      <Text style={styles.verdict} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.setupText}>{detail}</Text>
      <View style={styles.meter}>
        <Text style={styles.meterLabel}>
          {meeting.title}: {cover}% cover left
        </Text>
        <ProgressBar value={cover / 100} label="Cover left" tone={cover < 40 ? 'danger' : 'primary'} />
      </View>

      {slips.length > 0 && <Text style={styles.slipsTitle}>Where you slipped</Text>}
      {slips.map(({ pick, beat }) => (
        <View key={beat.line} style={styles.slip}>
          <Text style={styles.slipLine}>“{beat.line}”</Text>
          <Text style={styles.muted}>You said: {pick.text}</Text>
          <Text style={styles.slipBetter}>Would have worked: {beat.replies.find((r) => worked(r.grade))?.text}</Text>
        </View>
      ))}

      <View style={styles.actions}>
        <Button
          label={session ? 'Back to meetings' : 'Learn this for real'}
          onPress={session ? () => goBackOr('/meetings') : startLearning}
        />
        <Button label="Go again" variant="secondary" onPress={onAgain} />
        <Button label="Share how it went" variant="secondary" onPress={share} />
        {shared && (
          <Text accessibilityLiveRegion="polite" style={styles.shared}>
            {shared}
          </Text>
        )}
      </View>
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
    paddingBottom: 64,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  leave: {
    color: colors.muted,
    textDecorationLine: 'underline',
  },
  muted: {
    lineHeight: 21,
    color: colors.muted,
  },
  meter: {
    marginTop: 20,
    marginBottom: 28,
    gap: 6,
  },
  meterLabel: {
    fontFamily: fonts.bold,
    color: colors.text,
  },
  setup: {
    marginBottom: 28,
    paddingBottom: 24,
    borderBottomWidth: 1.5,
    borderBottomColor: colors.text,
  },
  title: {
    fontFamily: fonts.hand,
    fontSize: 32,
    color: colors.text,
  },
  when: {
    marginTop: 4,
    color: colors.muted,
  },
  setupText: {
    marginTop: 10,
    fontSize: 17,
    lineHeight: 25,
    color: colors.text,
  },
  verdict: {
    marginTop: 28,
    fontFamily: fonts.hand,
    fontSize: 34,
    lineHeight: 42,
    color: colors.text,
  },
  slipsTitle: {
    marginBottom: 4,
    fontFamily: fonts.bold,
    fontSize: 18,
    color: colors.text,
  },
  slip: {
    paddingVertical: 14,
    gap: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  slipLine: {
    fontSize: 16,
    lineHeight: 23,
    color: colors.text,
  },
  slipBetter: {
    lineHeight: 21,
    color: colors.success,
  },
  actions: {
    marginTop: 20,
  },
  shared: {
    marginTop: 10,
    color: colors.muted,
    textAlign: 'center',
  },
});
