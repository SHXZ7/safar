import '@/global.css';
import { useFonts } from 'expo-font';
import { Outfit_400Regular } from '@expo-google-fonts/outfit/400Regular';
import { Outfit_500Medium } from '@expo-google-fonts/outfit/500Medium';
import { Outfit_600SemiBold } from '@expo-google-fonts/outfit/600SemiBold';
import { Outfit_700Bold } from '@expo-google-fonts/outfit/700Bold';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { AlertHost } from '@/components/ui/app-alert';
import { HomeColors } from '@/constants/home-theme';
import { AuthProvider } from '@/context/auth-context';
import { useAuth } from '@/context/auth-state';
import { ChatProvider } from '@/context/chat-context';
import { PlanMapProvider } from '@/context/plan-map-context';

SplashScreen.preventAutoHideAsync();

function AppNavigation() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const reduceMotion = useReducedMotion();
  const tabTransition = {
    animation: reduceMotion ? 'none' as const : 'fade' as const,
    animationDuration: 180,
    animationTypeForReplace: 'push' as const,
    gestureEnabled: false,
  };
  // Sign-in screens dissolve over the welcome photo instead of sliding across it.
  const authTransition = {
    animation: reduceMotion ? 'none' as const : 'fade' as const,
    animationDuration: 280,
  };
  const [fontsLoaded, fontError] = useFonts({ Outfit_400Regular, Outfit_500Medium, Outfit_600SemiBold, Outfit_700Bold });
  // A font that fails to load must not keep the app on the splash screen.
  const isReady = !isLoading && (fontsLoaded || !!fontError);
  useEffect(() => {
    if (isReady) SplashScreen.hideAsync().catch(() => {});
  }, [isReady]);

  if (!isReady) return null;

  return (
      <ChatProvider key={user?.id || 'guest'}>
        <PlanMapProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: HomeColors.background } }}>
          <Stack.Protected guard={!isAuthenticated} redirectTo="/explore">
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="auth" options={authTransition} />
          <Stack.Screen name="otp" options={authTransition} />
          <Stack.Screen name="email-otp" options={authTransition} />
          </Stack.Protected>
          <Stack.Protected guard={isAuthenticated} redirectTo="/">
          <Stack.Screen name="explore" options={tabTransition} />
          <Stack.Screen name="setup" options={{ ...authTransition, gestureEnabled: false }} />
          <Stack.Screen name="voice" options={{ headerShown: false, animation: 'none', presentation: 'transparentModal', contentStyle: { backgroundColor: 'transparent' } }} />
          <Stack.Screen name="trips" options={tabTransition} />
          <Stack.Screen name="plan-map" options={{ presentation: 'modal', headerShown: false }} />
          <Stack.Screen name="agents" options={tabTransition} />
          <Stack.Screen name="chat" options={tabTransition} />
          <Stack.Screen name="profile" options={tabTransition} />
          </Stack.Protected>
        </Stack>
        </PlanMapProvider>
      </ChatProvider>
  );
}

export default function RootLayout() {
  return <AuthProvider><AppNavigation /><AlertHost /></AuthProvider>;
}
