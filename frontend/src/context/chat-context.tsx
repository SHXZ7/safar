import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { Agent } from '@/data/mock-agents';

export interface ChatMessage {
  id: string;
  sender: 'user' | 'agent';
  type: 'text' | 'plan_card' | 'quote_card';
  text?: string;
  planTitle?: string;
  planSubtitle?: string;
  quoteAmount?: string;
  quoteTerms?: string;
  timestamp: string;
}

export interface ChatConversation {
  agentId: string;
  agent: Agent;
  lastMessage: string;
  lastMessageTime: string;
  quoteAccepted?: boolean;
  messages: ChatMessage[];
}

interface ChatContextType {
  conversations: ChatConversation[];
  getConversation: (agentId: string) => ChatConversation | undefined;
  startOrGetConversation: (agent: Agent) => ChatConversation;
  sendMessage: (agentId: string, text: string) => void;
  acceptQuote: (agentId: string) => void;
  counterQuote: (agentId: string, counterRate: string) => void;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

function buildInitialMessagesForAgent(agent: Agent): ChatMessage[] {
  const quoteAmt = agent.pricePerUnit.includes('/')
    ? agent.pricePerUnit.split('/')[0]
    : agent.pricePerUnit;

  return [
    {
      id: `m-init-1-${agent.id}`,
      sender: 'user',
      type: 'plan_card',
      planTitle: `Day 2 · 14 Nov · ${agent.primaryLocation} sightseeing`,
      planSubtitle: '2 people · Local viewpoints, nature & trails',
      timestamp: '9:41 AM',
    },
    {
      id: `m-init-2-${agent.id}`,
      sender: 'agent',
      type: 'text',
      text: `Namaskaram! Available that day. Can start 8 AM from your stay in ${agent.primaryLocation}.`,
      timestamp: '9:42 AM',
    },
    {
      id: `m-init-3-${agent.id}`,
      sender: 'agent',
      type: 'quote_card',
      quoteAmount: quoteAmt,
      quoteTerms: 'Full day · fuel incl. · parking extra',
      timestamp: '9:43 AM',
    },
  ];
}

export function ChatProvider({ children }: { children: ReactNode }) {
  // Starts EMPTY: only shows people the user actually chatted with or messaged!
  const [conversations, setConversations] = useState<ChatConversation[]>([]);

  const getConversation = useCallback(
    (agentId: string): ChatConversation | undefined => {
      return conversations.find((c) => c.agentId === agentId);
    },
    [conversations]
  );

  const startOrGetConversation = useCallback((agent: Agent): ChatConversation => {
    let result: ChatConversation | undefined;
    setConversations((prev) => {
      const existing = prev.find((c) => c.agentId === agent.id);
      if (existing) {
        result = existing;
        return prev;
      }
      const initMsgs = buildInitialMessagesForAgent(agent);
      const newConv: ChatConversation = {
        agentId: agent.id,
        agent,
        lastMessage: `Quote: ${agent.pricePerUnit.split('/')[0]} (Full day)`,
        lastMessageTime: 'Just now',
        quoteAccepted: false,
        messages: initMsgs,
      };
      result = newConv;
      return [newConv, ...prev];
    });
    return (
      result || {
        agentId: agent.id,
        agent,
        lastMessage: `Quote: ${agent.pricePerUnit.split('/')[0]} (Full day)`,
        lastMessageTime: 'Just now',
        quoteAccepted: false,
        messages: buildInitialMessagesForAgent(agent),
      }
    );
  }, []);

  const sendMessage = useCallback((agentId: string, text: string) => {
    const cleanText = text.trim();
    if (!cleanText) return;

    const userMsg: ChatMessage = {
      id: `msg-user-${Date.now()}`,
      sender: 'user',
      type: 'text',
      text: cleanText,
      timestamp: 'Just now',
    };

    setConversations((prev) =>
      prev.map((c) => {
        if (c.agentId !== agentId) return c;
        return {
          ...c,
          lastMessage: cleanText,
          lastMessageTime: 'Just now',
          messages: [...c.messages, userMsg],
        };
      })
    );

    // Simulate realistic guide reply
    setTimeout(() => {
      const replies = [
        'Sounds great! I will be ready and pick you up on time.',
        'Noted! I will customize the stops based on your preferences.',
        'Perfect, looking forward to showing you the best local spots!',
      ];
      const replyText = replies[Math.floor(Math.random() * replies.length)];
      const agentReply: ChatMessage = {
        id: `msg-agent-${Date.now()}`,
        sender: 'agent',
        type: 'text',
        text: replyText,
        timestamp: 'Just now',
      };

      setConversations((prev) =>
        prev.map((c) => {
          if (c.agentId !== agentId) return c;
          return {
            ...c,
            lastMessage: replyText,
            lastMessageTime: 'Just now',
            messages: [...c.messages, agentReply],
          };
        })
      );
    }, 1200);
  }, []);

  const acceptQuote = useCallback((agentId: string) => {
    const userConfirm: ChatMessage = {
      id: `msg-accept-${Date.now()}`,
      sender: 'user',
      type: 'text',
      text: '✓ I accept your quote. Looking forward to the trip!',
      timestamp: 'Just now',
    };

    setConversations((prev) =>
      prev.map((c) => {
        if (c.agentId !== agentId) return c;
        return {
          ...c,
          quoteAccepted: true,
          lastMessage: '✓ Quote Accepted',
          lastMessageTime: 'Just now',
          messages: [...c.messages, userConfirm],
        };
      })
    );
  }, []);

  const counterQuote = useCallback((agentId: string, counterRate: string) => {
    const counterMsg: ChatMessage = {
      id: `msg-counter-${Date.now()}`,
      sender: 'user',
      type: 'text',
      text: `Would you be open to doing ${counterRate} for the full day?`,
      timestamp: 'Just now',
    };

    setConversations((prev) =>
      prev.map((c) => {
        if (c.agentId !== agentId) return c;
        return {
          ...c,
          lastMessage: `Counter offer: ${counterRate}`,
          lastMessageTime: 'Just now',
          messages: [...c.messages, counterMsg],
        };
      })
    );
  }, []);

  return (
    <ChatContext.Provider
      value={{
        conversations,
        getConversation,
        startOrGetConversation,
        sendMessage,
        acceptQuote,
        counterQuote,
      }}>
      {children}
    </ChatContext.Provider>
  );
}

export function useChat(): ChatContextType {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return context;
}

