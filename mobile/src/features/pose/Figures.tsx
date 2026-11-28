import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import type { ExerciseId } from '@/core/rates';

/**
 * Simple drawings for setting up the camera: what the phone should see (the start pose, as the
 * camera sees it) and where to put the phone (seen from the side).
 */

/** The start pose as the camera sees it: push-up from in front of the head, squat standing. */
export function StartPose({ exercise, color, size = 180, opacity = 1 }: { exercise: ExerciseId; color: string; size?: number; opacity?: number }) {
  const w = 7;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" opacity={opacity}>
      {exercise === 'pushup' ? (
        <G stroke={color} strokeWidth={w} strokeLinecap="round" fill="none">
          <Circle cx={50} cy={30} r={11} fill={color} stroke="none" />
          <Line x1={24} y1={50} x2={76} y2={50} />
          <Line x1={24} y1={50} x2={19} y2={88} />
          <Line x1={76} y1={50} x2={81} y2={88} />
          <Line x1={12} y1={92} x2={88} y2={92} strokeWidth={2} strokeDasharray="4 4" />
        </G>
      ) : (
        <G stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <Circle cx={50} cy={12} r={8} fill={color} stroke="none" />
          <Line x1={37} y1={26} x2={63} y2={26} />
          <Line x1={50} y1={26} x2={50} y2={54} />
          <Line x1={37} y1={26} x2={33} y2={52} />
          <Line x1={63} y1={26} x2={67} y2={52} />
          <Line x1={42} y1={54} x2={58} y2={54} />
          <Line x1={42} y1={54} x2={40} y2={92} />
          <Line x1={58} y1={54} x2={60} y2={92} />
        </G>
      )}
    </Svg>
  );
}

/** Where the phone goes, seen from the side. */
export function PhonePlacement({ exercise, ink, accent, width = 300 }: { exercise: ExerciseId; ink: string; accent: string; width?: number }) {
  const phone = (
    <G>
      <Rect x={14} y={54} width={12} height={36} rx={3} fill={accent} />
      <Circle cx={20} cy={59} r={1.6} fill="#fff" />
    </G>
  );
  return (
    <Svg width={width} height={(width * 110) / 220} viewBox="0 0 220 110">
      <Line x1={4} y1={90} x2={216} y2={90} stroke={ink} strokeWidth={2} opacity={0.35} />
      {phone}
      {exercise === 'pushup' ? (
        <G stroke={ink} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <Circle cx={58} cy={62} r={7} fill={ink} stroke="none" />
          <Line x1={68} y1={66} x2={186} y2={84} />
          <Line x1={70} y1={67} x2={70} y2={89} />
          <Line x1={186} y1={84} x2={192} y2={89} />
        </G>
      ) : (
        <G stroke={ink} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <Circle cx={172} cy={22} r={8} fill={ink} stroke="none" />
          <Line x1={172} y1={32} x2={172} y2={60} />
          <Line x1={172} y1={36} x2={162} y2={56} />
          <Line x1={172} y1={60} x2={166} y2={89} />
          <Line x1={172} y1={60} x2={178} y2={89} />
        </G>
      )}
      <G stroke={accent} strokeWidth={1.6} fill="none">
        <Path d={exercise === 'pushup' ? 'M30 100 L50 100' : 'M32 100 L158 100'} strokeDasharray="3 3" />
        <Path d={exercise === 'pushup' ? 'M46 97 L50 100 L46 103' : 'M154 97 L158 100 L154 103'} />
      </G>
      <SvgText
        x={exercise === 'pushup' ? 40 : 95}
        y={exercise === 'pushup' ? 50 : 82}
        fontSize={10}
        fontWeight="700"
        fill={accent}
        textAnchor="middle"
      >
        {exercise === 'pushup' ? '약 50cm' : '두세 걸음'}
      </SvgText>
    </Svg>
  );
}
