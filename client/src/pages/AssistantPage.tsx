import React, { useState } from 'react';
import { MessageSquareText, Send, Mic, Volume2, Image as ImageIcon } from 'lucide-react';
import { apiFetch } from '../lib/api';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  mode?: string;
}

export function AssistantPage() {
  const [language, setLanguage] = useState<'en' | 'kn' | 'hi'>('en');
  const [input, setInput] = useState('');
  const [imageBase64, setImageBase64] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: 'Hello! Ask me about waste segregation, recycling methods, safe disposal, or nearby verified facilities in English, Kannada (ಕನ್ನಡ), Hindi (हिन्दी), or any other language.'
    }
  ]);
  const [loading, setLoading] = useState(false);

  const sendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!input.trim() && !imageBase64) return;

    const userText = input.trim() || '[Image Question]';
    setMessages(prev => [...prev, { role: 'user', text: userText }]);
    setInput('');
    setLoading(true);

    try {
      const res = await apiFetch<{ reply: string; mode: string }>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ message: userText, language, imageBase64 })
      });
      setMessages(prev => [...prev, { role: 'assistant', text: res.reply, mode: res.mode }]);
      setImageBase64('');
    } catch (err: any) {
      setMessages(prev => [...prev, { role: 'assistant', text: `Error: ${err.message}` }]);
    } finally {
      setLoading(false);
    }
  };

  const startVoiceInput = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Voice input is not supported in this browser.');
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = language === 'kn' ? 'kn-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInput(transcript);
    };
    recognition.start();
  };

  const speakText = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = language === 'kn' ? 'kn-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';
    window.speechSynthesis.speak(utter);
  };

  const handleImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setImageBase64(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <MessageSquareText className="w-6 h-6 text-emerald-700" /> Multilingual AI Waste Assistant
          </h1>
          <p className="text-sm text-slate-600 mt-1">Supports English, Kannada (ಕನ್ನಡ), and Hindi (हिन्दी) with voice & image questions.</p>
        </div>

        <select
          value={language}
          onChange={e => setLanguage(e.target.value as any)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white font-semibold"
        >
          <option value="en">English</option>
          <option value="kn">ಕನ್ನಡ (Kannada)</option>
          <option value="hi">हिन्दी (Hindi)</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col h-[540px]">
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((m, idx) => (
            <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'bg-emerald-700 text-white'
                  : 'bg-slate-100 text-slate-800'
              }`}>
                <div>{m.text}</div>
                {m.role === 'assistant' && (
                  <button
                    type="button"
                    onClick={() => speakText(m.text)}
                    className="mt-2 text-xs text-emerald-700 hover:underline flex items-center gap-1 font-medium"
                  >
                    <Volume2 className="w-3.5 h-3.5" /> Listen
                  </button>
                )}
              </div>
            </div>
          ))}
          {loading && <div className="text-xs text-slate-400">Thinking...</div>}
        </div>

        <form onSubmit={sendMessage} className="p-3 border-t border-slate-200 flex items-center gap-2">
          <button
            type="button"
            onClick={startVoiceInput}
            className="p-2.5 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50"
            title="Voice Input"
          >
            <Mic className="w-4 h-4" />
          </button>

          <label className="p-2.5 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 cursor-pointer" title="Attach Waste Photo">
            <ImageIcon className={`w-4 h-4 ${imageBase64 ? 'text-emerald-700' : ''}`} />
            <input type="file" accept="image/*" onChange={handleImage} className="hidden" />
          </label>

          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder="Ask about recycling, segregation, or nearby centres..."
            className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-600"
          />

          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold flex items-center gap-1.5"
          >
            <Send className="w-4 h-4" /> Send
          </button>
        </form>
      </div>
    </div>
  );
}
