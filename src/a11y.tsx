import React from 'react';
import { AccessibilityInfo, Platform, StyleSheet, Text, View } from 'react-native';

/**
 * iOS has no live regions, so spoken feedback goes through VoiceOver announcements.
 * Android uses the polite live region on LiveMessage instead (an extra announcement
 * there would be read twice).
 */
export function announce(message: string) {
  if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
}

/** Always-mounted polite live region so TalkBack reads text when it appears. */
export function LiveMessage({ text, tone = 'error' }: { text: string | null; tone?: 'error' | 'success' }) {
  return (
    <View accessibilityLiveRegion="polite">
      {text ? (
        <Text accessibilityRole="alert" style={tone === 'error' ? styles.error : styles.success}>
          {text}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  error: { color: '#b00020', fontSize: 15, fontWeight: '600' },
  success: { color: '#1b7f3b', fontSize: 16, fontWeight: '700' },
});
