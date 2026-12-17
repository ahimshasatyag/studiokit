import React, { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from "react-native";
import { Image } from "expo-image";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { ArrowLeftRight } from "lucide-react-native";
import { colors, radius, spacing } from "@/theme/colors";
import { motion } from "@/theme/motion";

export interface BeforeAfterSliderProps {
  beforeUri: string;
  afterUri: string;
  beforeLabel?: string;
  afterLabel?: string;
  height?: number;
}

export function BeforeAfterSlider({
  beforeUri,
  afterUri,
  beforeLabel = "Check-out (Awal)",
  afterLabel = "Check-in (Kembali)",
  height = 240,
}: BeforeAfterSliderProps) {
  const [width, setWidth] = useState(320);
  const [percentLabel, setPercentLabel] = useState(50);
  const ratio = useSharedValue(0.5);
  const startRatio = useSharedValue(0.5);

  const onLayout = (e: LayoutChangeEvent) => {
    const nextW = e.nativeEvent.layout.width;
    if (nextW > 0) setWidth(nextW);
  };

  const panGesture = Gesture.Pan()
    .onStart(() => {
      startRatio.value = ratio.value;
    })
    .onUpdate((event) => {
      const next = Math.min(1, Math.max(0, startRatio.value + event.translationX / Math.max(width, 1)));
      ratio.value = next;
      runOnJS(setPercentLabel)(Math.round(next * 100));
    });

  const clipStyle = useAnimatedStyle(() => ({
    width: ratio.value * width,
  }));

  const handleStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: ratio.value * width - 18 }],
  }));

  const jumpTo = (target: number) => {
    ratio.value = withSpring(target, motion.springSnappy);
    setPercentLabel(Math.round(target * 100));
  };

  return (
    <View style={styles.wrapper}>
      <GestureDetector gesture={panGesture}>
        <View
          onLayout={onLayout}
          style={[styles.stage, { height }]}
          accessible
          accessibilityLabel={`Perbandingan foto before-after QC, posisi slider ${percentLabel} persen`}
        >
          {/* After (base layer) */}
          <Image
            source={{ uri: afterUri }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={150}
          />

          {/* Before (clipped overlay) */}
          <Animated.View style={[styles.beforeOverlay, { height }, clipStyle]}>
            <Image
              source={{ uri: beforeUri }}
              style={{ width, height }}
              contentFit="cover"
              transition={150}
            />
          </Animated.View>

          {/* Divider line & knob */}
          <Animated.View style={[styles.dividerWrap, handleStyle]}>
            <View style={styles.dividerLine} />
            <View style={styles.knob}>
              <ArrowLeftRight size={16} color={colors.accentInk} strokeWidth={2.2} />
            </View>
          </Animated.View>

          {/* Labels */}
          <View style={styles.labelLeft}>
            <Text style={styles.labelText}>{beforeLabel}</Text>
          </View>
          <View style={styles.labelRight}>
            <Text style={styles.labelText}>{afterLabel}</Text>
          </View>
        </View>
      </GestureDetector>

      {/* Accessible non-drag preset controls (WCAG Dragging Movements) */}
      <View style={styles.presetRow}>
        {[
          { label: "Fokus Awal", value: 0.92 },
          { label: "50 / 50", value: 0.5 },
          { label: "Fokus Kembali", value: 0.08 },
        ].map((preset) => (
          <Pressable
            key={preset.label}
            onPress={() => jumpTo(preset.value)}
            accessibilityRole="button"
            accessibilityLabel={`Geser perbandingan ke ${preset.label}`}
            style={({ pressed }) => [styles.presetBtn, pressed && styles.pressed]}
          >
            <Text style={styles.presetText}>{preset.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.sm,
  },
  stage: {
    width: "100%",
    borderRadius: radius.lg,
    overflow: "hidden",
    backgroundColor: colors.baseElevated,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  beforeOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    overflow: "hidden",
  },
  dividerWrap: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  dividerLine: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: colors.accentSoft,
  },
  knob: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.accentSoft,
    borderWidth: 2,
    borderColor: colors.base,
    alignItems: "center",
    justifyContent: "center",
  },
  labelLeft: {
    position: "absolute",
    top: 10,
    left: 10,
    backgroundColor: "rgba(0, 0, 0, 0.72)",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  labelRight: {
    position: "absolute",
    top: 10,
    right: 10,
    backgroundColor: "rgba(0, 0, 0, 0.72)",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  labelText: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: "600",
  },
  presetRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  presetBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: 10,
    backgroundColor: colors.glassFill,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.7,
  },
  presetText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: "600",
  },
});
