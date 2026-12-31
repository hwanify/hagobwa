import { StyleSheet, View } from 'react-native';

import { Divider, T } from '@/components/ui';

import { PickedItemLabel, type PickedItem } from '../../../modules/locked-apps';
import { usePickedItems } from './LockPicker';

const KIND_LABEL: Record<PickedItem['kind'], string> = { app: '앱', category: '카테고리', web: '웹사이트' };

/**
 * The apps picked in Apple's picker, each with its real icon and name (drawn by iOS).
 * Changing the list happens in the picker itself ("편집"), which opens with these checked.
 */
export function LockedAppList() {
  const items = usePickedItems();

  if (items.length === 0) return null;

  return (
    <View>
      {items.map((item, i) => (
        <View key={item.token}>
          {i > 0 && <Divider />}
          <View style={styles.row}>
            {PickedItemLabel ? (
              <PickedItemLabel item={item.token} style={styles.label} />
            ) : (
              <T style={{ fontWeight: '600' }}>{KIND_LABEL[item.kind]}</T>
            )}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: 6, minHeight: 54, justifyContent: 'center' },
  label: { height: 44, width: '100%' },
});
