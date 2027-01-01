"""Patches a scratch copy of mobile/ so the web export shows what iPhone users see.

The real iPhone path needs Screen Time and a camera, which a browser doesn't have. This swaps
in stand-ins: Screen Time "approved" with a few picked apps, and a camera that shows a photo.
Never run it on the real mobile/ folder.

Query parameters the patched build understands:
  ?picked=0   nothing picked      ?denied   Screen Time permission refused     ?off  access turned off
  ?cam=photo|setup|run|loading|denied|offline|failed     ?n=23  reps already counted
"""
import os
import sys

root = os.path.realpath(sys.argv[1])
real = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../mobile'))
assert root != real, 'run this on a scratch copy, not on mobile/'


def sub(path, pairs):
    s = open(f'{root}/{path}').read()
    for old, new in pairs:
        assert old in s, (path, old)
        s = s.replace(old, new, 1)
    open(f'{root}/{path}', 'w').write(s)


sub('src/platform/blocker.ts', [(
    'function pick(): AppBlocker {',
    "function pick(): AppBlocker {\n  return { ...simulated, kind: 'ios-screentime' as never, "
    "requestAuthorization: async () => !location.search.includes('denied'), "
    "accessOff: async () => location.search.includes('off') };",
)])
sub('src/features/lock/LockPicker.tsx', [
    (
        'function readItems(): PickedItem[] {',
        "function readItems(): PickedItem[] {\n  if (true as boolean) return location.search.includes('picked=0') ? [] : "
        "['YouTube', 'Instagram', 'TikTok', 'Netflix'].map((t) => ({ kind: 'app' as const, token: t }));",
    ),
    (
        'const [saving, setSaving] = useState(false);',
        "const [saving, setSaving] = useState(() => location.search.includes('saving'));",
    ),
    (
        "import { DeviceActivitySelectionSheetView } from 'react-native-device-activity';",
        'const DeviceActivitySelectionSheetView = (() => null) as any;',
    ),
])
sub('src/features/lock/LockedAppList.tsx', [(
    "<T style={{ fontWeight: '600' }}>{KIND_LABEL[item.kind]}</T>",
    "<View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><img src={'/icons/' + item.token + '.jpg'} "
    "style={{ width: 32, height: 32, borderRadius: 7, outline: '0.5px solid rgba(0,0,0,0.12)', outlineOffset: -0.5 }} />"
    "<T style={{ fontSize: 17 }}>{item.token}</T></View>",
)])
open(f'{root}/src/features/pose/PoseCamera.web.tsx', 'w').write('''
import { useEffect } from 'react';
import { View } from 'react-native';
import { guideFor } from '@/core/guide';
import { CameraOverlay } from './CameraOverlay';
import type { PoseCameraProps } from './types';
export default function PoseCamera({ exercise, onRep, onStatus, top }: PoseCameraProps) {
  const q = new URLSearchParams(location.search); const cam = q.get('cam') ?? 'run';
  const status = cam === 'loading' ? 'loading' : ['denied', 'failed', 'offline'].includes(cam) ? 'error' : 'running';
  useEffect(() => { onStatus?.(status as never); for (let i = 0; i < Number(q.get('n') ?? 0); i++) onRep(); }, []);
  return (<View style={{ flex: 1, backgroundColor: '#6F6A63' }}>
    {cam === 'photo' && <img src="/photo.jpg" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />}
    <CameraOverlay status={status as never} problem={cam as never} guide={guideFor(exercise, cam === 'setup' ? 'get-ready' : '', cam !== 'setup')} top={top} onRetry={() => {}} />
  </View>);
}
''')
