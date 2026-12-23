"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Minus, RotateCcw, TrendingDown, TrendingUp } from "lucide-react";

type ChatMessage = {
  text: string;
  role: "user" | "assistant" | "system";
  recommendation?: string | null;
  imageCount?: number;
};

const styles = `
  @keyframes msg-in { from { opacity: 0; transform: translateY(16px) scale(.97); } }
  @keyframes dot { 0%, 60%, 100% { opacity: .3; transform: none; } 30% { opacity: 1; transform: translateY(-5px); } }
  .msg-in { animation: msg-in .3s ease-out; }
  .dot { animation: dot 1.2s infinite; }
  @media (prefers-reduced-motion: reduce) { .msg-in, .dot { animation: none; } }
`;

// Picks the colour and icon from the wording of the recommendation.
function Recommendation({ value }: { value: string }) {
  const word = value.toLowerCase();
  const negated = /\b(not|don't|avoid)\b/.test(word);
  const [color, Icon] =
    !negated && /\b(buy|long|bullish)\b/.test(word)
      ? ["border-emerald-400 text-emerald-400", TrendingUp] as const
      : !negated && /\b(sell|short|bearish)\b/.test(word)
        ? ["border-rose-400 text-rose-400", TrendingDown] as const
        : ["border-amber-400 text-amber-400", Minus] as const;

  return (
    <div className={`mb-4 border-l-4 pl-3 ${color}`}>
      <div className="text-xs text-neutral-400">Recommendation</div>
      <div className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
        <Icon size={24} className="shrink-0" />
        <span>{value}</span>
      </div>
    </div>
  );
}

export default function Messages() {
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState<number | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let last: string | null = null;

    const loadChat = () => {
      try {
        const saved = sessionStorage.getItem("chat");
        if (saved === last) return; // nothing changed, skip the re-render
        last = saved;
        setChat(saved ? JSON.parse(saved) : []);
      } catch {
        setChat([]);
      }
    };

    const onUpdate = (event: Event) => {
      setPending(Boolean((event as CustomEvent).detail?.pending));
      loadChat();
    };

    loadChat();
    const timer = setInterval(loadChat, 100);
    window.addEventListener("chatUpdated", onUpdate);

    return () => {
      clearInterval(timer);
      window.removeEventListener("chatUpdated", onUpdate);
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat.length, pending]);

  const resetChat = () => {
    if (!confirm("Are you sure you want to reset this conversation?")) return;
    sessionStorage.removeItem("chat");
    sessionStorage.removeItem("chatSummary");
    window.dispatchEvent(new Event("chatUpdated"));
  };

  const copy = async (text: string, index: number) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback for http, e.g. testing on your phone over Wi-Fi.
      const area = document.createElement("textarea");
      area.value = text;
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      if (!ok) return;
    }
    setCopied(index);
    setTimeout(() => setCopied(null), 1500);
  };

  return (
    <div className="w-full min-h-screen bg-transparent px-4 pt-20">
      <style>{styles}</style>
      <div className="max-w-3xl mx-auto flex flex-col gap-6">
        {chat.map((message, index) =>
          message.role === "user" ? (
            <div key={index} className="msg-in self-end max-w-[85%] rounded-3xl bg-blue-950 text-white px-5 py-3">
              {Boolean(message.imageCount) && (
                <div className="text-xs text-blue-300 mb-1">
                  {message.imageCount} image(s) attached
                </div>
              )}
              {message.text && (
                <p className="whitespace-pre-wrap break-words">{message.text}</p>
              )}
            </div>
          ) : (
            <div key={index} className="msg-in w-full flex flex-col items-start text-neutral-100">
              {message.recommendation && (
                <Recommendation value={message.recommendation} />
              )}
              <p className="whitespace-pre-wrap break-words leading-7">
                {message.text}
              </p>
              <button
                type="button"
                onClick={() =>
                  copy(
                    [message.recommendation, message.text].filter(Boolean).join("\n\n"),
                    index
                  )
                }
                className="mt-1 flex items-center gap-1.5 p-2 text-xs text-neutral-400"
              >
                {copied === index ? <Check size={16} /> : <Copy size={16} />}
                {copied === index ? "Copied" : "Copy"}
              </button>
            </div>
          )
        )}

        {pending && (
          <div role="status" aria-label="AI is typing" className="flex gap-1.5 py-2">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="dot w-2 h-2 rounded-full bg-neutral-300"
                style={{ animationDelay: `${i * 0.15}s` }}
              />
            ))}
          </div>
        )}

        {chat.length === 0 && (
          <div className="text-center mt-32">
            <h2 className="text-xl font-semibold text-white">
              Welcome to Atito AI
            </h2>
            <p className="text-sm text-neutral-400 mt-2">
              Send a chart or describe a trade to get started.
            </p>
          </div>
        )}

        <div ref={endRef} className="h-32" />
      </div>

      <button
        type="button"
        onClick={resetChat}
        className="fixed top-5 left-5 z-50 bg-neutral-800 border border-neutral-700 text-neutral-200 p-3 rounded-full shadow-lg"
        aria-label="Reset conversation"
      >
        <RotateCcw size={20} />
      </button>
    </div>
  );
}
