import { Platform } from 'react-native';

export const colors = {
  ground: '#F4F5F6',
  paper: '#FFFFFF',
  line: '#E6E7EA',
  ink: '#16181B',
  mute: '#6A6E75',
  /** Disabled text, chevrons, placeholders. */
  faint: '#B4B7BC',
  red: '#E0454A',
  white: '#FFFFFF',
  dim: '#ECEDF0',
} as const;

export const font = {
  family: Platform.select({
    web: '"Pretendard Variable", Pretendard, -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif',
    default: undefined,
  }),
  mono: Platform.select({
    web: '"JetBrains Mono", ui-monospace, monospace',
    ios: 'Menlo',
    default: 'monospace',
  }),
};

export const radius = { sm: 10, md: 16, lg: 22, pill: 999 } as const;

export const space = (n: number) => n * 4;

/** Max content width so the app reads like a phone on wide browsers. */
export const MAX_WIDTH = 480;
