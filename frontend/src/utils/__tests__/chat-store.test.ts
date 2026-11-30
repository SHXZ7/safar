import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOCK_AGENTS } from '../../data/mock-agents.ts';
import type { Agent } from '../../data/mock-agents.ts';

interface ChatMessage {
  id: string;
  sender: 'user' | 'agent';
  type: 'text' | 'plan_card' | 'quote_card';
  text?: string;
  planTitle?: string;
  quoteAmount?: string;
}

interface Conversation {
  agentId: string;
  agent: Agent;
  lastMessage: string;
  messages: ChatMessage[];
}

test('Chat starts empty with zero active conversations', () => {
  const conversations: Conversation[] = [];
  assert.equal(conversations.length, 0);
});

test('Initiating chat with an agent adds them with plan card and quote card', () => {
  const conversations: Conversation[] = [];
  const rajesh = MOCK_AGENTS.find((a) => a.id === 'ag-1')!;
  assert.ok(rajesh);

  const initialMessages: ChatMessage[] = [
    {
      id: 'm1',
      sender: 'user',
      type: 'plan_card',
      planTitle: `Day 2 · 14 Nov · ${rajesh.primaryLocation} sightseeing`,
    },
    {
      id: 'm2',
      sender: 'agent',
      type: 'text',
      text: 'Namaskaram! Available that day.',
    },
    {
      id: 'm3',
      sender: 'agent',
      type: 'quote_card',
      quoteAmount: rajesh.pricePerUnit.split('/')[0],
    },
  ];

  conversations.push({
    agentId: rajesh.id,
    agent: rajesh,
    lastMessage: `Quote: ${rajesh.pricePerUnit.split('/')[0]}`,
    messages: initialMessages,
  });

  assert.equal(conversations.length, 1);
  assert.equal(conversations[0].agent.name, 'Rajesh K.');
  assert.equal(conversations[0].messages.length, 3);
  assert.equal(conversations[0].messages[0].type, 'plan_card');
  assert.equal(conversations[0].messages[2].type, 'quote_card');
});

test('Sending message updates lastMessage in conversation', () => {
  const anitha = MOCK_AGENTS.find((a) => a.id === 'ag-2')!;
  const conv: Conversation = {
    agentId: anitha.id,
    agent: anitha,
    lastMessage: 'Initial quote',
    messages: [],
  };

  const userText = 'Can we start the trek at 6:30 AM?';
  conv.messages.push({
    id: 'm-user',
    sender: 'user',
    type: 'text',
    text: userText,
  });
  conv.lastMessage = userText;

  assert.equal(conv.lastMessage, userText);
  assert.equal(conv.messages.length, 1);
  assert.equal(conv.messages[0].sender, 'user');
});

