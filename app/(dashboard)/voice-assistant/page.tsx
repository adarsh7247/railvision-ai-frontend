"use client";

import * as React from "react";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Mic, MicOff, Volume2, Bot, Radio } from "lucide-react";

const DEFAULT_LANGUAGE = "hi-IN";

type VoiceState = "idle" | "listening" | "processing" | "speaking";

type SpeechRecognitionAlternativeLike = { transcript: string };
type SpeechRecognitionResultLike = {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
};
type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
};
type SpeechRecognitionErrorLike = { error?: string };
type RecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

declare global {
  interface Window {
    SpeechRecognition?: new () => RecognitionLike;
    webkitSpeechRecognition?: new () => RecognitionLike;
  }
}

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");
const RAG_ENDPOINT = `${API_BASE_URL}/api/rag/query/`;

/* =========================================================
   HELPER: RENDER INLINE **BOLD** TEXT
========================================================= */
function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

/* =========================================================
   HELPER: STRUCTURED MARKDOWN RESPONSE RENDERER
========================================================= */
function FormattedResponse({ content }: { content: string }) {
  // Normalize inline markdown tokens onto clean lines if backend returned single-line markdown
  const normalized = content
    .replace(/\s+(#{2,3}\s+)/g, "\n$1")
    .replace(/\s+(-\s+\*\*)/g, "\n$1")
    .replace(/\s+(>\s+)/g, "\n$1");

  const lines = normalized
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <div className="space-y-2.5 text-xs leading-relaxed text-slate-800 dark:text-slate-200 sm:text-sm">
      {lines.map((line, index) => {
        if (line.startsWith("### ")) {
          return (
            <h4
              key={index}
              className="pt-1 text-sm font-bold text-slate-900 dark:text-slate-100"
            >
              {renderInlineBold(line.replace(/^###\s+/, ""))}
            </h4>
          );
        }

        if (line.startsWith("## ")) {
          return (
            <h3
              key={index}
              className="text-base font-bold text-slate-900 dark:text-white"
            >
              {renderInlineBold(line.replace(/^##\s+/, ""))}
            </h3>
          );
        }

        if (line.startsWith("- ") || line.startsWith("* ")) {
          return (
            <div key={index} className="flex items-start gap-2 pl-1">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600 dark:bg-blue-400" />
              <span>{renderInlineBold(line.replace(/^[-*]\s+/, ""))}</span>
            </div>
          );
        }

        if (line.startsWith("> ")) {
          return (
            <div
              key={index}
              className="mt-2 rounded-lg border-l-4 border-amber-500 bg-amber-50/80 px-3 py-2 text-xs text-amber-900 dark:border-amber-400 dark:bg-amber-950/40 dark:text-amber-200"
            >
              {renderInlineBold(line.replace(/^>\s+/, ""))}
            </div>
          );
        }

        return <p key={index}>{renderInlineBold(line)}</p>;
      })}
    </div>
  );
}

export default function VoiceAssistantPage() {
  const { toast } = useToast();
  const [voiceState, setVoiceState] = React.useState<VoiceState>("idle");
  const [transcript, setTranscript] = React.useState("");
  const [response, setResponse] = React.useState(
    "नमस्ते! रेलवे स्टेशन, प्लेटफॉर्म और सुविधाओं के बारे में अपना सवाल पूछें।"
  );
  const [textFallback, setTextFallback] = React.useState("");
  const [error, setError] = React.useState("");

  const recognitionRef = React.useRef<RecognitionLike | null>(null);
  const transcriptRef = React.useRef("");
  const shouldSubmitOnEndRef = React.useRef(false);
  const requestInProgressRef = React.useRef(false);
  const hasErrorRef = React.useRef(false);

  const stopSpeaking = React.useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setVoiceState((current) => (current === "speaking" ? "idle" : current));
  }, []);

  const speakAnswer = React.useCallback((text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setVoiceState("idle");
      return;
    }

    // Strip markdown symbols so TTS speaks smoothly
    const cleanSpeechText = text
      .replace(/#{1,6}\s*/g, "")
      .replace(/\*\*/g, "")
      .replace(/>\s*/g, "")
      .replace(/[-*]\s+/g, ", ");

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleanSpeechText);
    utterance.lang = DEFAULT_LANGUAGE;
    utterance.rate = 0.92;
    utterance.pitch = 1;

    const chooseVoice = () => {
      const voices = window.speechSynthesis.getVoices();
      const exact = voices.find(
        (voice) => voice.lang.toLowerCase() === DEFAULT_LANGUAGE.toLowerCase()
      );
      const regional = voices.find((voice) =>
        voice.lang
          .toLowerCase()
          .startsWith(DEFAULT_LANGUAGE.split("-")[0].toLowerCase())
      );
      const selected = exact || regional;
      if (selected) utterance.voice = selected;
    };

    chooseVoice();
    utterance.onstart = () => setVoiceState("speaking");
    utterance.onend = () => setVoiceState("idle");
    utterance.onerror = () => setVoiceState("idle");

    window.speechSynthesis.onvoiceschanged = chooseVoice;
    window.speechSynthesis.speak(utterance);
  }, []);

  const processVoiceQuery = React.useCallback(
    async (rawQuery: string) => {
      const query = rawQuery.trim();
      if (!query || requestInProgressRef.current) return;

      requestInProgressRef.current = true;
      setError("");
      setVoiceState("processing");
      setTranscript(query);

      try {
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 45000);

        let apiResponse: Response;
        try {
          apiResponse = await fetch(RAG_ENDPOINT, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
            },
            body: JSON.stringify({
              question: query,
              query,
              language: DEFAULT_LANGUAGE,
            }),
            signal: controller.signal,
          });
        } finally {
          window.clearTimeout(timeout);
        }

        const data = await apiResponse.json().catch(() => ({}));

        if (!apiResponse.ok) {
          const message =
            data?.error ||
            data?.detail ||
            data?.message ||
            `Backend request failed (${apiResponse.status}).`;
          throw new Error(message);
        }

        const answer =
          data?.answer ||
          data?.response ||
          data?.result?.answer ||
          data?.data?.answer;

        if (typeof answer !== "string" || !answer.trim()) {
          throw new Error(
            "Backend response mein answer nahi mila. rag_query API ka JSON format { answer: '...' } hona chahiye."
          );
        }

        setResponse(answer.trim());
        speakAnswer(answer.trim());
      } catch (err) {
        const message =
          err instanceof Error
            ? err.name === "AbortError"
              ? "Backend response mein 45 seconds se zyada lag rahe hain. Django server aur RAG service check karein."
              : err.message
            : "Voice query process nahi ho saki.";

        setError(message);
        setResponse(
          "Maaf kijiye, abhi aapka jawab nahi mil saka. Backend connection check karke dobara try karein."
        );
        setVoiceState("idle");
        toast({
          title: "Voice Assistant Error",
          description: message,
          type: "error",
        });
      } finally {
        requestInProgressRef.current = false;
      }
    },
    [speakAnswer, toast]
  );

  const startListening = React.useCallback(async () => {
    if (typeof window === "undefined") return;

    stopSpeaking();
    setError("");
    setTranscript("");
    transcriptRef.current = "";
    hasErrorRef.current = false;
    shouldSubmitOnEndRef.current = true;

    const SpeechRecognitionConstructor =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognitionConstructor) {
      shouldSubmitOnEndRef.current = false;
      setVoiceState("idle");
      toast({
        title: "Speech recognition not supported",
        description:
          "Google Chrome browser use karein, ya neeche text input se question bhejein.",
        type: "error",
      });
      return;
    }

    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
        });
        stream.getTracks().forEach((track) => track.stop());
      }
    } catch {
      shouldSubmitOnEndRef.current = false;
      setVoiceState("idle");
      const msg =
        "Laptop microphone access nahi mil raha. Windows Sound Settings ya browser permission check karein.";
      setError(msg);
      toast({
        title: "Microphone Hardware Error",
        description: msg,
        type: "error",
      });
      return;
    }

    try {
      const recognition = new SpeechRecognitionConstructor();
      recognition.lang = DEFAULT_LANGUAGE;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognitionRef.current = recognition;

      recognition.onresult = (event) => {
        let combined = "";
        for (let index = 0; index < event.results.length; index += 1) {
          combined += event.results[index][0].transcript + " ";
        }
        const cleaned = combined.trim();
        transcriptRef.current = cleaned;
        setTranscript(cleaned);
      };

      recognition.onerror = (event) => {
        hasErrorRef.current = true;
        shouldSubmitOnEndRef.current = false;
        setVoiceState("idle");

        const errCode = event.error || "unknown";
        const message =
          errCode === "not-allowed" || errCode === "service-not-allowed"
            ? "Microphone permission blocked hai. Browser address bar se allow karein."
            : errCode === "audio-capture"
              ? "Microphone hardware se audio nahi aa raha. Windows Input Mic check karein."
              : errCode === "network"
                ? "Browser Speech server connect nahi ho pa raha. Google Chrome mein kholein ya neeche Text Input use karein."
                : errCode === "no-speech"
                  ? "Koi awaaz record nahi hui. Mic ke paas bolkar dubara try karein."
                  : `Speech recognition error: ${errCode}`;

        setError(message);
        toast({ title: "Voice Error", description: message, type: "error" });
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        setVoiceState("idle");

        if (hasErrorRef.current) return;

        if (!shouldSubmitOnEndRef.current) return;
        shouldSubmitOnEndRef.current = false;

        const finalQuery = transcriptRef.current.trim();
        if (finalQuery) {
          void processVoiceQuery(finalQuery);
        } else {
          setError("Aapki awaaz samajh nahi aayi. Dobara bolkar try karein.");
        }
      };

      setVoiceState("listening");
      recognition.start();
    } catch (err) {
      hasErrorRef.current = true;
      shouldSubmitOnEndRef.current = false;
      setVoiceState("idle");
      const message =
        err instanceof Error ? err.message : "Microphone start nahi ho saka.";
      setError(message);
      toast({
        title: "Microphone Error",
        description: message,
        type: "error",
      });
    }
  }, [processVoiceQuery, stopSpeaking, toast]);

  const stopListening = React.useCallback(() => {
    if (!recognitionRef.current) return;
    recognitionRef.current.stop();
  }, []);

  const handleMicClick = () => {
    if (voiceState === "listening") {
      stopListening();
    } else if (voiceState === "speaking") {
      stopSpeaking();
    } else if (voiceState !== "processing") {
      void startListening();
    }
  };

  const handleFallbackSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = textFallback.trim();
    if (!query) return;
    setTextFallback("");
    void processVoiceQuery(query);
  };

  React.useEffect(() => {
    return () => {
      shouldSubmitOnEndRef.current = false;
      recognitionRef.current?.abort();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Breadcrumb items={[{ label: "Voice Assistant" }]} />

      <div className="border-b border-slate-200 pb-4 dark:border-slate-800">
        <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
          <Radio className="h-6 w-6 text-blue-600 dark:text-blue-400" />
          <span>Voice Passenger Assistant</span>
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
          Ask questions about railway stations, platforms and facilities.
        </p>
      </div>

      <Card className="relative overflow-hidden p-8 text-center sm:p-12">
        <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300">
          <span
            className={`h-2 w-2 rounded-full ${
              voiceState === "listening"
                ? "animate-ping bg-rose-500"
                : voiceState === "processing"
                  ? "animate-pulse bg-amber-500"
                  : voiceState === "speaking"
                    ? "animate-pulse bg-emerald-500"
                    : "bg-slate-400"
            }`}
          />
          <span>
            {voiceState === "idle"
              ? "Ready to Listen"
              : voiceState === "listening"
                ? "Listening..."
                : voiceState === "processing"
                  ? "Connecting to Railway Knowledge Base..."
                  : "Speaking Answer..."}
          </span>
        </div>

        <div className="my-4 inline-flex items-center justify-center">
          <button
            type="button"
            onClick={handleMicClick}
            disabled={voiceState === "processing"}
            aria-label={
              voiceState === "listening"
                ? "Stop listening"
                : voiceState === "speaking"
                  ? "Stop speaking"
                  : "Start listening"
            }
            className={`relative z-10 flex h-24 w-24 items-center justify-center rounded-full text-white shadow-xl transition-all duration-300 disabled:cursor-wait disabled:opacity-60 ${
              voiceState === "listening"
                ? "scale-105 bg-rose-600"
                : voiceState === "speaking"
                  ? "bg-emerald-600"
                  : "bg-[#0B2545] hover:scale-105 dark:bg-blue-600"
            }`}
          >
            {voiceState === "listening" ? (
              <MicOff className="h-10 w-10" />
            ) : voiceState === "speaking" ? (
              <Volume2 className="h-10 w-10" />
            ) : (
              <Mic className="h-10 w-10" />
            )}
          </button>
        </div>

        <p className="mt-6 text-xs text-slate-500 dark:text-slate-400">
          {voiceState === "idle"
            ? "Tap the microphone and ask your question"
            : voiceState === "listening"
              ? "Listening... tap the red button again after speaking to send"
              : voiceState === "processing"
                ? "Searching station database and RAG documents..."
                : "Playing audio response. Tap to stop."}
        </p>

        {voiceState === "listening" && (
          <div className="mt-4 flex h-8 items-center justify-center gap-1.5">
            {[40, 70, 90, 60, 80, 50, 95, 60, 40].map((height, index) => (
              <div
                key={index}
                style={{ height: `${height}%` }}
                className="w-1.5 animate-pulse rounded-full bg-blue-600"
              />
            ))}
          </div>
        )}

        {transcript && (
          <div className="mx-auto mt-8 max-w-xl rounded-xl border border-slate-200 bg-slate-50 p-4 text-left dark:border-slate-800 dark:bg-slate-800/60">
            <p className="text-[10px] font-bold uppercase text-slate-400">
              Captured Speech Transcript
            </p>
            <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
              “{transcript}”
            </p>
          </div>
        )}

        <div className="mx-auto mt-4 max-w-xl rounded-xl border border-blue-100 bg-blue-50/60 p-5 text-left dark:border-blue-900/60 dark:bg-blue-950/40">
          <div className="mb-3 flex items-center justify-between border-b border-blue-100 pb-2 dark:border-blue-900/60">
            <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              <Bot className="h-3.5 w-3.5" />
              RailVision Voice Response
            </span>
            <Badge variant="outline" size="sm" className="text-[10px]">
              Django RAG
            </Badge>
          </div>
          <FormattedResponse content={response} />
        </div>

        {error && (
          <div className="mx-auto mt-4 max-w-xl rounded-lg border border-red-200 bg-red-50 p-3 text-left text-xs text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
            {error}
          </div>
        )}
      </Card>

      <Card className="p-5">
        <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
          Text Input Fallback
        </h4>
        <form onSubmit={handleFallbackSubmit} className="flex gap-2">
          <input
            type="text"
            value={textFallback}
            onChange={(event) => setTextFallback(event.target.value)}
            placeholder="Type your railway question..."
            className="h-10 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-xs focus:ring-2 focus:ring-[#0B2545] dark:border-slate-700 dark:bg-slate-900"
          />
          <Button
            type="submit"
            size="sm"
            disabled={!textFallback.trim() || voiceState === "processing"}
          >
            Send
          </Button>
        </form>
      </Card>
    </div>
  );
}