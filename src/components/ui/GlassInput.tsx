import React, { useState } from "react";
import {
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { colors } from "@/theme/colors";

export interface GlassInputProps extends TextInputProps {
  label?: string;
  hint?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightSlot?: React.ReactNode;
  className?: string;
  containerClassName?: string;
  containerStyle?: StyleProp<ViewStyle>;
}

export function GlassInput({
  label,
  hint,
  error,
  leftIcon,
  rightSlot,
  className = "",
  containerClassName = "",
  containerStyle,
  style,
  onFocus,
  onBlur,
  ...rest
}: GlassInputProps) {
  const [focused, setFocused] = useState(false);

  const borderClass = error
    ? "border-danger/[0.36]"
    : focused
      ? "border-accentSoft/[0.42]"
      : "border-surface/[0.14]";

  return (
    <View className={`gap-1.5 ${containerClassName}`} style={containerStyle}>
      {label ? (
        <Text className="text-[13px] font-medium text-surface/[0.68]">
          {label}
        </Text>
      ) : null}

      <View
        className={[
          "min-h-[48px] flex-row bg-surface/[0.07] border rounded-[14px] px-3",
          rest.multiline ? "items-start py-2" : "items-center",
          borderClass,
        ].join(" ")}
      >
        {leftIcon ? <View className="mr-2">{leftIcon}</View> : null}
        <TextInput
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.accentSoft}
          cursorColor={colors.accentSoft}
          accessibilityLabel={rest.accessibilityLabel ?? label}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          className={[
            "flex-1 text-surface text-[15px] py-2",
            rest.multiline ? "min-h-[84px]" : "",
            className,
          ]
            .filter(Boolean)
            .join(" ")}
          style={[
            rest.multiline ? { textAlignVertical: "top" } : undefined,
            style,
          ]}
          {...rest}
        />
        {rightSlot ? <View className="ml-2">{rightSlot}</View> : null}
      </View>

      {error ? (
        <Text
          className="text-danger text-[12px] font-medium"
          accessibilityRole="alert"
        >
          {error}
        </Text>
      ) : hint ? (
        <Text className="text-surface/[0.48] text-[12px]">{hint}</Text>
      ) : null}
    </View>
  );
}
