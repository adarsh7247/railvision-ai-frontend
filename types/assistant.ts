export type MessageRole = 'user' | 'assistant' | 'system';

export interface SourceDocumentReference {
  source: string;
  title: string;
  category: string;
  source_url: string;
  effective_date: string;
}

export interface AssistantAction {
  label: string;
  href?: string;
  actionType: 'navigate' | 'view_facility' | 'file_complaint' | 'check_platform';
  targetId?: string;
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: string;
  sources?: SourceDocumentReference[];
  suggestedActions?: AssistantAction[];
  isGenerating?: boolean;
}

export interface SuggestedPrompt {
  id: string;
  label: string;
  prompt: string;
  category: 'platform' | 'facility' | 'rules' | 'complaint';
}