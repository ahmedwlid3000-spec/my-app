import React from "react";
import {
  TouchableOpacity,
  Text,
  ActivityIndicator,
  StyleSheet,
  TouchableOpacityProps,
} from "react-native";
import { colors } from "../theme";

interface AccessibleButtonProps extends TouchableOpacityProps {
  label: string;
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "secondary";
  accessibilityHint?: string;
}

/**
 * Component: زر مع دعم الوصول
 * Accessible button component with loading state
 */
export const AccessibleButton = React.forwardRef<
  TouchableOpacity,
  AccessibleButtonProps
>(
  (
    {
      label,
      loading = false,
      disabled = false,
      variant = "primary",
      style,
      onPress,
      accessibilityHint,
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || loading;

    return (
      <TouchableOpacity
        ref={ref}
        style={[
          styles.button,
          variant === "primary" ? styles.buttonPrimary : styles.buttonSecondary,
          isDisabled && styles.buttonDisabled,
          style,
        ]}
        onPress={isDisabled ? undefined : onPress}
        disabled={isDisabled}
        accessible={true}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled: isDisabled, busy: loading }}
        {...props}
      >
        {loading ? (
          <ActivityIndicator color={variant === "primary" ? "#fff" : colors.primary} size="small" />
        ) : (
          <Text
            style={[
              styles.buttonText,
              variant === "primary"
                ? styles.buttonTextPrimary
                : styles.buttonTextSecondary,
            ]}
          >
            {label}
          </Text>
        )}
      </TouchableOpacity>
    );
  }
);

AccessibleButton.displayName = "AccessibleButton";

const styles = StyleSheet.create({
  button: {
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },
  buttonPrimary: {
    backgroundColor: colors.action,
  },
  buttonSecondary: {
    backgroundColor: "transparent",
    borderWidth: 2,
    borderColor: colors.silver,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    fontSize: 17,
    fontWeight: "800",
  },
  buttonTextPrimary: {
    color: "#fff",
  },
  buttonTextSecondary: {
    color: colors.primary,
  },
});
