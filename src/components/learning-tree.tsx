import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/constants/theme';
import type { NodeProgress } from '@/lib/path';

export const ROW_HEIGHT = 184;
const CIRCLE = 76;
const LINE = 4;
const TOP_PADDING = 32;
// Lines start under a node's title and end just above the next circle.
const LABEL_HEIGHT = 62;

// Horizontal position of a column, as a percentage of the tree's width.
// Wide enough that two-line labels in side-by-side columns never touch.
const colX = (col: number) => 50 + col * 32;

type Props = {
  progress: NodeProgress[];
  currentId: string | null;
  selectedId: string | null;
  onPressNode: (p: NodeProgress) => void;
};

// The learning path drawn top to bottom. Nodes sit on a 3-column grid and
// branches are drawn as down-across-down lines between adjacent rows.
export function LearningTree({ progress, currentId, selectedId, onPressNode }: Props) {
  const rows = Math.max(...progress.map((p) => p.node.row)) + 1;
  const byId = new Map(progress.map((p) => [p.node.id, p]));

  return (
    <View style={[styles.tree, { height: TOP_PADDING + rows * ROW_HEIGHT }]}>
      {/* Branch lines, hidden from screen readers. */}
      <View
        style={StyleSheet.absoluteFill}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        aria-hidden
      >
        {progress.flatMap((child) =>
          child.node.requires.map((parentId) => {
            const parent = byId.get(parentId);
            if (!parent) return null;
            const lit = parent.state === 'completed';
            return (
              <Edge
                key={`${parentId}-${child.node.id}`}
                fromCol={parent.node.col}
                toCol={child.node.col}
                fromRow={parent.node.row}
                lit={lit}
              />
            );
          }),
        )}
      </View>

      {progress.map((p) => (
        <TreeNode
          key={p.node.id}
          progress={p}
          current={p.node.id === currentId}
          selected={p.node.id === selectedId}
          onPress={() => onPressNode(p)}
        />
      ))}
    </View>
  );
}

function Edge({ fromCol, toCol, fromRow, lit }: { fromCol: number; toCol: number; fromRow: number; lit: boolean }) {
  const color = lit ? colors.primary : colors.border;
  const top = TOP_PADDING + fromRow * ROW_HEIGHT;
  const startY = top + CIRCLE + LABEL_HEIGHT;
  const endY = top + ROW_HEIGHT - 2;
  // Branches turn just above the child, not halfway, so a line passing a
  // side node's label doesn't look like it comes from that node.
  const midY = endY - 12;
  const left = Math.min(colX(fromCol), colX(toCol));
  const width = Math.abs(colX(fromCol) - colX(toCol));
  if (width === 0) {
    return <View style={[styles.vLine, { backgroundColor: color, left: `${colX(fromCol)}%`, top: startY, height: endY - startY }]} />;
  }
  // Segments overlap by half a line so the rounded ends join without a notch.
  const half = LINE / 2;
  return (
    <>
      <View style={[styles.vLine, { backgroundColor: color, left: `${colX(fromCol)}%`, top: startY, height: midY - startY + half }]} />
      <View style={[styles.hLine, { backgroundColor: color, left: `${left}%`, width: `${width}%`, top: midY - half }]} />
      <View style={[styles.vLine, { backgroundColor: color, left: `${colX(toCol)}%`, top: midY - half, height: endY - midY + half }]} />
    </>
  );
}

function TreeNode({
  progress,
  current,
  selected,
  onPress,
}: {
  progress: NodeProgress;
  current: boolean;
  selected: boolean;
  onPress: () => void;
}) {
  const { node, state, lessonsDone } = progress;
  const locked = state === 'locked';
  const done = state === 'completed';
  const stateLabel = done ? 'completed' : locked ? 'locked' : 'available';

  return (
    <View
      style={[
        styles.nodeWrap,
        { top: TOP_PADDING + node.row * ROW_HEIGHT, left: `${colX(node.col)}%` },
      ]}
    >
      {current && (
        <View style={styles.startBubble}>
          <Text style={styles.startText}>START</Text>
        </View>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${node.title}, ${lessonsDone.length} of ${node.lessons.length} lessons done, ${stateLabel}${current ? ', up next' : ''}`}
        accessibilityState={{ selected, expanded: selected }}
        onPress={onPress}
        style={StyleSheet.flatten([
          styles.circle,
          done && styles.circleDone,
          !done && !locked && styles.circleOpen,
          locked && styles.circleLocked,
          current && styles.circleCurrent,
          selected && styles.circleSelected,
        ])}
      >
        <Text style={StyleSheet.flatten([styles.icon, locked && styles.iconLocked])}>
          {locked ? '🔒' : node.icon}
        </Text>
      </Pressable>
      <Text style={StyleSheet.flatten([styles.title, locked && styles.titleLocked])} numberOfLines={2}>
        {node.title}
      </Text>
      <Text style={styles.count}>
        {done ? '✓ done' : `${lessonsDone.length}/${node.lessons.length}`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tree: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  vLine: {
    position: 'absolute',
    width: LINE,
    marginLeft: -LINE / 2,
    borderRadius: LINE / 2,
  },
  hLine: {
    position: 'absolute',
    height: LINE,
    borderRadius: LINE / 2,
  },
  nodeWrap: {
    position: 'absolute',
    width: 110,
    marginLeft: -55,
    alignItems: 'center',
  },
  startBubble: {
    position: 'absolute',
    top: -22,
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: colors.primary,
    zIndex: 1,
  },
  startText: {
    color: colors.background,
    fontWeight: '800',
    fontSize: 12,
    letterSpacing: 1,
  },
  circle: {
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: CIRCLE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    backgroundColor: colors.surface,
  },
  circleOpen: {
    borderColor: colors.primary,
  },
  circleDone: {
    borderColor: colors.primary,
    backgroundColor: '#14532D',
  },
  circleLocked: {
    borderColor: colors.border,
    opacity: 0.7,
  },
  circleCurrent: {
    borderWidth: 6,
  },
  circleSelected: {
    borderColor: colors.text,
  },
  icon: {
    fontSize: 32,
  },
  iconLocked: {
    fontSize: 24,
  },
  title: {
    marginTop: 6,
    color: colors.text,
    fontWeight: '700',
    fontSize: 13,
    textAlign: 'center',
  },
  titleLocked: {
    color: colors.muted,
  },
  count: {
    color: colors.muted,
    fontSize: 12,
  },
});
