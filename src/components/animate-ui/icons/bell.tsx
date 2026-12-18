import React, { useCallback, useEffect } from "react";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

export interface AnimatedBellProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
  /** Triggers bell ring animation on mount or when true (mirrors @animate-ui/icons-lucide-bell) */
  animate?: boolean;
  /** Triggers bell ring animation on hover (web) and press/interaction (mobile) */
  animateOnHover?: boolean;
  /** External trigger counter to ring the bell programmatically (e.g. on Pressable pressIn) */
  triggerKey?: number;
}

/**
 * React Native (Reanimated v4 + react-native-svg) adaptation of
 * `@animate-ui/icons-lucide-bell` with authentic pendulum swing & clapper motion.
 */
export function Bell({
  size = 20,
  color = "#E0E0E0",
  strokeWidth = 1.9,
  animate = false,
  animateOnHover = false,
  triggerKey = 0,
}: AnimatedBellProps) {
  const reducedMotion = useReducedMotion();
  const rotation = useSharedValue(0);
  const clapperX = useSharedValue(0);

  const ring = useCallback(() => {
    if (reducedMotion) return;

    const ease = Easing.inOut(Easing.quad);
    rotation.set(
      withSequence(
        withTiming(-16, { duration: 75, easing: ease }),
        withTiming(15, { duration: 95, easing: ease }),
        withTiming(-11, { duration: 85, easing: ease }),
        withTiming(8, { duration: 80, easing: ease }),
        withTiming(-4, { duration: 70, easing: ease }),
        withSpring(0, { damping: 16, stiffness: 260 })
      )
    );

    clapperX.set(
      withSequence(
        withTiming(-1.8, { duration: 75, easing: ease }),
        withTiming(1.8, { duration: 95, easing: ease }),
        withTiming(-1.2, { duration: 85, easing: ease }),
        withTiming(1, { duration: 80, easing: ease }),
        withSpring(0, { damping: 16, stiffness: 260 })
      )
    );
  }, [reducedMotion, rotation, clapperX]);

  useEffect(() => {
    if (animate) {
      ring();
    }
  }, [animate, ring]);

  useEffect(() => {
    if (triggerKey > 0) {
      ring();
    }
  }, [triggerKey, ring]);

  const bellStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  const clapperStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: clapperX.value }],
  }));

  return (
    <View
      // Web hover support when animateOnHover is enabled
      onPointerEnter={animateOnHover ? ring : undefined}
      style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}
    >
      <Animated.View style={bellStyle}>
        <Svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {/* Lucide Bell Body */}
          <Path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" />
        </Svg>
        {/* Synchronized Clapper */}
        <Animated.View
          pointerEvents="none"
          style={[
            { position: "absolute", top: 0, left: 0, width: size, height: size },
            clapperStyle,
          ]}
        >
          <Svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <Path d="M10.268 21a2 2 0 0 0 3.464 0" />
          </Svg>
        </Animated.View>
      </Animated.View>
    </View>
  );
}
