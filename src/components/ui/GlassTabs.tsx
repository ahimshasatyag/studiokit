import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  Pressable,
  Text,
  View,
  type LayoutChangeEvent,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useHaptics } from "@/hooks/useHaptics";
import { useTabSkeleton } from "@/hooks/useTabSkeleton";
import { TabPanelSkeleton } from "@/components/ui/ScreenSkeletons";

interface TabLayout {
  x: number;
  width: number;
}

interface TabsContextValue {
  value: string;
  direction: 1 | -1;
  isSwitching: boolean;
  onValueChange: (next: string) => void;
  registerLayout: (tabValue: string, layout: TabLayout) => void;
  layouts: Record<string, TabLayout>;
  reportContentHeight: (height: number) => void;
}

const TabsContext = createContext<TabsContextValue>({
  value: "",
  direction: 1,
  isSwitching: false,
  onValueChange: () => {},
  registerLayout: () => {},
  layouts: {},
  reportContentHeight: () => {},
});

const SMOOTH_EASING = Easing.out(Easing.cubic);
const TAB_DURATION = 260;

export interface TabsProps {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  className?: string;
  children: React.ReactNode;
}

export function Tabs({
  value: controlledValue,
  defaultValue = "",
  onValueChange,
  className = "",
  children,
}: TabsProps) {
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
  const [layouts, setLayouts] = useState<Record<string, TabLayout>>({});
  const [direction, setDirection] = useState<1 | -1>(1);
  const heightListenerRef = useRef<((h: number) => void) | null>(null);

  const activeValue = controlledValue ?? uncontrolledValue;
  const isSwitching = useTabSkeleton(activeValue, 220);

  const handleChange = (next: string) => {
    if (next === activeValue) return;
    const prevLayout = layouts[activeValue];
    const nextLayout = layouts[next];
    if (prevLayout && nextLayout) {
      setDirection(nextLayout.x >= prevLayout.x ? 1 : -1);
    }
    if (controlledValue === undefined) {
      setUncontrolledValue(next);
    }
    onValueChange?.(next);
  };

  const registerLayout = (tabValue: string, layout: TabLayout) => {
    setLayouts((prev) => {
      const existing = prev[tabValue];
      if (
        existing &&
        Math.abs(existing.x - layout.x) < 0.5 &&
        Math.abs(existing.width - layout.width) < 0.5
      ) {
        return prev;
      }
      return { ...prev, [tabValue]: layout };
    });
  };

  const reportContentHeight = (height: number) => {
    heightListenerRef.current?.(height);
  };

  return (
    <TabsHeightBridgeContext.Provider value={heightListenerRef}>
      <TabsContext.Provider
        value={{
          value: activeValue,
          direction,
          isSwitching,
          onValueChange: handleChange,
          registerLayout,
          layouts,
          reportContentHeight,
        }}
      >
        <View className={className}>{children}</View>
      </TabsContext.Provider>
    </TabsHeightBridgeContext.Provider>
  );
}

const TabsHeightBridgeContext = createContext<
  React.MutableRefObject<((h: number) => void) | null>
>({ current: null });

export interface TabsListProps {
  className?: string;
  children: React.ReactNode;
}

export function TabsList({ className = "", children }: TabsListProps) {
  const { value, layouts } = useContext(TabsContext);
  const reducedMotion = useReducedMotion();

  const activeLayout = layouts[value];
  const hasMeasured = Boolean(activeLayout && activeLayout.width > 0);
  const didInitRef = useRef(false);

  const highlightX = useSharedValue(activeLayout?.x ?? 3);
  const highlightWidth = useSharedValue(activeLayout?.width ?? 0);

  useEffect(() => {
    if (!activeLayout || activeLayout.width <= 0) return;
    if (!didInitRef.current || reducedMotion) {
      didInitRef.current = true;
      highlightX.set(activeLayout.x);
      highlightWidth.set(activeLayout.width);
    } else {
      highlightX.set(
        withTiming(activeLayout.x, {
          duration: TAB_DURATION,
          easing: SMOOTH_EASING,
        })
      );
      highlightWidth.set(
        withTiming(activeLayout.width, {
          duration: TAB_DURATION,
          easing: SMOOTH_EASING,
        })
      );
    }
  }, [activeLayout, highlightWidth, highlightX, reducedMotion]);

  const highlightStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: highlightX.value }],
    width: highlightWidth.value,
  }));

  return (
    <View
      accessibilityRole="tablist"
      className={`relative flex-row items-center rounded-xl bg-surface/[0.08] border border-surface/[0.12] p-[3px] ${className}`}
    >
      {/* Smooth sliding highlight pill (no bounce) */}
      {hasMeasured ? (
        <Animated.View
          pointerEvents="none"
          style={[
            highlightStyle,
            {
              position: "absolute",
              top: 3,
              bottom: 3,
              left: 0,
            },
          ]}
          className="rounded-[9px] bg-surface/[0.16] border border-surface/[0.22]"
        />
      ) : null}
      {children}
    </View>
  );
}

export interface TabsTriggerProps {
  value: string;
  className?: string;
  children: React.ReactNode;
}

export function TabsTrigger({
  value: tabValue,
  className = "",
  children,
}: TabsTriggerProps) {
  const { value, onValueChange, registerLayout } = useContext(TabsContext);
  const haptics = useHaptics();
  const active = value === tabValue;

  const handleLayout = (event: LayoutChangeEvent) => {
    const { x, width } = event.nativeEvent.layout;
    registerLayout(tabValue, { x, width });
  };

  return (
    <Pressable
      onLayout={handleLayout}
      onPress={() => {
        if (!active) {
          haptics.light();
          onValueChange(tabValue);
        }
      }}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      className={`flex-1 min-h-[38px] items-center justify-center rounded-[9px] px-3 py-1.5 z-10 active:opacity-80 ${className}`}
    >
      {typeof children === "string" ? (
        <Text
          className={
            active
              ? "text-surface text-[13.5px] font-semibold"
              : "text-surface/[0.58] text-[13.5px] font-medium"
          }
          numberOfLines={1}
        >
          {children}
        </Text>
      ) : (
        children
      )}
    </Pressable>
  );
}

export interface TabsContentsProps {
  className?: string;
  children: React.ReactNode;
}

export function TabsContents({ className = "", children }: TabsContentsProps) {
  const reducedMotion = useReducedMotion();
  const heightListenerRef = useContext(TabsHeightBridgeContext);
  const animatedHeight = useSharedValue(0);
  const didMeasureRef = useRef(false);

  useEffect(() => {
    heightListenerRef.current = (nextHeight: number) => {
      if (nextHeight <= 0) return;
      if (!didMeasureRef.current || reducedMotion) {
        didMeasureRef.current = true;
        animatedHeight.set(nextHeight);
      } else {
        animatedHeight.set(
          withTiming(nextHeight, {
            duration: TAB_DURATION,
            easing: SMOOTH_EASING,
          })
        );
      }
    };
    return () => {
      heightListenerRef.current = null;
    };
  }, [animatedHeight, heightListenerRef, reducedMotion]);

  const containerStyle = useAnimatedStyle(() => {
    if (animatedHeight.value <= 0) {
      return {};
    }
    return {
      height: animatedHeight.value,
    };
  });

  return (
    <Animated.View
      style={containerStyle}
      className={`mt-3 rounded-3xl bg-surface/[0.06] border border-surface/[0.14] overflow-hidden ${className}`}
    >
      {children}
    </Animated.View>
  );
}

export interface TabsContentProps {
  value: string;
  className?: string;
  children: React.ReactNode;
}

export function TabsContent({
  value: tabValue,
  className = "",
  children,
}: TabsContentProps) {
  const { value, direction, isSwitching, reportContentHeight } =
    useContext(TabsContext);
  const reducedMotion = useReducedMotion();
  const isActive = value === tabValue;

  const opacity = useSharedValue(isActive ? 1 : 0);
  const translateX = useSharedValue(0);

  useEffect(() => {
    if (!isActive || isSwitching) return;
    if (reducedMotion) {
      opacity.set(1);
      translateX.set(0);
      return;
    }
    opacity.set(0);
    translateX.set(direction * 14);
    opacity.set(
      withTiming(1, {
        duration: 220,
        easing: SMOOTH_EASING,
      })
    );
    translateX.set(
      withTiming(0, {
        duration: TAB_DURATION,
        easing: SMOOTH_EASING,
      })
    );
  }, [direction, isActive, isSwitching, opacity, reducedMotion, translateX]);

  const contentStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: translateX.value }],
  }));

  if (!isActive) return null;

  return (
    <Animated.View
      style={isSwitching ? undefined : contentStyle}
      onLayout={(e) => {
        reportContentHeight(e.nativeEvent.layout.height);
      }}
      className={`p-5 gap-5 ${className}`}
    >
      {isSwitching ? <TabPanelSkeleton variant="form" count={3} /> : children}
    </Animated.View>
  );
}
