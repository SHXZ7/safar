import React, { useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View, type TextInputProps, type TextStyle } from 'react-native';
import { codeSlots, sanitizeCode } from '@/utils/code-input';
import { AuthColors, plainInput } from './auth-theme';
import { Outfit } from '@/constants/home-theme';

// The real input stays on top so taps, paste and one-time-code autofill work, but draws nothing.
const invisibleSelection = Platform.OS === 'web' ? ({ userSelect: 'none' } as TextStyle) : undefined;

interface CodeInputProps extends Omit<TextInputProps, 'value' | 'onChangeText' | 'maxLength'> {
  value: string;
  onChangeCode: (code: string) => void;
  minLength: number;
  maxLength: number;
  hasError?: boolean;
  inputRef?: React.Ref<React.ComponentRef<typeof TextInput>>;
}

export function CodeInput({ value, onChangeCode, minLength, maxLength, hasError, inputRef, onFocus, onBlur, ...props }: CodeInputProps) {
  const [focused, setFocused] = useState(false);
  const slots = codeSlots(value.length, minLength, maxLength);
  return (
    <View style={styles.container}>
      <View style={[styles.row, slots > 6 && styles.rowTight]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
        {Array.from({ length: slots }, (_, index) => {
          const digit = value[index];
          const current = focused && index === value.length;
          return (
            <View
              key={index}
              style={[styles.box, !!digit && styles.boxFilled, current && styles.boxCurrent, hasError && styles.boxError]}>
              {digit ? <Text style={styles.digit} maxFontSizeMultiplier={1.2}>{digit}</Text>
                : current ? <View style={styles.caret} /> : null}
            </View>
          );
        })}
      </View>
      <TextInput
        {...props}
        ref={inputRef}
        style={[styles.input, plainInput, invisibleSelection]}
        value={value}
        onChangeText={text => onChangeCode(sanitizeCode(text, maxLength))}
        onFocus={event => { setFocused(true); onFocus?.(event); }}
        onBlur={event => { setFocused(false); onBlur?.(event); }}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        maxLength={maxLength}
        selectionColor="transparent"
        underlineColorAndroid="transparent"
        caretHidden
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%' },
  row: { flexDirection: 'row', gap: 9 },
  rowTight: { gap: 6 },
  box: {
    flex: 1,
    height: 62,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: AuthColors.line,
    backgroundColor: AuthColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxFilled: { borderColor: '#A9D0F0', backgroundColor: AuthColors.tint },
  boxCurrent: { borderColor: AuthColors.accent, borderWidth: 2 },
  boxError: { borderColor: AuthColors.error },
  digit: { fontFamily: Outfit.semibold, fontSize: 24, color: AuthColors.ink },
  caret: { width: 2, height: 24, borderRadius: 1, backgroundColor: AuthColors.accent },
  input: { ...StyleSheet.absoluteFill, color: 'transparent', backgroundColor: 'transparent', fontSize: 16, padding: 0 },
});
