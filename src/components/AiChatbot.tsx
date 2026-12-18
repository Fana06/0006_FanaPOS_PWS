'use client';

import { FormEvent, useState } from 'react';
import { AuthSession, saveSession, tryRefreshSession } from '@/lib/client/api';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface AiChatbotProps {
  session: AuthSession;
  onSessionUpdate?: (next: AuthSession | null) => void;
}

const INITIAL_ASSISTANT_MSG: Message = {
  role: 'assistant',
  content:
    'Halo! Saya Asisten AI FanaPOS (OpenRouter.ai). Tanyakan analisis stok, ringkasan penjualan, atau strategi operasional toko Anda.',
};

const QUICK_PROMPTS = [
  'Produk apa yang stoknya menipis dan perlu segera restock?',
  'Ringkas kondisi penjualan dan laba usaha saat ini.',
  'Berikan 3 ide promo paket hemat dari katalog produk yang tersedia.',
];

export function AiChatbot({ session, onSessionUpdate }: AiChatbotProps) {
  const [messages, setMessages] = useState<Message[]>([INITIAL_ASSISTANT_MSG]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendPrompt(text: string) {
    const trimmed = text.trim();
    if (!trimmed || streaming) return;

    setError(null);
    const nextHistory: Message[] = [...messages, { role: 'user', content: trimmed }];
    setMessages([...nextHistory, { role: 'assistant', content: '' }]);
    setInput('');
    setStreaming(true);

    try {
      const payload = JSON.stringify({
        messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
      });

      let activeSession: AuthSession | null = session;
      let response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${activeSession.access_token}`,
        },
        body: payload,
      });

      if (response.status === 401 && activeSession.refresh_token) {
        const refreshed = await tryRefreshSession(activeSession);
        if (refreshed) {
          activeSession = refreshed;
          onSessionUpdate?.(refreshed);
          response = await fetch('/api/chat', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${refreshed.access_token}`,
            },
            body: payload,
          });
        } else {
          saveSession(null);
          onSessionUpdate?.(null);
        }
      }

      if (!response.ok || !response.body) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(
          errJson.message || `Gagal memanggil Chatbot AI (HTTP ${response.status})`
        );
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const event of events) {
          const line = event.trim();
          if (!line.startsWith('data:')) continue;
          const raw = line.slice(5).trim();
          if (raw === '[DONE]') continue;

          try {
            const chunk = JSON.parse(raw) as string;
            setMessages((prev) => {
              const updated = [...prev];
              const last = updated[updated.length - 1];
              updated[updated.length - 1] = {
                role: 'assistant',
                content: `${last?.content ?? ''}${chunk}`,
              };
              return updated;
            });
          } catch {
            // Abaikan chunk yang gagal parse
          }
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Terjadi kesalahan pada chatbot';
      setError(message);
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setStreaming(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendPrompt(input);
  }

  return (
    <div className="flex h-[560px] flex-col rounded-2xl border border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Asisten AI UMKM (OpenRouter.ai Streaming)
            </h3>
            <p className="text-xs text-slate-500">
              Dilindungi Gateway JWT &amp; Rate Limiting, terhubung langsung dengan data katalog &amp; laporan FanaPOS.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
              SSE Live
            </span>
            <button
              type="button"
              disabled={streaming}
              onClick={() => {
                setMessages([INITIAL_ASSISTANT_MSG]);
                setError(null);
              }}
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Reset Chat
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={streaming}
              onClick={() => void sendPrompt(prompt)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-5">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[82%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-800'
              }`}
            >
              {msg.content || (streaming ? 'Sedang mengetik...' : '')}
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div className="mx-5 mb-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex gap-2 border-t border-slate-200 p-4">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={streaming}
          placeholder="Tanya stok menipis, ringkasan penjualan, atau ide promo..."
          className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-600"
        />
        <button
          type="submit"
          disabled={streaming || !input.trim()}
          className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {streaming ? 'Mengirim...' : 'Kirim'}
        </button>
      </form>
    </div>
  );
}
