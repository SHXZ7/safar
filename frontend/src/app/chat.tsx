import { openVoice } from '@/utils/open-voice';
import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Keyboard,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';

import Animated, { useAnimatedKeyboard, useAnimatedStyle } from 'react-native-reanimated';
import { plainInput } from '@/components/auth/auth-theme';
import { RoundButton, textStyles } from '@/components/home/home-parts';
import { OverlayPanel } from '@/components/home/overlay-panel';
import { FloatingBottomNav, navBarHeight } from '@/components/navigation/floating-bottom-nav';
import { showAlert } from '@/components/ui/app-alert';
import { AppIcon } from '@/components/ui/app-icon';
import { Avatar, Button, ScreenHeader, SheetHeader, surfaces } from '@/components/ui/screen-parts';
import { HomeColors, Outfit, softShadow } from '@/constants/home-theme';
import { MOCK_AGENTS, Agent } from '@/data/mock-agents';
import { useChat } from '@/context/chat-context';

export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ agentId?: string }>();
  const {
    conversations,
    getConversation,
    startOrGetConversation,
    sendMessage,
    acceptQuote,
    counterQuote,
  } = useChat();

  const activeAgentId = params.agentId || null;
  const [inputMessage, setInputMessage] = useState('');
  const [counterOpen, setCounterOpen] = useState(false);
  const [counterRate, setCounterRate] = useState('');
  const scrollViewRef = useRef<React.ElementRef<typeof ScrollView>>(null);

  // Initialize conversation if entering with an agentId
  useEffect(() => {
    if (activeAgentId) {
      const targetAgent = MOCK_AGENTS.find((a) => a.id === activeAgentId);
      if (targetAgent) {
        startOrGetConversation(targetAgent);
      }
    }
  }, [activeAgentId, startOrGetConversation]);

  // Active agent object (if in direct chat)
  const activeAgent: Agent | undefined = activeAgentId
    ? MOCK_AGENTS.find((a) => a.id === activeAgentId)
    : undefined;

  const activeConversation = activeAgentId ? getConversation(activeAgentId) : undefined;

  const handleSendMessage = () => {
    if (!activeAgentId) return;
    const text = inputMessage.trim();
    if (!text) return;

    sendMessage(activeAgentId, text);
    setInputMessage('');

    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  const handleAccept = () => {
    if (!activeAgentId || !activeAgent) return;
    acceptQuote(activeAgentId);
    showAlert(
      'Quote Accepted!',
      `You agreed to ${activeAgent.name}'s rate. Payment can be made via UPI upon trip completion.`
    );
  };

  // Only iPhones have a system pop-up with a text box, so the app asks for the rate itself.
  const handleCounter = () => {
    setCounterRate('₹2,300');
    setCounterOpen(true);
  };

  const closeCounter = () => {
    Keyboard.dismiss();
    setCounterOpen(false);
  };

  const sendCounter = () => {
    const rate = counterRate.trim();
    if (!activeAgentId || !rate) return;
    counterQuote(activeAgentId, rate);
    closeCounter();
  };

  // --- VIEW 1: Direct Chat with a Specific Agent ---
  if (activeAgent && activeConversation) {
    const messages = activeConversation.messages;
    const canSend = !!inputMessage.trim();

    return (
      <View style={surfaces.screen}>
        <SafeAreaView style={surfaces.column} edges={['top', 'left', 'right']}>
          {/* Direct Chat Top Header */}
          <View style={styles.topHeader}>
            <RoundButton icon="back" label="Back to conversations" onPress={() => router.replace('/chat')} />
            <Avatar text={activeAgent.initial} size={46} />
            <View style={styles.headerInfo}>
              <View style={styles.nameBadgeRow}>
                <Text style={styles.agentName} numberOfLines={1}>{activeAgent.name}</Text>
                <AppIcon name="verified" size={17} color={HomeColors.blue} filled />
              </View>
              <View style={styles.agentStatusRow}>
                <View style={styles.statusDot} />
                <Text style={styles.agentStatus}>Verified · replies in ~10 min</Text>
              </View>
            </View>
          </View>

          {/* Message Thread */}
          <ScrollView
            ref={scrollViewRef}
            style={styles.chatScroll}
            contentContainerStyle={styles.chatScrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            // The thread shrinks as the keyboard opens, so the latest message stays in view.
            onLayout={() => scrollViewRef.current?.scrollToEnd({ animated: false })}
            onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}>

            {messages.map((msg) => {
              // 1. Attached Plan Card
              if (msg.type === 'plan_card') {
                return (
                  <View key={msg.id} style={styles.planCard}>
                    <View style={styles.planBadgeRow}>
                      <AppIcon name="attach" size={16} color="#B9C2E0" />
                      <Text style={styles.planBadgeText}>Plan attached</Text>
                    </View>
                    <Text style={styles.planTitle}>{msg.planTitle}</Text>
                    <Text style={styles.planSubtitle}>{msg.planSubtitle}</Text>
                    <Text style={styles.planTimestamp}>{msg.timestamp}</Text>
                  </View>
                );
              }

              // 2. Quote Card from Guide
              if (msg.type === 'quote_card') {
                return (
                  <View key={msg.id} style={styles.quoteCard}>
                    <Text style={textStyles.eyebrow}>QUOTE</Text>
                    <Text style={styles.quoteAmount}>{msg.quoteAmount}</Text>
                    <Text style={styles.quoteTerms}>{msg.quoteTerms}</Text>

                    <View style={styles.quoteActionsRow}>
                      <Button
                        label={activeConversation.quoteAccepted ? '✓ Accepted' : 'Accept · Pay UPI'}
                        onPress={handleAccept}
                        disabled={activeConversation.quoteAccepted}
                        style={styles.quoteButton}
                      />
                      <Button tone="soft" label="Counter" onPress={handleCounter} style={styles.quoteButton} />
                    </View>
                    <Text style={styles.quoteTimestamp}>{msg.timestamp}</Text>
                  </View>
                );
              }

              // 3. Regular Text Bubbles
              const isUser = msg.sender === 'user';
              return (
                <View
                  key={msg.id}
                  style={[styles.messageItem, isUser ? styles.messageItemUser : styles.messageItemAgent]}>
                  <View style={[styles.textBubble, isUser ? styles.userBubble : styles.agentBubble]}>
                    <Text style={[styles.messageText, isUser && styles.userMessageText]}>
                      {msg.text}
                    </Text>
                  </View>
                  <Text style={styles.messageTime}>{msg.timestamp}</Text>
                </View>
              );
            })}
          </ScrollView>

          {/* Bottom Input Pill */}
          <View style={[styles.inputContainer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <View style={styles.inputPill}>
              <Pressable
                style={styles.micButton}
                onPress={openVoice}
                accessibilityRole="button"
                accessibilityLabel="Voice message">
                <AppIcon name="mic" size={22} color={HomeColors.ink} />
              </Pressable>

              <TextInput
                style={[styles.textInput, plainInput]}
                value={inputMessage}
                onChangeText={setInputMessage}
                placeholder="Message..."
                placeholderTextColor={HomeColors.placeholder}
                onSubmitEditing={handleSendMessage}
                returnKeyType="send"
                accessibilityLabel="Message"
              />

              <Pressable
                style={[styles.sendButton, !canSend && styles.sendButtonDisabled]}
                onPress={handleSendMessage}
                disabled={!canSend}
                accessibilityRole="button"
                accessibilityLabel="Send message">
                <AppIcon name="send" size={20} color="#FFFFFF" filled />
              </Pressable>
            </View>
          </View>
          <KeyboardSpace bottomInset={insets.bottom} />
        </SafeAreaView>

        <OverlayPanel visible={counterOpen} onClose={closeCounter} side="bottom" closeLabel="Dismiss counter offer" followKeyboard>
          <SheetHeader title="Counter Offer" onClose={closeCounter} closeLabel="Close counter offer" />
          <Text style={textStyles.muted}>Propose a counter rate for {activeAgent.name}:</Text>
          <TextInput
            autoFocus
            selectTextOnFocus
            style={[styles.counterInput, plainInput]}
            value={counterRate}
            onChangeText={setCounterRate}
            onSubmitEditing={sendCounter}
            returnKeyType="send"
            maxLength={30}
            accessibilityLabel="Counter rate"
          />
          <View style={styles.counterActions}>
            <Button label="Send Counter" onPress={sendCounter} disabled={!counterRate.trim()} />
            <Button tone="plain" label="Cancel" onPress={closeCounter} />
          </View>
        </OverlayPanel>
      </View>
    );
  }

  // --- VIEW 2: Chatted People List (Default when clicking chat icon) ---
  return (
    <View style={surfaces.screen}>
      <SafeAreaView style={surfaces.column} edges={['top', 'left', 'right']}>
        <ScreenHeader
          eyebrow="YOUR TRAVEL CONNECTIONS"
          title="Messages"
          subtitle="Plans, quotes and trip details with your local experts."
          right={conversations.length > 0 && (
            <Text style={styles.countPill}>
              {conversations.length} {conversations.length === 1 ? 'Chat' : 'Chats'}
            </Text>
          )}
        />

        <ScrollView
          style={styles.chatScroll}
          contentContainerStyle={[styles.listContent, { paddingBottom: navBarHeight(insets.bottom) + 24 }]}
          showsVerticalScrollIndicator={false}>

          {conversations.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={styles.emptyIconCircle}>
                <AppIcon name="chat" size={32} color={HomeColors.blue} />
              </View>
              <Text style={styles.emptyTitle}>No conversations yet</Text>
              <Text style={styles.emptySubtitle}>
                Your plans and questions can live here. Find a local guide or driver to start a conversation.
              </Text>
              <Button tone="dark" label="Explore local experts" onPress={() => router.replace('/agents')} />
            </View>
          ) : (
            conversations.map((c) => (
              <Pressable
                key={c.agentId}
                style={({ pressed }) => [styles.conversationRow, pressed && styles.pressed]}
                onPress={() => router.push(`/chat?agentId=${c.agentId}`)}
                accessibilityRole="button"
                accessibilityLabel={`Open chat with ${c.agent.name}`}>
                <Avatar text={c.agent.initial} />

                <View style={styles.convInfoCol}>
                  <View style={styles.convTopLine}>
                    <View style={[styles.nameBadgeRow, styles.convNameRow]}>
                      <Text style={styles.agentName} numberOfLines={1}>{c.agent.name}</Text>
                      <AppIcon name="verified" size={16} color={HomeColors.blue} filled />
                    </View>
                    <Text style={styles.convTime}>{c.lastMessageTime}</Text>
                  </View>

                  <Text style={styles.convRoleText} numberOfLines={1}>{c.agent.roleTitle} · {c.agent.primaryLocation}</Text>
                  <Text style={styles.convLastMessage} numberOfLines={1}>
                    {c.lastMessage}
                  </Text>
                </View>

                <AppIcon name="chevron" size={20} color={HomeColors.muted} />
              </Pressable>
            ))
          )}
        </ScrollView>
      </SafeAreaView>
      <FloatingBottomNav activeTab="chat" bottomInset={insets.bottom} />
    </View>
  );
}

/** Holds the message box above the keyboard, following it frame by frame. */
function KeyboardSpace({ bottomInset }: { bottomInset: number }) {
  const keyboard = useAnimatedKeyboard({ isStatusBarTranslucentAndroid: true, isNavigationBarTranslucentAndroid: true });
  // The message box already clears the home indicator, so that much of the keyboard is covered.
  const space = useAnimatedStyle(() => ({ height: Math.max(0, keyboard.height.value - bottomInset) }));
  return <Animated.View style={space} />;
}

const styles = StyleSheet.create({
  countPill: { overflow: 'hidden', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, backgroundColor: HomeColors.blueTint, fontFamily: Outfit.semibold, fontSize: 12, color: HomeColors.blue },
  listContent: { paddingHorizontal: 24, paddingTop: 14, gap: 12 },
  emptyState: { ...surfaces.card, alignItems: 'center', paddingHorizontal: 24, paddingVertical: 30, marginTop: 8 },
  emptyIconCircle: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: HomeColors.blueTint, marginBottom: 16 },
  emptyTitle: { fontFamily: Outfit.semibold, fontSize: 20, lineHeight: 26, color: HomeColors.ink, marginBottom: 8 },
  emptySubtitle: { fontFamily: Outfit.regular, fontSize: 14, lineHeight: 21, color: HomeColors.muted, textAlign: 'center', marginBottom: 20 },
  conversationRow: { ...surfaces.card, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  pressed: { opacity: 0.8 },
  convInfoCol: { flex: 1, minWidth: 0 },
  convTopLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  convNameRow: { flex: 1, minWidth: 0 },
  convTime: { fontFamily: Outfit.regular, fontSize: 11.5, color: HomeColors.muted },
  convRoleText: { fontFamily: Outfit.regular, fontSize: 12.5, color: HomeColors.muted, marginTop: 2 },
  convLastMessage: { fontFamily: Outfit.medium, fontSize: 13.5, color: HomeColors.ink, marginTop: 4 },
  topHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: HomeColors.line },
  headerInfo: { flex: 1, minWidth: 0 },
  nameBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  agentName: { flexShrink: 1, fontFamily: Outfit.semibold, fontSize: 16, color: HomeColors.ink },
  agentStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: HomeColors.success },
  agentStatus: { fontFamily: Outfit.regular, fontSize: 12, color: HomeColors.muted },
  chatScroll: { flex: 1 },
  chatScrollContent: { paddingHorizontal: 20, paddingVertical: 20, gap: 14 },
  planCard: { alignSelf: 'flex-end', width: '84%', padding: 18, borderRadius: 24, borderBottomRightRadius: 8, backgroundColor: HomeColors.ink },
  planBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  planBadgeText: { fontFamily: Outfit.medium, fontSize: 12, color: '#B9C2E0' },
  planTitle: { fontFamily: Outfit.semibold, fontSize: 16, lineHeight: 21, color: '#FFFFFF', marginBottom: 4 },
  planSubtitle: { fontFamily: Outfit.regular, fontSize: 13, lineHeight: 18, color: '#D5DAEC' },
  planTimestamp: { fontFamily: Outfit.regular, fontSize: 10.5, color: '#B9C2E0', textAlign: 'right', marginTop: 10 },
  quoteCard: { ...surfaces.card, alignSelf: 'flex-start', width: '86%', padding: 18, borderBottomLeftRadius: 8 },
  quoteAmount: { fontFamily: Outfit.bold, fontSize: 30, lineHeight: 38, color: HomeColors.ink, marginTop: 4 },
  quoteTerms: { fontFamily: Outfit.regular, fontSize: 13, lineHeight: 18, color: HomeColors.muted, marginBottom: 14 },
  quoteActionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quoteButton: { flexGrow: 1, minHeight: 46, paddingHorizontal: 14 },
  quoteTimestamp: { fontFamily: Outfit.regular, fontSize: 10.5, color: HomeColors.muted, textAlign: 'right', marginTop: 10 },
  messageItem: { width: '100%', gap: 4 },
  messageItemUser: { alignItems: 'flex-end' },
  messageItemAgent: { alignItems: 'flex-start' },
  textBubble: { maxWidth: '82%', paddingHorizontal: 16, paddingVertical: 11, borderRadius: 22 },
  userBubble: { backgroundColor: HomeColors.blue, borderBottomRightRadius: 8 },
  agentBubble: { ...surfaces.card, borderRadius: 22, borderBottomLeftRadius: 8 },
  messageText: { fontFamily: Outfit.regular, fontSize: 15, lineHeight: 21, color: HomeColors.ink },
  userMessageText: { color: '#FFFFFF' },
  messageTime: { fontFamily: Outfit.regular, fontSize: 10.5, color: HomeColors.muted, paddingHorizontal: 6 },
  inputContainer: { paddingHorizontal: 18, paddingTop: 10 },
  inputPill: { flexDirection: 'row', alignItems: 'center', minHeight: 58, paddingHorizontal: 7, borderRadius: 30, backgroundColor: HomeColors.surface, ...softShadow },
  micButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: HomeColors.background },
  textInput: { flex: 1, minWidth: 0, minHeight: 44, paddingHorizontal: 12, paddingVertical: 0, fontFamily: Outfit.regular, fontSize: 16, color: HomeColors.ink },
  sendButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: HomeColors.ink },
  sendButtonDisabled: { opacity: 0.35 },
  counterInput: { minHeight: 56, marginTop: 14, paddingHorizontal: 20, borderRadius: 28, borderWidth: 1, borderColor: HomeColors.line, backgroundColor: HomeColors.surface, fontFamily: Outfit.semibold, fontSize: 20, color: HomeColors.ink },
  counterActions: { gap: 10, marginTop: 16 },
});
