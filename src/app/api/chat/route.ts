import { NextRequest, NextResponse } from 'next/server';
import { getGatewayConfig } from '@/lib/gateway/config';

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

async function fetchUmkmLiveContext(
  apiBaseUrl: string,
  authHeader: string | null,
  role: string | null
): Promise<string> {
  if (!authHeader) return '';

  const headers = { Authorization: authHeader };
  const sections: string[] = [];

  try {
    const [dashRes, prodRes, salesRes] = await Promise.all([
      role === 'Pemilik UMKM'
        ? fetch(`${apiBaseUrl}/laporan/dashboard`, {
            headers,
            cache: 'no-store',
            signal: AbortSignal.timeout(4000),
          })
        : Promise.resolve(null),
      fetch(`${apiBaseUrl}/produk`, {
        headers,
        cache: 'no-store',
        signal: AbortSignal.timeout(4000),
      }),
      role === 'Pemilik UMKM'
        ? fetch(`${apiBaseUrl}/laporan/penjualan`, {
            headers,
            cache: 'no-store',
            signal: AbortSignal.timeout(4000),
          })
        : Promise.resolve(null),
    ]);

    if (dashRes?.ok) {
      const dashJson = await dashRes.json();
      if (dashJson?.data) {
        sections.push(`Ringkasan Dashboard UMKM: ${JSON.stringify(dashJson.data)}`);
      }
    }

    if (salesRes?.ok) {
      const salesJson = await salesRes.json();
      if (salesJson?.data) {
        sections.push(
          `Ringkasan Laporan Penjualan: ${JSON.stringify({
            ringkasan: salesJson.data.ringkasan,
            metode_bayar: salesJson.data.metode_bayar,
            produk_terlaris: Array.isArray(salesJson.data.produk_terlaris)
              ? salesJson.data.produk_terlaris.slice(0, 5)
              : [],
          })}`
        );
      }
    }

    if (prodRes.ok) {
      const prodJson = await prodRes.json();
      if (Array.isArray(prodJson?.data)) {
        const compactProducts = prodJson.data.slice(0, 25).map((p: Record<string, unknown>) => ({
          kode: p.kode_produk,
          nama: p.nama_produk,
          kategori: p.nama_kategori,
          harga: p.harga,
          stok: p.stok,
          satuan: p.satuan,
        }));
        sections.push(`Daftar Produk Aktif: ${JSON.stringify(compactProducts)}`);
      }
    }
  } catch {
    // Tetap lanjutkan chat walaupun konteks opsional tidak tersedia
  }

  return sections.join('\n');
}

export async function POST(request: NextRequest) {
  try {
    let body: { messages?: ChatMessage[] };
    try {
      body = (await request.json()) as { messages?: ChatMessage[] };
    } catch {
      return NextResponse.json(
        { success: false, message: 'Body request harus berupa JSON yang valid' },
        { status: 400 }
      );
    }

    const messages = body?.messages;

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json(
        { success: false, message: 'Field messages harus berupa array non-kosong' },
        { status: 400 }
      );
    }

    const hasInvalidMessage = messages.some(
      (m) =>
        !m ||
        typeof m !== 'object' ||
        !['system', 'user', 'assistant'].includes(m.role) ||
        typeof m.content !== 'string' ||
        m.content.trim().length === 0
    );

    if (hasInvalidMessage) {
      return NextResponse.json(
        {
          success: false,
          message: 'Setiap item messages harus memiliki role valid dan content teks non-kosong',
        },
        { status: 400 }
      );
    }

    const config = getGatewayConfig();
    if (!config.openRouterApiKey) {
      return NextResponse.json(
        { success: false, message: 'OPENROUTER_API_KEY belum dikonfigurasi pada server' },
        { status: 500 }
      );
    }

    const authHeader = request.headers.get('authorization');
    const userRole = request.headers.get('x-gateway-user-role');
    const liveContext = await fetchUmkmLiveContext(
      config.fanaposApiBaseUrl,
      authHeader,
      userRole
    );

    const systemPrompt: ChatMessage = {
      role: 'system',
      content: [
        'Anda adalah Asisten AI FanaPOS yang membantu pemilik UMKM dan kasir menganalisis penjualan, stok produk, keuangan usaha, dan rekomendasi operasional dalam Bahasa Indonesia yang ringkas dan jelas.',
        userRole ? `Peran pengguna saat ini: ${userRole}.` : '',
        liveContext
          ? `Gunakan data aktual toko berikut bila relevan dengan pertanyaan pengguna:\n${liveContext}`
          : 'Data toko langsung belum tersedia; berikan jawaban berbasis praktik terbaik pengelolaan kasir UMKM.',
      ]
        .filter(Boolean)
        .join('\n\n'),
    };

    const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.openRouterApiKey}`,
      },
      signal: AbortSignal.timeout(25000),
      body: JSON.stringify({
        model: config.openRouterModel,
        messages: [systemPrompt, ...messages.filter((m) => m.role !== 'system')],
        reasoning: { enabled: false },
        temperature: 0.6,
        max_tokens: 900,
        stream: true,
      }),
    });

    if (!upstream.ok || !upstream.body) {
      const errorText = await upstream.text();
      return NextResponse.json(
        { success: false, message: 'OpenRouter API gagal merespons', error: errorText },
        { status: upstream.status || 502 }
      );
    }

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const reader = upstream.body.getReader();

    const stream = new ReadableStream({
      async start(controller) {
        let buffer = '';
        let emittedContent = false;
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() ?? '';

            for (const rawLine of lines) {
              const trimmed = rawLine.trim();
              if (!trimmed || !trimmed.startsWith('data:')) continue;

              const payload = trimmed.slice(5).trim();
              if (payload === '[DONE]') continue;

              try {
                const parsed = JSON.parse(payload);
                const content = parsed.choices?.[0]?.delta?.content;
                if (content) {
                  emittedContent = true;
                  controller.enqueue(encoder.encode(`data: ${JSON.stringify(content)}\n\n`));
                }
              } catch {
                // Abaikan potongan JSON SSE yang belum lengkap
              }
            }
          }

          if (!emittedContent) {
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify('Maaf, layanan AI belum mengembalikan teks. Silakan coba kirim ulang pertanyaan Anda.')}\n\n`
              )
            );
          }

          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
        } catch (err) {
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify(err instanceof Error ? err.message : 'Stream error')}\n\n`
            )
          );
          controller.close();
        }
      },
    });

    return new NextResponse(stream, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        'X-Accel-Buffering': 'no',
        Connection: 'keep-alive',
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: 'Terjadi kesalahan pada endpoint chatbot',
        error: error instanceof Error ? error.message : 'Internal error',
      },
      { status: 500 }
    );
  }
}
