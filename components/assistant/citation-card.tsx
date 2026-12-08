import * as React from 'react';
import { SourceDocumentReference } from '@/types/assistant';
import { BookOpen, ExternalLink, CalendarDays } from 'lucide-react';

interface CitationCardProps {
  citation: SourceDocumentReference;
}

export function CitationCard({ citation }: CitationCardProps) {
  return (
    <div className="inline-flex flex-col gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 max-w-sm">
      <div className="flex items-center gap-2">
        <BookOpen className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />

        <span className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
          {citation.title || 'Untitled Document'}
        </span>
      </div>

      <span className="text-xs text-slate-500 dark:text-slate-400">
        {citation.category || 'Railway Document'}
      </span>

      <span className="text-xs text-slate-500 dark:text-slate-400 break-all">
        Source: {citation.source}
      </span>

      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1 text-xs text-slate-400">
          <CalendarDays className="w-3 h-3" />
          {citation.effective_date || 'Date unknown'}
        </span>

        {citation.source_url && (
          <a
            href={citation.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-500"
          >
            View source
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>
    </div>
  );
}