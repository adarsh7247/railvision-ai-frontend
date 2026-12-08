import { apiClient } from './client';

import {
  ChatMessage,
  SuggestedPrompt,
  SourceDocumentReference,
} from '@/types/assistant';

interface RagApiResponse {
  success?: boolean;
  question?: string;
  answer?: string;
  error?: string;
  sources?: SourceDocumentReference[];
}

// No demo conversation data
export async function getConversation(): Promise<ChatMessage[]> {
  return [];
}

// No hardcoded demo suggestions
export async function getSuggestedPrompts(): Promise<SuggestedPrompt[]> {
  return [];
}

// Send user question to Django RAG backend
export async function sendAssistantMessage(
  prompt: string,
  stationContext?: string
): Promise<ChatMessage> {
  const question = stationContext
    ? `Station context: ${stationContext}\n\nQuestion: ${prompt}`
    : prompt;

  const response = await apiClient<RagApiResponse>(
    '/api/rag/query/',
    {
      method: 'POST',
      body: JSON.stringify({ question }),
    }
  );

  if (!response.answer) {
    throw new Error(
      response.error || 'The backend did not return an answer.'
    );
  }

  return {
    id: `assistant-${Date.now()}`,
    role: 'assistant',
    content: response.answer,
    timestamp: new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    }),
    sources: response.sources || [],
    suggestedActions: [],
  };
}