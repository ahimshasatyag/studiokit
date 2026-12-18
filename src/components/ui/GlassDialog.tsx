import React, { createContext, useContext } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { BlurView } from "expo-blur";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInLeft,
  FadeInRight,
  FadeInUp,
  FadeOut,
  useReducedMotion,
} from "react-native-reanimated";
import { X } from "lucide-react-native";
import { colors } from "@/theme/colors";
import { useHaptics } from "@/hooks/useHaptics";

export type DialogFrom = "top" | "bottom" | "left" | "right";

interface DialogContextValue {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const DialogContext = createContext<DialogContextValue>({
  open: false,
  onOpenChange: () => {},
});

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}

export function Dialog({ open, onOpenChange, children }: DialogProps) {
  return (
    <DialogContext.Provider value={{ open, onOpenChange }}>
      {children}
    </DialogContext.Provider>
  );
}

export interface DialogContentProps {
  children: React.ReactNode;
  from?: DialogFrom;
  showCloseButton?: boolean;
  className?: string;
}

export function DialogContent({
  children,
  from = "top",
  showCloseButton = true,
  className = "",
}: DialogContentProps) {
  const { open, onOpenChange } = useContext(DialogContext);
  const haptics = useHaptics();
  const reducedMotion = useReducedMotion();

  if (!open) return null;

  const entering = reducedMotion
    ? undefined
    : from === "top"
      ? FadeInUp.springify().damping(22).stiffness(240)
      : from === "bottom"
        ? FadeInDown.springify().damping(22).stiffness(240)
        : from === "left"
          ? FadeInLeft.springify().damping(22).stiffness(240)
          : FadeInRight.springify().damping(22).stiffness(240);

  const close = () => {
    haptics.light();
    onOpenChange(false);
  };

  return (
    <Modal
      visible={open}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={close}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1 items-center justify-center px-4"
      >
        {/* Frosted Backdrop Overlay */}
        <Animated.View
          entering={reducedMotion ? undefined : FadeIn.duration(160)}
          exiting={reducedMotion ? undefined : FadeOut.duration(120)}
          style={StyleSheet.absoluteFill}
        >
          <Pressable
            onPress={close}
            accessibilityLabel="Tutup dialog"
            style={StyleSheet.absoluteFill}
            className="bg-black/65"
          >
            {Platform.OS === "ios" ? (
              <BlurView
                intensity={24}
                tint="dark"
                style={StyleSheet.absoluteFill}
              />
            ) : null}
          </Pressable>
        </Animated.View>

        {/* Dialog Popup Card */}
        <Animated.View
          entering={entering}
          exiting={reducedMotion ? undefined : FadeOut.duration(120)}
          accessibilityViewIsModal
          className={`w-full max-w-[384px] bg-[#141416] border border-surface/[0.16] rounded-2xl p-5 gap-4 overflow-hidden ${className}`}
        >
          {children}

          {showCloseButton ? (
            <Pressable
              onPress={close}
              accessibilityRole="button"
              accessibilityLabel="Tutup dialog"
              className="absolute top-3 right-3 w-9 h-9 rounded-xl items-center justify-center bg-surface/[0.06] active:opacity-70"
            >
              <X size={17} color={colors.textSecondary} strokeWidth={2} />
            </Pressable>
          ) : null}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function DialogHeader({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <View className={`gap-1.5 pr-9 ${className}`}>{children}</View>;
}

export function DialogTitle({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Text className={`text-surface text-[17px] font-bold leading-6 ${className}`}>
      {children}
    </Text>
  );
}

export function DialogDescription({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Text className={`text-surface/[0.66] text-[13.5px] leading-5 ${className}`}>
      {children}
    </Text>
  );
}

export function DialogFooter({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <View
      className={`bg-surface/[0.04] -mx-5 -mb-5 mt-1 border-t border-surface/[0.1] px-5 py-3.5 flex-row items-center justify-end gap-2.5 ${className}`}
    >
      {children}
    </View>
  );
}

export function DialogClose({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const { onOpenChange } = useContext(DialogContext);
  const haptics = useHaptics();

  return (
    <Pressable
      onPress={() => {
        haptics.light();
        onOpenChange(false);
      }}
      accessibilityRole="button"
      className={className}
    >
      {children}
    </Pressable>
  );
}

export interface GlassDialogProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  footer?: React.ReactNode;
  from?: DialogFrom;
  showCloseButton?: boolean;
  className?: string;
  children: React.ReactNode;
}

export function GlassDialog({
  visible,
  onClose,
  title,
  description,
  footer,
  from = "top",
  showCloseButton = true,
  className = "",
  children,
}: GlassDialogProps) {
  return (
    <Dialog open={visible} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        from={from}
        showCloseButton={showCloseButton}
        className={className}
      >
        {title || description ? (
          <DialogHeader>
            {title ? <DialogTitle>{title}</DialogTitle> : null}
            {description ? (
              <DialogDescription>{description}</DialogDescription>
            ) : null}
          </DialogHeader>
        ) : null}
        {children}
        {footer ? <DialogFooter>{footer}</DialogFooter> : null}
      </DialogContent>
    </Dialog>
  );
}
