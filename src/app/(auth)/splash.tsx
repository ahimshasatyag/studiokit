import React, { useCallback, useEffect, useRef, useState } from "react";
import { Dimensions, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { Image } from "expo-image";
import * as SplashScreen from "expo-splash-screen";
import { useVideoPlayer, VideoView } from "expo-video";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { colors, spacing } from "@/theme/colors";
import { useStudioStore } from "@/store/useStudioStore";

const SPLASH_VIDEO = require("../../../assets/images/studiokit.mp4");
const LOGO_WHITE = require("../../../assets/images/studiokitwhite.png");

const VIDEO_WIDTH = 1280;
const VIDEO_HEIGHT = 720;
const LOGIN_LOGO_SIZE = 52;

// Measured glyph bounds in studiokitwhite.png (2048x2048):
// glyph is 1344x1336 (65.2% of canvas) with center at y=924 vs 1024 (-4.9% high).
// Compensate scale & vertical center so it aligns 1:1 with the final frame of studiokit.mp4.
const LOGO_TO_VIDEO_SCALE = 1.24;
const LOGO_OFFSET_X_RATIO = -0.012;
const LOGO_OFFSET_Y_RATIO = 0.049;

type SplashPhase = "video" | "logo" | "morphing";

export default function SplashRoute() {
  const insets = useSafeAreaInsets();
  const hydrated = useStudioStore((s) => s.hydrated);
  const sessionUser = useStudioStore((s) => s.sessionUser);
  const reducedMotion = useReducedMotion();

  const { width: screenW, height: screenH } = Dimensions.get("window");

  const videoRenderW = screenW;
  const videoRenderH = Math.round((videoRenderW * VIDEO_HEIGHT) / VIDEO_WIDTH);
  const videoTop = (screenH - videoRenderH) / 2;

  const stageSize = Math.round(videoRenderH * LOGO_TO_VIDEO_SCALE);
  const startX =
    (screenW - stageSize) / 2 + Math.round(stageSize * LOGO_OFFSET_X_RATIO);
  const startY =
    videoTop +
    (videoRenderH - stageSize) / 2 +
    Math.round(stageSize * LOGO_OFFSET_Y_RATIO);
  const targetX = spacing.xl; // 20px — matches login.tsx horizontal padding
  const targetY = Math.max(insets.top, 20) + 20; // matches login.tsx paddingTop

  // Always start in "video" phase so studiokit.mp4 plays first on launch
  const [phase, setPhase] = useState<SplashPhase>("video");
  const navigatedRef = useRef(false);
  const splashHiddenRef = useRef(false);

  const logoOpacity = useSharedValue(1);
  const logoX = useSharedValue(startX);
  const logoY = useSharedValue(startY);
  const logoSize = useSharedValue(stageSize);
  const logoBoxBgOpacity = useSharedValue(0);

  const hideNativeSplashOnce = useCallback(() => {
    if (splashHiddenRef.current) return;
    splashHiddenRef.current = true;
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  const player = useVideoPlayer(SPLASH_VIDEO, (instance) => {
    instance.loop = false;
    instance.muted = true;
    instance.play();
  });

  // Instant hard swap (no cross-fade) from video to studiokitwhite.png
  const revealStaticLogo = useCallback(() => {
    hideNativeSplashOnce();
    setPhase((prev) => (prev === "video" ? "logo" : prev));
  }, [hideNativeSplashOnce]);

  useEffect(() => {
    const endSub = player.addListener("playToEnd", () => {
      revealStaticLogo();
    });

    const statusSub = player.addListener("statusChange", ({ status }) => {
      if (status === "readyToPlay") {
        player.play();
      } else if (status === "error") {
        revealStaticLogo();
      }
    });

    // Safety fallback if video cannot autoplay on a device/browser
    const fallbackTimer = setTimeout(() => {
      revealStaticLogo();
    }, 8000);

    return () => {
      endSub.remove();
      statusSub.remove();
      clearTimeout(fallbackTimer);
    };
  }, [player, revealStaticLogo]);

  const completeNavigation = useCallback((destination: "/(tabs)" | "/(auth)/login") => {
    if (navigatedRef.current) return;
    navigatedRef.current = true;
    router.replace(destination);
  }, []);

  // Trigger Shared Element Transition from matched studiokitwhite.png -> Login
  useEffect(() => {
    if (!hydrated || phase !== "logo") return;

    const settleTimer = setTimeout(() => {
      setPhase("morphing");

      if (sessionUser) {
        if (reducedMotion) {
          completeNavigation("/(tabs)");
          return;
        }
        logoOpacity.set(
          withTiming(0, { duration: 220 }, (finished) => {
            if (finished) {
              runOnJS(completeNavigation)("/(tabs)");
            }
          })
        );
        return;
      }

      if (reducedMotion) {
        completeNavigation("/(auth)/login");
        return;
      }

      const springCfg = { damping: 24, stiffness: 170, mass: 0.9 };
      logoBoxBgOpacity.set(withTiming(1, { duration: 260 }));
      logoX.set(withSpring(targetX, springCfg));
      logoY.set(withSpring(targetY, springCfg));
      logoSize.set(
        withSpring(LOGIN_LOGO_SIZE, springCfg, (finished) => {
          if (finished) {
            runOnJS(completeNavigation)("/(auth)/login");
          }
        })
      );
    }, 180);

    return () => clearTimeout(settleTimer);
  }, [
    hydrated,
    phase,
    sessionUser,
    reducedMotion,
    targetX,
    targetY,
    logoOpacity,
    logoBoxBgOpacity,
    logoX,
    logoY,
    logoSize,
    completeNavigation,
  ]);

  const sharedLogoBoxStyle = useAnimatedStyle(() => {
    const progress =
      (stageSize - logoSize.value) / Math.max(stageSize - LOGIN_LOGO_SIZE, 1);
    const clamped = Math.min(1, Math.max(0, progress));

    return {
      opacity: logoOpacity.value,
      left: logoX.value,
      top: logoY.value,
      width: logoSize.value,
      height: logoSize.value,
      borderRadius: 14 * clamped,
      padding: 10 * clamped,
      backgroundColor: `rgba(224, 224, 224, ${0.07 * logoBoxBgOpacity.value})`,
      borderColor: `rgba(255, 147, 94, ${0.42 * logoBoxBgOpacity.value})`,
      borderWidth: logoBoxBgOpacity.value > 0.05 ? 1 : 0,
    };
  });

  return (
    <View style={styles.container}>
      {/* Pre-mounted underneath at exact same stageSize so swap has 0ms decode flicker */}
      <Animated.View style={[styles.sharedLogoBox, sharedLogoBoxStyle]}>
        <Image
          source={LOGO_WHITE}
          style={styles.logoImage}
          contentFit="contain"
          accessibilityLabel="Logo StudioKit"
        />
      </Animated.View>

      {/* Stage 1: Intro Video (1280x720) centered; unmounts instantly on playToEnd */}
      {phase === "video" ? (
        <View
          pointerEvents="none"
          style={[
            styles.videoStage,
            { left: 0, top: videoTop, width: videoRenderW, height: videoRenderH },
          ]}
        >
          <VideoView
            player={player}
            style={styles.video}
            contentFit="contain"
            nativeControls={false}
            surfaceType="textureView"
            onFirstFrameRender={hideNativeSplashOnce}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.base,
  },
  videoStage: {
    position: "absolute",
    backgroundColor: colors.base,
  },
  video: {
    width: "100%",
    height: "100%",
  },
  sharedLogoBox: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  logoImage: {
    width: "100%",
    height: "100%",
  },
});
