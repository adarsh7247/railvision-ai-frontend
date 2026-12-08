'use client';

import * as React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

import { ChatMessage } from '@/types/assistant';
import {
  Bot,
  User,
  ThumbsUp,
  ThumbsDown,
  Copy,
  Check,
  Volume2,
  Sparkles,
  FileText,
  ExternalLink,
  CalendarDays,
} from 'lucide-react';

import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface MessageBubbleProps {
  message: ChatMessage;
  onSelectSuggestion?: (suggestion: string) => void;
}

export function MessageBubble({
  message,
  onSelectSuggestion,
}: MessageBubbleProps) {
  const { toast } = useToast();

  const isUser = message.role === 'user';

  const [copied, setCopied] = React.useState(false);
  const [feedback, setFeedback] = React.useState<
    'like' | 'dislike' | null
  >(null);

  const [isPlaying, setIsPlaying] = React.useState(false);

  // Copy response
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);

      setCopied(true);

      setTimeout(() => setCopied(false), 2000);

      toast({
        title: 'Copied to Clipboard',
        description: 'Response text ready to paste.',
        type: 'success',
      });
    } catch {
      toast({
        title: 'Copy Failed',
        description: 'Unable to copy the response.',
        type: 'error',
      });
    }
  };

  // Feedback
  const handleFeedback = (type: 'like' | 'dislike') => {
    setFeedback(type);

    toast({
      title: 'Feedback Received',
      description:
        type === 'like'
          ? 'Thank you for your rating.'
          : 'Feedback noted for model alignment.',
      type: 'info',
    });
  };

  // Text to speech
  const handleSpeak = () => {
    if (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window
    ) {
      if (isPlaying) {
        window.speechSynthesis.cancel();
        setIsPlaying(false);
        return;
      }

      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(
        message.content
      );

      utterance.rate = 1.0;

      utterance.onend = () => setIsPlaying(false);
      utterance.onerror = () => setIsPlaying(false);

      setIsPlaying(true);

      window.speechSynthesis.speak(utterance);
    } else {
      toast({
        title: 'Voice Speech Notice',
        description:
          'Text-to-speech is not supported in this browser.',
        type: 'info',
      });
    }
  };

  return (
    <div
      className={cn(
        'flex w-full max-w-3xl gap-3',
        isUser ? 'ml-auto flex-row-reverse' : 'mr-auto'
      )}
    >
      
      {/* Avatar */}
      <div
        className={cn(
          'mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
          isUser
            ? 'bg-slate-700 text-white'
            : 'bg-[#0B2545] text-white shadow-sm dark:bg-blue-600'
        )}
      >
        {isUser ? (
          <User className="h-4 w-4" />
        ) : (
          <Bot className="h-4 w-4" />
        )}
      </div>

      {/* Message Body */}
      <div className="min-w-0 flex-1 space-y-2">
        <div
          className={cn(
            'min-w-0 rounded-2xl p-4 text-[13px] leading-7',
            isUser
              ? 'rounded-tr-sm bg-[#0B2545] text-white'
              : 'rounded-tl-sm border border-slate-200/90 bg-white text-slate-800 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
          )}
        >
          {/* Assistant Header */}
          {!isUser && (
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5 text-[10px] text-slate-400 dark:border-slate-800">
              <span className="flex items-center gap-1.5 font-semibold text-blue-600 dark:text-blue-400">
                <Sparkles className="h-3.5 w-3.5" />
                Multi-Agent RAG Grounded
              </span>

              <span className="shrink-0">
                {message.timestamp}
              </span>
            </div>
          )}

          {/* User Message */}
          {isUser ? (
            <div className="whitespace-pre-wrap break-words text-[13px] leading-6">
              {message.content}
            </div>
          ) : (
            /* Formatted AI Answer */
            <div
              className={cn(
                'min-w-0 break-words text-[13px] leading-7',
                '[&_p]:my-2.5',
                '[&_p:first-child]:mt-0',
                '[&_p:last-child]:mb-0',
                '[&_h1]:mb-3 [&_h1]:mt-5 [&_h1]:text-lg [&_h1]:font-bold',
                '[&_h2]:mb-2.5 [&_h2]:mt-5 [&_h2]:text-base [&_h2]:font-bold',
                '[&_h3]:mb-2 [&_h3]:mt-4 [&_h3]:text-sm [&_h3]:font-bold',
                '[&_h1]:text-slate-900 [&_h2]:text-slate-900 [&_h3]:text-slate-900',
                'dark:[&_h1]:text-white dark:[&_h2]:text-white dark:[&_h3]:text-white',
                '[&_strong]:font-semibold [&_strong]:text-slate-900',
                'dark:[&_strong]:text-white',
                '[&_ul]:my-3 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5',
                '[&_ol]:my-3 [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-5',
                '[&_li]:pl-1',
                '[&_blockquote]:my-3 [&_blockquote]:border-l-4 [&_blockquote]:border-blue-400 [&_blockquote]:bg-blue-50/70 [&_blockquote]:px-3 [&_blockquote]:py-2',
                'dark:[&_blockquote]:bg-blue-950/30',
                '[&_hr]:my-4 [&_hr]:border-slate-200 dark:[&_hr]:border-slate-700',
                '[&_code]:rounded [&_code]:bg-slate-100 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[11px] [&_code]:text-blue-700',
                'dark:[&_code]:bg-slate-800 dark:[&_code]:text-blue-300',
                '[&_pre]:my-3 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-slate-900 [&_pre]:p-3 [&_pre]:text-xs [&_pre]:text-slate-100',
                '[&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-slate-100',
                '[&_a]:font-medium [&_a]:text-blue-600 [&_a]:underline-offset-2 hover:[&_a]:underline',
                'dark:[&_a]:text-blue-400'
              )}
            >
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  table: ({ children }) => (
                    <div className="my-4 w-full overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                      <table className="w-full min-w-[320px] border-collapse text-left text-xs">
                        {children}
                      </table>
                    </div>
                  ),

                  thead: ({ children }) => (
                    <thead className="bg-slate-100 dark:bg-slate-800">
                      {children}
                    </thead>
                  ),

                  th: ({ children }) => (
                    <th className="border-b border-r border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-800 last:border-r-0 dark:border-slate-700 dark:text-slate-100">
                      {children}
                    </th>
                  ),

                  td: ({ children }) => (
                    <td className="border-b border-r border-slate-200 px-3 py-2.5 text-xs last:border-r-0 dark:border-slate-700">
                      {children}
                    </td>
                  ),

                  a: ({ children, href }) => (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline dark:text-blue-400"
                    >
                      {children}
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  ),

                  pre: ({ children }) => (
                    <pre className="my-3 overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">
                      {children}
                    </pre>
                  ),
                }}
              >
                {message.content}
              </ReactMarkdown>
            </div>
          )}

          {/* Sources & References */}
          {!isUser &&
            message.sources &&
            message.sources.length > 0 && (
              <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-700">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                    <FileText className="h-4 w-4" />
                    Sources & References
                  </p>

                  <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                    {message.sources.length} Sources
                  </span>
                </div>

                <div className="space-y-2">
                  {message.sources.map((source, idx) => (
                    <div
                      key={`${source.source}-${idx}`}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3 transition hover:border-blue-300 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-blue-700"
                    >
                      <div className="flex items-start gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400">
                          <FileText className="h-4 w-4" />
                        </div>

                        <div className="min-w-0 flex-1">
                          {/* Document Title */}
                          <p className="break-words text-xs font-semibold text-slate-800 dark:text-slate-100">
                            {source.title || source.source}
                          </p>

                          {/* Category */}
                          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                            Category: {source.category || 'General'}
                          </p>

                          {/* File Path */}
                          <p className="mt-1 break-all text-[10px] text-slate-400">
                            File: {source.source}
                          </p>

                          {/* Effective Date */}
                          <div className="mt-2 flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                            <CalendarDays className="h-3 w-3 shrink-0" />

                            <span>
                              Effective Date:{' '}
                              {source.effective_date &&
                              source.effective_date !== 'unknown'
                                ? source.effective_date
                                : 'Not specified'}
                            </span>
                          </div>

                          {/* External Reference */}
                          {source.source_url && (
                            <a
                              href={source.source_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline dark:text-blue-400"
                            >
                              View Reference
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
        </div>

        {/* Action Toolbar */}
        {!isUser && (
          <div className="flex items-center gap-2 px-1 text-xs text-slate-400">
            {/* Listen */}
            <button
              onClick={handleSpeak}
              className={cn(
                'rounded p-1.5 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200',
                isPlaying && 'font-semibold text-blue-600'
              )}
              title="Listen to response"
              aria-label="Listen to response"
            >
              <Volume2 className="h-3.5 w-3.5" />
            </button>

            {/* Copy */}
            <button
              onClick={handleCopy}
              className="rounded p-1.5 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              title="Copy response"
              aria-label="Copy response"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>

            {/* Like */}
            <button
              onClick={() => handleFeedback('like')}
              className={cn(
                'rounded p-1.5 transition-colors hover:bg-emerald-50 hover:text-emerald-600 dark:hover:bg-emerald-950/30',
                feedback === 'like' && 'font-semibold text-emerald-600'
              )}
              title="Helpful response"
              aria-label="Helpful response"
            >
              <ThumbsUp className="h-3.5 w-3.5" />
            </button>

            {/* Dislike */}
            <button
              onClick={() => handleFeedback('dislike')}
              className={cn(
                'rounded p-1.5 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30',
                feedback === 'dislike' && 'font-semibold text-rose-600'
              )}
              title="Inaccurate response"
              aria-label="Inaccurate response"
            >
              <ThumbsDown className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Suggested Actions */}
        {!isUser &&
          message.suggestedActions &&
          message.suggestedActions.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {message.suggestedActions.map((action, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    if (onSelectSuggestion) {
                      onSelectSuggestion(action.label);
                    } else if (action.href) {
                      window.location.href = action.href;
                    }
                  }}
                  className="cursor-pointer rounded-full border border-blue-200 bg-blue-50/50 px-2.5 py-1 text-[11px] text-blue-700 transition-colors hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50"
                >
                  {action.label}
                </button>
              ))}
            </div>
          )}
      </div>
    </div>
  );
}