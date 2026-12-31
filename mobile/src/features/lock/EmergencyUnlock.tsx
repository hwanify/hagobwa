import { Button } from '@/components/ui';
import { EMERGENCY_GRANT_SEC, emergencyLeft } from '@/core/timebank';
import { ask } from '@/platform/ask';
import { useAppStore, useNow } from '@/store/app-store';

/**
 * For when you really can't work out: opens the locked apps for 5 minutes, once a day.
 * Same rules as the lock screen's button (shared daily flag); hidden once used today.
 * Using it opens the apps, and the screens that show this button only show it while they are locked.
 */
export function EmergencyUnlock() {
  const now = useNow(60_000);
  const bank = useAppStore((s) => s.bank);
  const emergencyUnlock = useAppStore((s) => s.emergencyUnlock);
  const minutes = Math.round(EMERGENCY_GRANT_SEC / 60);

  if (emergencyLeft(bank, now) <= 0) return null;

  // Once a day, so a stray tap shouldn't spend it.
  const confirm = () =>
    ask(`${minutes}분만 열까요?`, '비상 열기는 하루에 한 번이에요.', [
      { text: '취소', style: 'cancel' },
      { text: '열기', onPress: () => void emergencyUnlock() },
    ]);

  return <Button variant="ghost" label={`비상 ${minutes}분 열기`} onPress={confirm} />;
}
