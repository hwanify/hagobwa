import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Muted, Segmented, T, Tap } from '@/components/ui';
import { clockLabel, loosens, stepTime, type LockHours } from '@/core/lockHours';
import { removalBlock } from '@/core/timebank';
import { useAppStore } from '@/store/app-store';
import { colors, MAX_WIDTH } from '@/theme';

import { tellRemovalBlocked } from './LockPicker';

const MODES = [
  { id: 'always' as const, label: '항상' },
  { id: 'hours' as const, label: '시간 정하기' },
];

/**
 * When the picked apps lock: around the clock, or one period a day. Locking more is always
 * allowed; locking less follows the same rule as taking an app off the list.
 */
export function LockHoursSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const saved = useAppStore((s) => s.lockHours);
  const update = useAppStore((s) => s.updateSettings);
  const [draft, setDraft] = useState<LockHours>(saved);
  // Each time it opens, start from what is saved.
  useEffect(() => {
    if (visible) setDraft(saved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const move = (key: 'start' | 'end', dir: 1 | -1) =>
    setDraft((d) => {
      // The two times can't be the same: step past the other one.
      const other = key === 'start' ? d.end : d.start;
      const next = stepTime(d[key], dir);
      return { ...d, [key]: next === other ? stepTime(next, dir) : next };
    });

  const save = () => {
    const changed = draft.on !== saved.on || (draft.on && (draft.start !== saved.start || draft.end !== saved.end));
    if (!changed) return onClose();
    const block = loosens(saved, draft) ? removalBlock(useAppStore.getState().bank, Date.now()) : null;
    if (block) return tellRemovalBlocked(block, '줄일');
    update({ lockHours: draft });
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable accessibilityLabel="닫기" onPress={onClose} style={{ flex: 1 }} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <T style={styles.title}>잠그는 시간</T>
          <Segmented options={MODES} value={draft.on ? 'hours' : 'always'} onChange={(m) => setDraft((d) => ({ ...d, on: m === 'hours' }))} />
          {draft.on && (
            <View style={styles.times}>
              <TimeRow label="시작" minute={draft.start} onMove={(dir) => move('start', dir)} />
              <TimeRow label="끝" minute={draft.end} onMove={(dir) => move('end', dir)} />
              <Muted style={styles.note}>이 시간에만 잠겨요. 그 밖에는 그냥 열려요.</Muted>
            </View>
          )}
          <Button label="저장" onPress={save} style={{ marginTop: 24 }} />
        </View>
      </View>
    </Modal>
  );
}

function TimeRow({ label, minute, onMove }: { label: string; minute: number; onMove: (dir: 1 | -1) => void }) {
  return (
    <View style={styles.row}>
      <T style={styles.rowLabel}>{label}</T>
      <Tap label={`${label} 30분 앞으로`} onPress={() => onMove(-1)} style={styles.step}>
        <Ionicons name="remove" size={20} color={colors.ink} />
      </Tap>
      <T style={styles.time}>{clockLabel(minute)}</T>
      <Tap label={`${label} 30분 뒤로`} onPress={() => onMove(1)} style={styles.step}>
        <Ionicons name="add" size={20} color={colors.ink} />
      </Tap>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', backgroundColor: colors.paper, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 24, paddingTop: 24 },
  title: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5, marginBottom: 16 },
  times: { marginTop: 12 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  rowLabel: { width: 64, fontSize: 16, fontWeight: '600' },
  step: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ground },
  // Takes the room between the buttons, so they stay put as the time changes.
  time: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '700' },
  note: { fontSize: 14, marginTop: 8 },
});
