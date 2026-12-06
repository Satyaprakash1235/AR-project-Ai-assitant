import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  BookOpenText,
  Lightbulb,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import {
  isTTSSupported,
  isVoiceInputSupported,
  speakText,
  startVoiceRecognition,
  stopSpeaking,
} from '@/lib/speech';
import type { ChatMessage, Hotspot, Lesson } from '@/types';

interface AITutorPanelProps {
  lesson: Lesson;
  selectedHotspot: Hotspot | null;
}

export function AITutorPanel({ lesson, selectedHotspot }: AITutorPanelProps) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [autoSpeak, setAutoSpeak] = useState(false);

  const stopMicRef = useRef<(() => void) | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const voiceSupported = isVoiceInputSupported();
  const ttsSupported = isTTSSupported();

  // Load persisted chat history for the active lesson
  useEffect(() => {
    stopSpeaking();
    setSpeakingMsgId(null);
    setError(null);

    const welcomeMsg: ChatMessage = {
      id: `welcome-${lesson.slug}`,
      role: 'assistant',
      content: `Hi${user ? ` ${user.name.split(' ')[0]}` : ''}! I'm your EduAR AI Tutor for **${lesson.title}**. Tap any 3D component label or ask me a question by text or voice.`,
      timestamp: new Date().toISOString(),
      suggested_questions: [
        `Explain ${selectedHotspot?.label || lesson.title} simply`,
        `Why is ${selectedHotspot?.label || 'this structure'} important?`,
        `Give me a real-world analogy for ${lesson.category}`,
      ],
    };

    if (!user) {
      setMessages([welcomeMsg]);
      return;
    }

    api
      .getChatHistory(lesson.slug)
      .then((res) => {
        if (res.messages && res.messages.length > 0) {
          setMessages(res.messages);
        } else {
          setMessages([welcomeMsg]);
        }
      })
      .catch(() => {
        setMessages([welcomeMsg]);
      });

    return () => {
      stopSpeaking();
      stopMicRef.current?.();
    };
  }, [lesson.slug, user?.id]);

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const sendQuestion = async (
    questionText: string,
    mode: 'chat' | 'simple' | 'examples' | 'summary' = 'chat'
  ) => {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    setError(null);
    const userMessage: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);

    try {
      const historyPayload = nextMessages
        .slice(-8)
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await api.askTutor({
        lesson_slug: lesson.slug,
        component_id: selectedHotspot?.id ?? null,
        component_label: selectedHotspot?.label ?? null,
        question: trimmed,
        mode,
        history: historyPayload,
        ...(lesson.is_custom
          ? {
              custom_context: {
                title: lesson.title,
                category: lesson.category,
                description: lesson.description,
                hotspots: lesson.hotspots.map((h) => ({
                  id: h.id,
                  label: h.label,
                  short_desc: h.short_desc,
                })),
              },
            }
          : {}),
      });

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        timestamp: new Date().toISOString(),
        examples: res.examples,
        key_takeaways: res.key_takeaways,
        suggested_questions: res.suggested_questions,
      };
      setMessages((prev) => [...prev, assistantMsg]);

      if (autoSpeak && ttsSupported) {
        setSpeakingMsgId(assistantMsg.id);
        speakText(res.reply, () => setSpeakingMsgId(null));
      }
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.detail
          : 'Could not reach the AI Tutor backend. Start FastAPI on port 8000.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendQuestion(input, 'chat');
  };

  const toggleVoiceInput = () => {
    if (listening) {
      stopMicRef.current?.();
      stopMicRef.current = null;
      setListening(false);
      return;
    }
    setError(null);
    setListening(true);
    stopMicRef.current = startVoiceRecognition({
      onTranscript: (text, isFinal) => {
        setInput(text);
        if (isFinal && text.trim()) {
          setListening(false);
          sendQuestion(text, 'chat');
        }
      },
      onError: (errMsg) => {
        setError(errMsg);
        setListening(false);
      },
      onEnd: () => {
        setListening(false);
      },
    });
  };

  const handleToggleSpeak = (msg: ChatMessage) => {
    if (speakingMsgId === msg.id) {
      stopSpeaking();
      setSpeakingMsgId(null);
      return;
    }
    setSpeakingMsgId(msg.id);
    speakText(msg.content, () => setSpeakingMsgId(null));
  };

  const handleClear = async () => {
    stopSpeaking();
    setSpeakingMsgId(null);
    if (user) {
      try {
        await api.clearChatHistory(lesson.slug);
      } catch {
        // ignore
      }
    }
    setMessages([
      {
        id: `reset-${Date.now()}`,
        role: 'assistant',
        content: `Conversation cleared. Ask me anything about **${selectedHotspot?.label || lesson.title}**!`,
        timestamp: new Date().toISOString(),
      },
    ]);
  };

  return (
    <Card className="flex flex-col h-[560px] xl:h-[690px] overflow-hidden">
      <CardHeader className="pb-3 border-b border-border/70 space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-cyan-500 text-white shadow-sm">
              <Bot className="h-4 w-4" />
            </div>
            <div>
              <CardTitle className="text-base">Gemini AI Tutor</CardTitle>
              <p className="text-[11px] text-muted-foreground">
                Focus: <span className="font-semibold text-foreground">{selectedHotspot?.label || lesson.title}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {ttsSupported && (
              <Button
                variant={autoSpeak ? 'default' : 'ghost'}
                size="icon"
                className="h-8 w-8"
                onClick={() => {
                  if (autoSpeak) stopSpeaking();
                  setAutoSpeak((v) => !v);
                }}
                title={autoSpeak ? 'Auto-read responses ON' : 'Auto-read responses OFF'}
              >
                {autoSpeak ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-destructive"
              onClick={handleClear}
              title="Clear chat history"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* One-Click Pedagogical Actions */}
        <div className="flex flex-wrap gap-1.5">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={loading}
            className="h-7 text-[11px] px-2.5"
            onClick={() =>
              sendQuestion(
                `Explain ${selectedHotspot?.label || lesson.title} in simple terms.`,
                'simple'
              )
            }
          >
            <Sparkles className="h-3 w-3 text-indigo-500" />
            Explain Simply
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={loading}
            className="h-7 text-[11px] px-2.5"
            onClick={() =>
              sendQuestion(
                `Give real-world examples of ${selectedHotspot?.label || lesson.title}.`,
                'examples'
              )
            }
          >
            <Lightbulb className="h-3 w-3 text-amber-500" />
            Examples
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={loading}
            className="h-7 text-[11px] px-2.5"
            onClick={() =>
              sendQuestion(`Generate a concise study summary of ${lesson.title}.`, 'summary')
            }
          >
            <BookOpenText className="h-3 w-3 text-emerald-500" />
            Summary
          </Button>
        </div>
      </CardHeader>

      {/* Scrollable Chat Thread */}
      <CardContent ref={scrollContainerRef} className="flex-1 overflow-y-auto p-4 space-y-3.5">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-primary text-primary-foreground rounded-br-sm'
                  : 'bg-secondary/75 text-foreground border border-border/60 rounded-bl-sm'
              }`}
            >
              <div className="whitespace-pre-wrap">{msg.content}</div>

              {msg.key_takeaways && msg.key_takeaways.length > 0 && (
                <div className="mt-2.5 pt-2 border-t border-border/60 space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                    Key Takeaways
                  </p>
                  <ul className="space-y-1 text-xs">
                    {msg.key_takeaways.map((t) => (
                      <li key={t} className="flex items-start gap-1.5">
                        <span className="text-primary">•</span>
                        <span>{t}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {msg.examples && msg.examples.length > 0 && (
                <div className="mt-2.5 pt-2 border-t border-border/60 space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    Real-World Examples
                  </p>
                  <ul className="space-y-1 text-xs">
                    {msg.examples.map((ex) => (
                      <li key={ex} className="flex items-start gap-1.5">
                        <span className="text-amber-500">→</span>
                        <span>{ex}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {msg.role === 'assistant' && ttsSupported && (
                <div className="mt-2 flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => handleToggleSpeak(msg)}
                    className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground hover:bg-background/60 hover:text-foreground transition-colors"
                  >
                    {speakingMsgId === msg.id ? (
                      <>
                        <VolumeX className="h-3 w-3 text-rose-500" />
                        Stop audio
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3 w-3" />
                        Read aloud
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {msg.suggested_questions && msg.suggested_questions.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5 max-w-[95%]">
                {msg.suggested_questions.map((sq) => (
                  <button
                    key={sq}
                    type="button"
                    disabled={loading}
                    onClick={() => sendQuestion(sq, 'chat')}
                    className="rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:border-primary hover:text-primary transition-colors text-left"
                  >
                    {sq}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground bg-secondary/50 rounded-xl px-3 py-2 w-fit">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
            Gemini Tutor is preparing your explanation...
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </div>
        )}
      </CardContent>

      {/* Input & Voice Bar */}
      <form
        onSubmit={handleFormSubmit}
        className="border-t border-border/70 p-3 flex items-center gap-2 shrink-0 bg-card/90"
      >
        {voiceSupported && (
          <Button
            type="button"
            variant={listening ? 'destructive' : 'outline'}
            size="icon"
            onClick={toggleVoiceInput}
            title={listening ? 'Stop voice input' : 'Ask with voice'}
            className={listening ? 'animate-pulse shrink-0' : 'shrink-0'}
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </Button>
        )}

        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            listening
              ? 'Listening... speak your question'
              : `Ask about ${selectedHotspot?.label || lesson.title}...`
          }
          disabled={loading}
          className="text-sm"
        />

        <Button type="submit" size="icon" variant="glow" disabled={loading || !input.trim()} className="shrink-0">
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </Card>
  );
}

