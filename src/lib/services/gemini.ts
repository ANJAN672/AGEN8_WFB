interface GeminiMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export class GeminiService {
  private apiKey: string;
  private apiUrl: string;
  private defaultModel: string;

  constructor() {
    this.apiKey = import.meta.env.VITE_GEMINI_API_KEY || '';
    this.apiUrl = import.meta.env.VITE_GEMINI_API_URL || 'https://generativelanguage.googleapis.com/v1beta';
    this.defaultModel = import.meta.env.VITE_DEFAULT_MODEL || 'gemini-2.0-flash';
  }

  isConfigured(): boolean {
    return !!this.apiKey;
  }

  async chat(messages: GeminiMessage[], options: { model?: string; temperature?: number; maxTokens?: number } = {}) {
    if (!this.apiKey) throw new Error('Gemini API key not configured.');

    const { model = this.defaultModel, temperature = 0.7, maxTokens = 1000 } = options;

    const system = messages.find(m => m.role === 'system');
    const rest = messages.filter(m => m.role !== 'system');

    const body: any = {
      contents: rest.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
      generationConfig: { temperature, maxOutputTokens: maxTokens },
    };

    if (system) {
      // Prepend system as first user content when systemInstruction unsupported universally
      if (body.contents.length > 0) body.contents[0].parts[0].text = `${system.content}\n\n${body.contents[0].parts[0].text}`;
      else body.contents.unshift({ role: 'user', parts: [{ text: system.content }] });
    }

    const res = await fetch(`${this.apiUrl}/models/${model}:generateContent?key=${this.apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || res.statusText);
    }
    const json = await res.json();
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text || '';
    return { content: text };
  }

  async chatStream(messages: GeminiMessage[], onChunk: (c: string) => void, options: { model?: string; temperature?: number; maxTokens?: number } = {}) {
    // No official SSE; simple non-stream fallback by chunking
    const res = await this.chat(messages, options);
    const text = res.content || '';
    // fake chunks
    const chunk = Math.ceil(text.length / 20);
    let i = 0;
    while (i < text.length) {
      onChunk(text.slice(i, i + chunk));
      await new Promise(r => setTimeout(r, 10));
      i += chunk;
    }
  }
}

export const geminiService = new GeminiService();