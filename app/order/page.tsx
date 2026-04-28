"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CartItem,
  MENU,
  PendingItem,
  formatPrice,
  getCartItemCount,
  getCartTotal,
  getPriceRange,
} from "@/lib/menu";
import { generateOrderNumber, parseInput } from "@/lib/orderEngine";

type VoiceStatus = "ready" | "listening" | "thinking" | "speaking";

interface ChatMessage {
  id: string;
  role: "ai" | "user";
  text: string;
  timestamp: number;
}

const TAX_RATE = 0.05;
const WELCOME_MESSAGE = "Welcome to Drive Thru AI. Please place your order.";

interface SpeechRecognitionLike {
  start: () => void;
  stop: () => void;
  abort: () => void;
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorLike) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

interface SpeechRecognitionResultLike {
  0: { transcript: string };
  isFinal?: boolean;
  length: number;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike> & {
    [index: number]: SpeechRecognitionResultLike;
  };
  resultIndex: number;
}

interface SpeechRecognitionErrorLike {
  error: string;
  message?: string;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

export default function OrderPage() {
  const router = useRouter();
  const [status, setStatus] = useState<VoiceStatus>("ready");
  const [voiceActive, setVoiceActive] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [pending, setPending] = useState<PendingItem | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [supported, setSupported] = useState<boolean | null>(null);
  const [permissionError, setPermissionError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const cartRef = useRef<CartItem[]>([]);
  const pendingRef = useRef<PendingItem | null>(null);
  const voiceActiveRef = useRef(false);
  const isProcessingRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const welcomeSpokenRef = useRef(false);
  const conversationEndRef = useRef<HTMLDivElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const finalTranscriptRef = useRef<string>("");
  const interimTranscriptRef = useRef<string>("");
  const silenceTimerRef = useRef<number | null>(null);
  const handleTranscriptRef = useRef<(t: string) => void>(() => {});

  useEffect(() => {
    cartRef.current = cart;
  }, [cart]);

  useEffect(() => {
    pendingRef.current = pending;
  }, [pending]);

  useEffect(() => {
    voiceActiveRef.current = voiceActive;
  }, [voiceActive]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setSupported(false);
      return;
    }
    setSupported(true);
  }, []);

  const appendMessage = useCallback(
    (role: "ai" | "user", text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      setMessages((prev) => [
        ...prev,
        {
          id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          role,
          text: trimmed,
          timestamp: Date.now(),
        },
      ]);
    },
    []
  );

  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
    conversationEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const stopRecognition = useCallback(() => {
    clearSilenceTimer();
    const rec = recognitionRef.current;
    if (!rec) return;
    try {
      rec.stop();
    } catch {
      try {
        rec.abort();
      } catch {
        // ignore
      }
    }
  }, [clearSilenceTimer]);

  const commitTranscript = useCallback(() => {
    clearSilenceTimer();
    const finalText = finalTranscriptRef.current.trim();
    const interimText = interimTranscriptRef.current.trim();
    const combined = (finalText + " " + interimText).trim();
    finalTranscriptRef.current = "";
    interimTranscriptRef.current = "";
    if (combined) {
      handleTranscriptRef.current(combined);
    }
  }, [clearSilenceTimer]);

  const startRecognition = useCallback(() => {
    if (typeof window === "undefined") return;
    if (isProcessingRef.current || isSpeakingRef.current) return;
    if (!voiceActiveRef.current) return;

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;

    try {
      recognitionRef.current?.abort();
    } catch {
      // ignore
    }

    finalTranscriptRef.current = "";
    interimTranscriptRef.current = "";
    clearSilenceTimer();

    const recognition = new SR();
    recognition.lang = "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setStatus("listening");
    };

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let interim = "";
      let newFinal = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result?.[0]?.transcript ?? "";
        if (result?.isFinal) {
          newFinal += text + " ";
        } else {
          interim += text + " ";
        }
      }
      if (newFinal) {
        finalTranscriptRef.current = (
          finalTranscriptRef.current +
          " " +
          newFinal
        ).replace(/\s+/g, " ");
      }
      interimTranscriptRef.current = interim.replace(/\s+/g, " ").trim();

      const hasContent =
        finalTranscriptRef.current.trim().length > 0 ||
        interimTranscriptRef.current.trim().length > 0;
      if (!hasContent) return;

      clearSilenceTimer();
      const delay = newFinal ? 1100 : 1500;
      silenceTimerRef.current = window.setTimeout(() => {
        silenceTimerRef.current = null;
        if (isProcessingRef.current || isSpeakingRef.current) return;
        try {
          recognitionRef.current?.stop();
        } catch {
          // ignore
        }
        commitTranscript();
      }, delay);
    };

    recognition.onerror = (event: SpeechRecognitionErrorLike) => {
      const code = event.error;
      if (code === "not-allowed" || code === "service-not-allowed") {
        setPermissionError(
          "Microphone access was blocked. Please allow microphone permissions and try again."
        );
        voiceActiveRef.current = false;
        setVoiceActive(false);
        setStatus("ready");
        return;
      }
      if (code === "no-speech" || code === "aborted" || code === "audio-capture") {
        return;
      }
    };

    recognition.onend = () => {
      clearSilenceTimer();
      const buffered =
        finalTranscriptRef.current.trim() ||
        interimTranscriptRef.current.trim();
      if (
        buffered &&
        !isProcessingRef.current &&
        !isSpeakingRef.current
      ) {
        commitTranscript();
        return;
      }

      if (
        voiceActiveRef.current &&
        !isProcessingRef.current &&
        !isSpeakingRef.current
      ) {
        window.setTimeout(() => {
          if (
            voiceActiveRef.current &&
            !isProcessingRef.current &&
            !isSpeakingRef.current
          ) {
            startRecognition();
          }
        }, 250);
      } else if (!voiceActiveRef.current) {
        setStatus("ready");
      }
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
    } catch {
      window.setTimeout(() => {
        if (voiceActiveRef.current) startRecognition();
      }, 300);
    }
  }, [clearSilenceTimer, commitTranscript]);

  const speak = useCallback(
    (text: string, onDone?: () => void) => {
      if (typeof window === "undefined") {
        onDone?.();
        return;
      }
      const synth = window.speechSynthesis;
      if (!synth) {
        onDone?.();
        return;
      }
      try {
        synth.cancel();
      } catch {
        // ignore
      }

      isSpeakingRef.current = true;
      setStatus("speaking");

      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "en-US";
      utter.rate = 1.0;
      utter.pitch = 1.0;
      utter.volume = 1.0;

      const finish = () => {
        if (!isSpeakingRef.current) return;
        isSpeakingRef.current = false;
        onDone?.();
        if (voiceActiveRef.current && !isProcessingRef.current) {
          window.setTimeout(() => {
            if (voiceActiveRef.current && !isProcessingRef.current) {
              startRecognition();
            }
          }, 200);
        } else if (!voiceActiveRef.current) {
          setStatus("ready");
        }
      };

      utter.onend = finish;
      utter.onerror = finish;

      try {
        synth.speak(utter);
      } catch {
        finish();
      }
    },
    [startRecognition]
  );

  const finalizeOrder = useCallback(
    (finalCart: CartItem[]) => {
      const orderNumber = generateOrderNumber();
      const subtotal = getCartTotal(finalCart);
      const tax = Math.round(subtotal * TAX_RATE);
      const total = subtotal + tax;
      const orderPayload = {
        orderNumber,
        items: finalCart,
        subtotal,
        tax,
        total,
        timestamp: Date.now(),
      };
      if (typeof window !== "undefined") {
        try {
          window.sessionStorage.setItem(
            "drivethru_order",
            JSON.stringify(orderPayload)
          );
        } catch {
          // ignore
        }
      }
      voiceActiveRef.current = false;
      setVoiceActive(false);
      stopRecognition();
      const reply = `Thank you. Your order number is ${orderNumber
        .split("")
        .join(" ")}. Please drive ahead.`;
      appendMessage(
        "ai",
        `Thank you. Your order number is ${orderNumber}. Please drive ahead.`
      );
      speak(reply, () => {
        router.push("/payment");
      });
    },
    [appendMessage, router, speak, stopRecognition]
  );

  const handleTranscript = useCallback(
    (transcript: string) => {
      if (isProcessingRef.current) return;
      isProcessingRef.current = true;
      clearSilenceTimer();
      finalTranscriptRef.current = "";
      interimTranscriptRef.current = "";
      stopRecognition();
      setStatus("thinking");
      appendMessage("user", transcript);

      const result = parseInput(transcript, cartRef.current, pendingRef.current);

      setCart(result.updatedCart);
      cartRef.current = result.updatedCart;
      setPending(result.pendingItem);
      pendingRef.current = result.pendingItem;

      appendMessage("ai", result.reply);

      if (result.confirmed) {
        isProcessingRef.current = false;
        finalizeOrder(result.updatedCart);
        return;
      }

      speak(result.reply, () => {
        isProcessingRef.current = false;
      });
    },
    [appendMessage, clearSilenceTimer, finalizeOrder, speak, stopRecognition]
  );

  useEffect(() => {
    handleTranscriptRef.current = handleTranscript;
  }, [handleTranscript]);

  const startVoice = useCallback(() => {
    if (typeof window === "undefined") return;
    if (!supported) return;
    setPermissionError(null);
    voiceActiveRef.current = true;
    setVoiceActive(true);

    if (!welcomeSpokenRef.current) {
      welcomeSpokenRef.current = true;
      appendMessage("ai", WELCOME_MESSAGE);
      isProcessingRef.current = true;
      speak(WELCOME_MESSAGE, () => {
        isProcessingRef.current = false;
      });
    } else {
      startRecognition();
    }
  }, [appendMessage, speak, startRecognition, supported]);

  const stopVoice = useCallback(() => {
    voiceActiveRef.current = false;
    setVoiceActive(false);
    stopRecognition();
    if (typeof window !== "undefined") {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    isSpeakingRef.current = false;
    isProcessingRef.current = false;
    setStatus("ready");
  }, [stopRecognition]);

  const handleConfirmOrder = useCallback(() => {
    if (cartRef.current.length === 0) return;
    finalizeOrder(cartRef.current);
  }, [finalizeOrder]);

  const handleRemoveItem = useCallback((id: string) => {
    setCart((prev) => prev.filter((c) => c.id !== id));
  }, []);

  useEffect(() => {
    return () => {
      voiceActiveRef.current = false;
      if (silenceTimerRef.current !== null) {
        window.clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
      if (typeof window !== "undefined") {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const subtotal = useMemo(() => getCartTotal(cart), [cart]);
  const tax = useMemo(() => Math.round(subtotal * TAX_RATE), [subtotal]);
  const total = subtotal + tax;
  const itemCount = useMemo(() => getCartItemCount(cart), [cart]);

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 text-lg shadow-lg shadow-orange-500/30">
              🍔
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight text-zinc-100">
                Drive Thru AI
              </div>
              <div className="text-xs text-zinc-500">Voice Ordering Lane</div>
            </div>
          </Link>
          <StatusChip status={status} />
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-10">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          <div className="space-y-6 lg:col-span-3">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 shadow-xl">
              <div className="flex flex-col items-center justify-center gap-4 py-4">
                <MicButton status={status} onClick={voiceActive ? stopVoice : startVoice} />
                <div className="text-center">
                  <div className="text-sm font-medium uppercase tracking-widest text-zinc-500">
                    {statusLabel(status)}
                  </div>
                  <div className="mt-1 text-zinc-300">
                    {statusHint(status, voiceActive, supported)}
                  </div>
                </div>
              </div>
            </div>

            {permissionError && (
              <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200">
                {permissionError}
              </div>
            )}

            {supported === false && (
              <div className="rounded-2xl border border-yellow-500/40 bg-yellow-500/10 p-4 text-sm text-yellow-200">
                Speech recognition is not supported in this browser. Please use
                Chrome or Edge for the full voice experience.
              </div>
            )}

            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 shadow-xl">
              <div className="flex items-center justify-between border-b border-zinc-800 px-2 pb-3">
                <h2 className="text-sm font-semibold tracking-tight text-zinc-200">
                  Conversation
                </h2>
                <span className="text-xs text-zinc-500">
                  {messages.length} {messages.length === 1 ? "message" : "messages"}
                </span>
              </div>
              <div
                ref={chatScrollRef}
                className="mt-3 h-[380px] space-y-3 overflow-y-auto px-2 pb-2"
              >
                {messages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center gap-3 text-center text-zinc-500">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-900 text-zinc-600">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-6 w-6"
                      >
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                      </svg>
                    </div>
                    <div className="text-sm">
                      Tap the mic to start your order.
                    </div>
                  </div>
                ) : (
                  messages.map((m) => <ChatBubble key={m.id} message={m} />)
                )}
                <div ref={conversationEndRef} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={voiceActive ? stopVoice : startVoice}
                disabled={supported === false}
                className={
                  voiceActive
                    ? "rounded-2xl border border-zinc-700 bg-zinc-800 px-5 py-3.5 font-semibold text-zinc-100 shadow-lg transition-all duration-200 hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-50"
                    : "rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 px-5 py-3.5 font-semibold text-white shadow-xl shadow-orange-500/20 ring-1 ring-orange-400/30 transition-all duration-200 hover:from-orange-400 hover:to-orange-500 disabled:cursor-not-allowed disabled:opacity-50"
                }
              >
                {voiceActive ? "Stop Voice" : "Start Voice"}
              </button>
              <button
                type="button"
                onClick={handleConfirmOrder}
                disabled={cart.length === 0}
                className="rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 px-5 py-3.5 font-semibold text-white shadow-xl shadow-emerald-500/20 ring-1 ring-emerald-400/30 transition-all duration-200 hover:from-emerald-400 hover:to-emerald-500 disabled:cursor-not-allowed disabled:from-zinc-800 disabled:to-zinc-800 disabled:text-zinc-500 disabled:shadow-none disabled:ring-zinc-700"
              >
                Confirm Order
              </button>
            </div>
          </div>

          <aside className="space-y-6 lg:col-span-2">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 shadow-xl lg:sticky lg:top-24">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold tracking-tight text-zinc-100">
                  Order Summary
                </h2>
                <span className="rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-0.5 text-xs text-zinc-400">
                  {itemCount} {itemCount === 1 ? "item" : "items"}
                </span>
              </div>

              <div className="mt-4 space-y-2">
                {cart.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-3 py-8 text-center text-zinc-500">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-900 text-zinc-600">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-5 w-5"
                      >
                        <circle cx="9" cy="21" r="1" />
                        <circle cx="20" cy="21" r="1" />
                        <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                      </svg>
                    </div>
                    <div className="text-sm">Your cart is empty.</div>
                    <div className="text-xs text-zinc-600">
                      Speak your order to add items.
                    </div>
                  </div>
                ) : (
                  cart.map((item) => (
                    <CartRow
                      key={item.id}
                      item={item}
                      onRemove={() => handleRemoveItem(item.id)}
                    />
                  ))
                )}
              </div>

              <div className="mt-5 space-y-1.5 border-t border-zinc-800 pt-4 text-sm">
                <Row label="Subtotal" value={formatPrice(subtotal)} />
                <Row label={`Tax (${Math.round(TAX_RATE * 100)}%)`} value={formatPrice(tax)} />
                <div className="mt-2 flex items-baseline justify-between border-t border-zinc-800 pt-3">
                  <div className="text-sm font-medium text-zinc-300">Total</div>
                  <div className="text-2xl font-bold tracking-tight text-orange-400">
                    {formatPrice(total)}
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 shadow-xl">
              <h2 className="text-base font-semibold tracking-tight text-zinc-100">
                Menu Quick Info
              </h2>
              <p className="mt-1 text-xs text-zinc-500">
                Speak any of these to add to your order.
              </p>
              <ul className="mt-4 space-y-2 text-sm">
                {MENU.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between rounded-xl border border-zinc-800/80 bg-zinc-900/60 px-3 py-2.5"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-xl">{m.emoji}</span>
                      <div>
                        <div className="font-medium text-zinc-200">{m.name}</div>
                        <div className="text-xs text-zinc-500">
                          {m.hasSizes ? "S / M / L" : "Standard"}
                        </div>
                      </div>
                    </div>
                    <div className="text-sm font-medium text-zinc-300">
                      {getPriceRange(m)}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}

function StatusChip({ status }: { status: VoiceStatus }) {
  const styles: Record<VoiceStatus, string> = {
    ready: "border-zinc-700 bg-zinc-900 text-zinc-300",
    listening: "border-red-500/40 bg-red-500/10 text-red-300",
    thinking: "border-yellow-500/40 bg-yellow-500/10 text-yellow-200",
    speaking: "border-orange-500/40 bg-orange-500/10 text-orange-200",
  };
  const dot: Record<VoiceStatus, string> = {
    ready: "bg-zinc-500",
    listening: "bg-red-500 animate-pulse",
    thinking: "bg-yellow-400 animate-pulse",
    speaking: "bg-orange-400 animate-pulse",
  };
  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${styles[status]}`}
    >
      <span className={`h-2 w-2 rounded-full ${dot[status]}`} />
      {statusLabel(status)}
    </div>
  );
}

function statusLabel(status: VoiceStatus): string {
  switch (status) {
    case "listening":
      return "Listening";
    case "thinking":
      return "Thinking";
    case "speaking":
      return "Speaking";
    default:
      return "Ready";
  }
}

function statusHint(
  status: VoiceStatus,
  voiceActive: boolean,
  supported: boolean | null
): string {
  if (supported === false) return "This browser does not support voice input.";
  if (status === "listening") return "Speak your order now.";
  if (status === "thinking") return "Processing your request.";
  if (status === "speaking") return "Replying to you.";
  if (voiceActive) return "Voice is on.";
  return "Tap the mic to start.";
}

function MicButton({
  status,
  onClick,
}: {
  status: VoiceStatus;
  onClick: () => void;
}) {
  const isListening = status === "listening";
  const isSpeaking = status === "speaking";
  const isThinking = status === "thinking";

  let palette =
    "bg-zinc-700 hover:bg-orange-500 ring-zinc-600 hover:ring-orange-400/40 shadow-zinc-950/40";
  let pulseClass = "";
  if (isListening) {
    palette =
      "bg-gradient-to-br from-red-500 to-red-600 ring-red-400/40 shadow-red-500/40";
    pulseClass = "animate-pulse-ring";
  } else if (isSpeaking) {
    palette =
      "bg-gradient-to-br from-orange-500 to-orange-600 ring-orange-400/40 shadow-orange-500/40";
    pulseClass = "animate-pulse-orange";
  } else if (isThinking) {
    palette =
      "bg-gradient-to-br from-yellow-500 to-amber-500 ring-yellow-400/40 shadow-yellow-500/30";
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Toggle voice ordering"
      className={`relative inline-flex h-32 w-32 items-center justify-center rounded-full text-white shadow-2xl ring-2 transition-all duration-300 active:scale-95 ${palette} ${pulseClass}`}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-12 w-12"
      >
        <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
        <line x1="12" y1="19" x2="12" y2="22" />
      </svg>
    </button>
  );
}

function ChatBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";
  return (
    <div
      className={`flex animate-fade-in ${isUser ? "justify-end" : "justify-start"}`}
    >
      <div
        className={
          isUser
            ? "max-w-[85%] rounded-2xl rounded-br-sm bg-gradient-to-br from-orange-500 to-orange-600 px-4 py-2.5 text-sm text-white shadow-lg shadow-orange-500/20"
            : "max-w-[85%] rounded-2xl rounded-bl-sm bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 shadow-md"
        }
      >
        {message.text}
      </div>
    </div>
  );
}

function CartRow({
  item,
  onRemove,
}: {
  item: CartItem;
  onRemove: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800/80 bg-zinc-900/70 px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <div className="truncate text-sm font-medium text-zinc-100">
            {item.name}
          </div>
          {item.size && (
            <span className="rounded-full border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[10px] uppercase tracking-wider text-zinc-300">
              {item.size}
            </span>
          )}
        </div>
        <div className="mt-0.5 text-xs text-zinc-500">
          {item.quantity} × {formatPrice(item.unitPrice)}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <div className="text-sm font-semibold text-zinc-200">
          {formatPrice(item.unitPrice * item.quantity)}
        </div>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${item.name}`}
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-500 transition-colors duration-200 hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4"
          >
            <polyline points="3 6 5 6 21 6" />
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
          </svg>
        </button>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-zinc-400">
      <span>{label}</span>
      <span className="font-medium text-zinc-200">{value}</span>
    </div>
  );
}
