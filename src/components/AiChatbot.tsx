'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import { AuthSession, saveSession, tryRefreshSession } from '@/lib/client/api';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface AiChatbotProps {
  session: AuthSession;
  activeTab?: string;
  onSessionUpdate?: (next: AuthSession | null) => void;
}

const INITIAL_ASSISTANT_MSG: Message = {
  role: 'assistant',
  content:
    'Halo! Saya Asisten AI FanaPOS (OpenRouter.ai). Tanyakan analisis stok, ringkasan penjualan, arus kas, atau ide promo toko Anda.',
};

const PROMPTS_BY_TAB: Record<string, string[]> = {
  dashboard: [
    'Ringkas kondisi stok & omzet saat ini.',
    'Produk apa yang harus segera restock?',
    'Saran fokus operasional hari ini.',
  ],
  produk: [
    'Produk mana yang stoknya paling kritis?',
    'Ide paket bundling dari katalog produk.',
    'Evaluasi variasi harga produk saat ini.',
  ],
  kasir: [
    'Rekomendasi upsell saat kasir melayani pembeli.',
    'Ide promo paket hemat untuk naikkan keranjang.',
    'Ringkas produk paling siap dijual hari ini.',
  ],
  keuangan: [
    'Analisis arus kas masuk dan keluar bulan ini.',
    'Tips efisiensi biaya operasional UMKM.',
    'Bandingkan laba bersih vs total penjualan.',
  ],
  laporan: [
    'Produk terlaris apa yang perlu ditambah stoknya?',
    'Ringkas performa penjualan & metode bayar.',
    'Strategi tingkatkan rata-rata nilai transaksi.',
  ],
};

export function AiChatbot({
  session,
  activeTab = 'dashboard',
  onSessionUpdate,
}: AiChatbotProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [messages, setMessages] = useState<Message[]>([INITIAL_ASSISTANT_MSG]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const quickPrompts = PROMPTS_BY_TAB[activeTab] ?? PROMPTS_BY_TAB.dashboard;

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  async function handleCopy(idx: number, content: string) {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx((curr) => (curr === idx ? null : curr)), 1600);
    } catch {
      // Abaikan jika clipboard diblokir browser
    }
  }

  async function sendPrompt(text: string) {
    const trimmed = text.trim();
    if (!trimmed || streaming) return;

    setError(null);
    const nextHistory: Message[] = [...messages, { role: 'user', content: trimmed }];
    setMessages([...nextHistory, { role: 'assistant', content: '' }]);
    setInput('');
    setStreaming(true);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 35000);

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
        signal: controller.signal,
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
            signal: controller.signal,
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
      const message =
        err instanceof Error && err.name === 'AbortError'
          ? 'Permintaan ke Chatbot AI melebihi batas waktu (35 detik). Silakan coba kirim ulang.'
          : err instanceof Error
          ? err.message
          : 'Terjadi kesalahan pada chatbot';
      setError(message);
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      window.clearTimeout(timeoutId);
      setStreaming(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendPrompt(input);
  }

  return (
    <>
      {isOpen && (
        <section
          aria-label="Asisten Chatbot AI FanaPOS"
          className={`animate-float-in fixed bottom-20 right-5 z-50 flex flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-2xl shadow-slate-900/20 transition-all ${
            isExpanded
              ? 'h-[min(640px,calc(100vh-7rem))] w-[min(680px,calc(100vw-2.5rem))]'
              : 'h-[min(540px,calc(100vh-7rem))] w-[min(420px,calc(100vw-2.5rem))]'
          }`}
        >
          <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-emerald-950 px-4 py-3.5 text-white">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-400/20 text-emerald-300 ring-1 ring-emerald-400/30">
                  <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z" />
                  </svg>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold tracking-tight">
                      Asisten AI FanaPOS
                    </h3>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      SSE Live
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    Saran kontekstual &bull; OpenRouter.ai
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={streaming}
                  onClick={() => {
                    setMessages([INITIAL_ASSISTANT_MSG]);
                    setError(null);
                  }}
                  className="rounded-lg px-2 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-white/10 disabled:opacity-50"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => setIsExpanded((prev) => !prev)}
                  className="rounded-lg px-2 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-white/10"
                >
                  {isExpanded ? 'Kecilkan' : 'Luas'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Tutup Chatbot AI"
                  className="rounded-lg p-1.5 text-slate-200 transition hover:bg-white/10"
                >
                  <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={streaming}
                  onClick={() => void sendPrompt(prompt)}
                  className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-emerald-100 transition hover:bg-white/20 disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/70 p-4">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-xs ${
                    msg.role === 'user'
                      ? 'rounded-br-sm bg-gradient-to-r from-emerald-600 to-teal-600 text-white'
                      : 'rounded-bl-sm border border-slate-200/80 bg-white text-slate-800'
                  }`}
                >
                  {msg.content || (streaming ? 'Sedang menganalisis data toko...' : '')}
                </div>
                {msg.role === 'assistant' && msg.content && (
                  <button
                    type="button"
                    onClick={() => void handleCopy(idx, msg.content)}
                    className="mt-1 px-1 text-[11px] font-medium text-slate-400 transition hover:text-emerald-700"
                  >
                    {copiedIdx === idx ? 'Tersalin ✓' : 'Salin jawaban'}
                  </button>
                )}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          {error && (
            <div className="mx-4 mb-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={streaming}
              placeholder="Tanya stok, omzet, atau ide promo..."
              className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
            />
            <button
              type="submit"
              disabled={streaming || !input.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:from-emerald-700 hover:to-teal-700 disabled:opacity-50"
            >
              {streaming ? 'Mengirim...' : 'Kirim'}
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Tutup Chatbot AI' : 'Buka Chatbot AI'}
        className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2.5 rounded-full bg-gradient-to-r from-slate-900 via-emerald-800 to-teal-700 px-4 py-3 text-sm font-semibold text-white shadow-xl shadow-slate-900/25 ring-2 ring-white transition hover:scale-[1.03] hover:from-emerald-700 hover:to-teal-600 active:scale-[0.98]"
      >
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-75" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-300" />
        </span>
        <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 9.75a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375m-13.5 3.01c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.184-4.183a1.14 1.14 0 01.778-.332 48.294 48.294 0 005.83-.498c1.585-.233 2.708-1.626 2.708-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z" />
        </svg>
        <span>{isOpen ? 'Tutup AI' : 'Chatbot AI'}</span>
      </button>
    </>
  );
}
