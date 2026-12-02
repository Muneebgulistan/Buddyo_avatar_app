import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { AVATAR_STATE_META, theme } from '../src/constants/theme';
import { AvatarState } from '../src/types';

export interface AvatarProps {
  state: AvatarState;
  size?: number;
  showLabel?: boolean;
  label?: string;
}

interface AvatarPalette {
  auraFill: string;
  auraRing: string;
  bodyFill: string;
  headFill: string;
  limbFill: string;
  outline: string;
  accentDot: string;
  cheekFill: string;
}

const STATE_PALETTES: Record<AvatarState, AvatarPalette> = {
  energized: {
    auraFill: '#E3EFE6',
    auraRing: '#B7D1BE',
    bodyFill: '#5A7D65',
    headFill: '#87AD92',
    limbFill: '#496A53',
    outline: '#2E4335',
    accentDot: '#749C80',
    cheekFill: '#A7C8B0',
  },
  steady: {
    auraFill: '#EAF0EB',
    auraRing: '#CCDAD0',
    bodyFill: '#6B8874',
    headFill: '#93AF9B',
    limbFill: '#587461',
    outline: '#36493C',
    accentDot: '#9DB8A5',
    cheekFill: '#AEC5B5',
  },
  tired: {
    auraFill: '#ECEFF2',
    auraRing: '#CFD6DC',
    bodyFill: '#7D8A94',
    headFill: '#9FAAB3',
    limbFill: '#67737C',
    outline: '#434C54',
    accentDot: '#ABB5BD',
    cheekFill: '#B3BDC5',
  },
  recovering: {
    auraFill: '#F7EFE2',
    auraRing: '#E6CFAF',
    bodyFill: '#C9924A',
    headFill: '#DFB377',
    limbFill: '#B07C39',
    outline: '#5B4021',
    accentDot: '#DCB27B',
    cheekFill: '#ECC896',
  },
};

const ARM_PATHS: Record<AvatarState, { left: string; right: string }> = {
  // Gently raised arms for energized
  energized: {
    left: 'M 42 74 C 31 66 25 56 27 46',
    right: 'M 98 74 C 109 66 115 56 113 46',
  },
  // Relaxed arms resting naturally at sides
  steady: {
    left: 'M 42 74 C 33 82 31 94 33 102',
    right: 'M 98 74 C 107 82 109 94 107 102',
  },
  // Lowered, low-energy arms
  tired: {
    left: 'M 42 76 C 35 88 35 100 37 109',
    right: 'M 98 76 C 105 88 105 100 103 109',
  },
  // Calm resting arms held softly at sides
  recovering: {
    left: 'M 42 75 C 34 84 34 95 40 101',
    right: 'M 98 75 C 106 84 106 95 100 101',
  },
};

export function Avatar({
  state,
  size = 140,
  showLabel = true,
  label,
}: AvatarProps) {
  const palette = STATE_PALETTES[state];
  const meta = AVATAR_STATE_META[state];
  const displayLabel = label ?? meta.label;
  const arms = ARM_PATHS[state];
  const headTransform = state === 'tired' ? 'rotate(-7 70 46)' : undefined;

  return (
    <View
      style={styles.container}
      accessible
      accessibilityLabel={`Routine companion feeling ${displayLabel}`}
    >
      <Svg width={size} height={size} viewBox="0 0 140 140">
        {/* Soft background aura */}
        <Circle cx={70} cy={70} r={62} fill={palette.auraFill} />
        <Circle
          cx={70}
          cy={70}
          r={56}
          fill="none"
          stroke={palette.auraRing}
          strokeWidth={1.5}
          strokeDasharray={state === 'recovering' ? '4 4' : undefined}
        />

        {/* Minimal accents for energized and recovering states */}
        {state === 'energized' && (
          <G>
            <Circle cx={26} cy={34} r={3} fill={palette.accentDot} />
            <Circle cx={114} cy={34} r={3} fill={palette.accentDot} />
            <Circle cx={70} cy={14} r={2.5} fill={palette.accentDot} />
          </G>
        )}
        {state === 'recovering' && (
          <G>
            <Circle cx={28} cy={38} r={2.5} fill={palette.accentDot} />
            <Circle cx={112} cy={38} r={2.5} fill={palette.accentDot} />
          </G>
        )}

        {/* Ground shadow */}
        <Ellipse cx={70} cy={123} rx={26} ry={5} fill={palette.auraRing} opacity={0.55} />

        {/* Two rounded leg rects (identical proportions across states) */}
        <Rect
          x={52}
          y={104}
          width={12}
          height={18}
          rx={6}
          fill={palette.limbFill}
          stroke={palette.outline}
          strokeWidth={2}
        />
        <Rect
          x={76}
          y={104}
          width={12}
          height={18}
          rx={6}
          fill={palette.limbFill}
          stroke={palette.outline}
          strokeWidth={2}
        />

        {/* Two arm paths */}
        <Path
          d={arms.left}
          fill="none"
          stroke={palette.outline}
          strokeWidth={8}
          strokeLinecap="round"
        />
        <Path
          d={arms.left}
          fill="none"
          stroke={palette.limbFill}
          strokeWidth={4.5}
          strokeLinecap="round"
        />
        <Path
          d={arms.right}
          fill="none"
          stroke={palette.outline}
          strokeWidth={8}
          strokeLinecap="round"
        />
        <Path
          d={arms.right}
          fill="none"
          stroke={palette.limbFill}
          strokeWidth={4.5}
          strokeLinecap="round"
        />

        {/* Rounded rectangle body (identical proportions across states) */}
        <Rect
          x={43}
          y={66}
          width={54}
          height={42}
          rx={18}
          fill={palette.bodyFill}
          stroke={palette.outline}
          strokeWidth={2.2}
        />
        {/* Subtle inner chest highlight */}
        <Rect
          x={54}
          y={75}
          width={32}
          height={18}
          rx={9}
          fill="#FFFFFF"
          opacity={0.14}
        />

        {/* Circle head and facial expression */}
        <G transform={headTransform}>
          <Circle
            cx={70}
            cy={44}
            r={23}
            fill={palette.headFill}
            stroke={palette.outline}
            strokeWidth={2.2}
          />
          <Circle cx={55} cy={49} r={3} fill={palette.cheekFill} opacity={0.65} />
          <Circle cx={85} cy={49} r={3} fill={palette.cheekFill} opacity={0.65} />

          {state === 'energized' && (
            <G>
              <Circle cx={61} cy={42} r={2.8} fill={palette.outline} />
              <Circle cx={79} cy={42} r={2.8} fill={palette.outline} />
              <Circle cx={60} cy={41} r={0.9} fill="#FFFFFF" />
              <Circle cx={78} cy={41} r={0.9} fill="#FFFFFF" />
              <Path
                d="M 62 50 Q 70 57 78 50"
                fill="none"
                stroke={palette.outline}
                strokeWidth={2.2}
                strokeLinecap="round"
              />
            </G>
          )}

          {state === 'steady' && (
            <G>
              <Circle cx={61} cy={43} r={2.5} fill={palette.outline} />
              <Circle cx={79} cy={43} r={2.5} fill={palette.outline} />
              <Path
                d="M 64 51 Q 70 54.5 76 51"
                fill="none"
                stroke={palette.outline}
                strokeWidth={2}
                strokeLinecap="round"
              />
            </G>
          )}

          {state === 'tired' && (
            <G>
              <Path
                d="M 57 44 Q 61 46 65 44"
                fill="none"
                stroke={palette.outline}
                strokeWidth={2}
                strokeLinecap="round"
              />
              <Path
                d="M 75 44 Q 79 46 83 44"
                fill="none"
                stroke={palette.outline}
                strokeWidth={2}
                strokeLinecap="round"
              />
              <Path
                d="M 66 52 L 74 52"
                fill="none"
                stroke={palette.outline}
                strokeWidth={2}
                strokeLinecap="round"
              />
            </G>
          )}

          {state === 'recovering' && (
            <G>
              <Path
                d="M 57 43 Q 61 39.5 65 43"
                fill="none"
                stroke={palette.outline}
                strokeWidth={2}
                strokeLinecap="round"
              />
              <Path
                d="M 75 43 Q 79 39.5 83 43"
                fill="none"
                stroke={palette.outline}
                strokeWidth={2}
                strokeLinecap="round"
              />
              <Path
                d="M 64 51 Q 70 54.5 76 51"
                fill="none"
                stroke={palette.outline}
                strokeWidth={2}
                strokeLinecap="round"
              />
            </G>
          )}
        </G>
      </Svg>

      {showLabel && (
        <View
          style={[
            styles.labelPill,
            { backgroundColor: meta.softColor, borderColor: palette.auraRing },
          ]}
        >
          <View style={[styles.statusDot, { backgroundColor: meta.accentColor }]} />
          <Text style={[styles.labelText, { color: theme.colors.text }]}>
            {displayLabel}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelPill: {
    marginTop: theme.spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 5,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  labelText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
});
