import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { colors, fonts } from '@/constants/theme';
import type { NodeProgress } from '@/lib/path';

export const ROW_HEIGHT = 168;
const BOX = 60;
const LINE = 3;
const TOP_PADDING = 32;
// Lines start under a node's title and end just above the next box.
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

// The learning path, drawn like the diagram you'd put on an interview whiteboard. Nodes sit on a 3-column grid and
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
  const startY = top + BOX + LABEL_HEIGHT;
  const endY = top + ROW_HEIGHT - 2;
  // Branches turn just above the child, not halfway, so a line passing a
  // side node's label doesn't look like it comes from that node.
  const midY = endY - 12;
  const left = Math.min(colX(fromCol), colX(toCol));
  const width = Math.abs(colX(fromCol) - colX(toCol));
  if (width === 0) {
    return (
      <View
        style={[
          styles.vLine,
          { backgroundColor: color, left: `${colX(fromCol)}%`, top: startY, height: endY - startY },
        ]}
      />
    );
  }
  // Segments overlap by half a line so the rounded ends join without a notch.
  const half = LINE / 2;
  return (
    <>
      <View
        style={[
          styles.vLine,
          { backgroundColor: color, left: `${colX(fromCol)}%`, top: startY, height: midY - startY + half },
        ]}
      />
      <View
        style={[styles.hLine, { backgroundColor: color, left: `${left}%`, width: `${width}%`, top: midY - half }]}
      />
      <View
        style={[
          styles.vLine,
          { backgroundColor: color, left: `${colX(toCol)}%`, top: midY - half, height: endY - midY + half },
        ]}
      />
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
    <View style={[styles.nodeWrap, { top: TOP_PADDING + node.row * ROW_HEIGHT, left: `${colX(node.col)}%` }]}>
      {current && (
        <View style={styles.here}>
          <Text style={styles.hereText}>you are here</Text>
        </View>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${node.title}, ${lessonsDone.length} of ${node.lessons.length} lessons done, ${stateLabel}${current ? ', up next' : ''}`}
        accessibilityState={{ selected, expanded: selected }}
        onPress={onPress}
        style={StyleSheet.flatten([
          styles.box,
          done && styles.boxDone,
          !done && !locked && styles.boxOpen,
          locked && styles.boxLocked,
          current && styles.boxCurrent,
          selected && styles.boxSelected,
        ])}
      >
        <Text style={[styles.mark, done && styles.markDone, locked && styles.markLocked]}>{node.mark}</Text>
      </Pressable>
      <Text style={StyleSheet.flatten([styles.title, locked && styles.titleLocked])} numberOfLines={2}>
        {node.title}
      </Text>
      <Text style={styles.count}>{done ? 'done' : `${lessonsDone.length}/${node.lessons.length}`}</Text>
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
  here: {
    position: 'absolute',
    top: -17,
    paddingHorizontal: 8,
    paddingVertical: 1,
    backgroundColor: colors.sticky,
    transform: [{ rotate: '-3deg' }],
    zIndex: 1,
  },
  hereText: {
    color: colors.text,
    fontFamily: fonts.hand,
    fontSize: 14,
  },
  box: {
    width: 92,
    height: BOX,
    // Uneven corners, like a box drawn in one stroke.
    borderTopLeftRadius: 10,
    borderTopRightRadius: 5,
    borderBottomRightRadius: 12,
    borderBottomLeftRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
    borderColor: colors.text,
    backgroundColor: colors.surface,
  },
  boxOpen: {
    borderColor: colors.primary,
  },
  boxDone: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  boxLocked: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.muted,
    backgroundColor: colors.background,
  },
  boxCurrent: {
    borderWidth: 4,
  },
  boxSelected: {
    borderStyle: 'solid',
    borderColor: colors.text,
  },
  mark: {
    fontFamily: fonts.mono,
    fontSize: 19,
    color: colors.text,
  },
  markDone: {
    color: colors.onPrimary,
  },
  markLocked: {
    color: colors.muted,
  },
  title: {
    marginTop: 7,
    color: colors.text,
    fontFamily: fonts.bold,
    fontSize: 14,
    lineHeight: 17,
    textAlign: 'center',
  },
  titleLocked: {
    color: colors.muted,
  },
  count: {
    marginTop: 1,
    color: colors.muted,
    fontSize: 13,
  },
});
