import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthColors } from './auth-theme';
import { NavBar } from './nav-bar';
import { PhotoAuthLayout } from './photo-auth-layout';
import { Outfit } from '@/constants/home-theme';

interface AuthShellProps {
  backLabel: string;
  title: string;
  subtitle: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** Shows dissolving photos with the title on them, and the form at the bottom. */
  photoHeader?: boolean;
}

export function AuthShell({ photoHeader = false, ...props }: AuthShellProps) {
  if (photoHeader) return <PhotoAuthLayout {...props} />;

  const { backLabel, title, subtitle, children, footer } = props;
  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
          <NavBar backLabel={backLabel} />
          <Text style={styles.title} accessibilityRole="header">{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
          <View style={styles.body}>{children}</View>
          {footer && <View style={styles.footer}>{footer}</View>}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: AuthColors.background },
  fill: { flex: 1 },
  content: { flexGrow: 1, width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 10, paddingBottom: 16 },
  title: { fontFamily: Outfit.semibold, marginTop: 40, fontSize: 33, lineHeight: 39, color: AuthColors.ink },
  subtitle: { fontFamily: Outfit.regular, marginTop: 10, fontSize: 15, lineHeight: 22, color: AuthColors.muted },
  body: { marginTop: 30, gap: 14 },
  footer: { flexGrow: 1, justifyContent: 'flex-end', alignItems: 'center', paddingTop: 28 },
});
