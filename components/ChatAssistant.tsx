import React, { useState, useRef, useEffect } from 'react';
import { ChatMessage } from '../types';

const ChatAssistant: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
        id: '1',
        role: 'model',
        text: 'Hello! I am your accessibility assistant. You can type questions here, or use the microphone to dictate text.',
        timestamp: new Date()
    }
  ]);
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Speech to Text (Browser Native)
  const toggleListening = () => {
    if (isListening) {
        recognitionRef.current?.stop();
        setIsListening(false);
        return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.lang = 'en-US';
        recognition.interimResults = false;

        recognition.onstart = () => setIsListening(true);
        recognition.onend = () => setIsListening(false);
        recognition.onresult = (event: any) => {
            const transcript = event.results[0][0].transcript;
            setInputText(prev => prev + (prev ? ' ' : '') + transcript);
        };
        
        recognitionRef.current = recognition;
        recognition.start();
    } else {
        alert("Speech recognition not supported in this browser.");
    }
  };

  const sendMessage = async () => {
    if (!inputText.trim() || isLoading) return;

    const history = messages
      .filter((m) => m.id !== '1')
      .map((m) => ({ role: m.role, text: m.text }));

    const userMsg: ChatMessage = {
        id: Date.now().toString(),
        role: 'user',
        text: inputText,
        timestamp: new Date()
    };
    setMessages(prev => [...prev, userMsg]);
    setInputText("");
    setIsLoading(true);

    const modelMsgId = (Date.now() + 1).toString();
    let hasCreatedModelMsg = false;
    let accumulatedText = "";

    try {
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                message: userMsg.text,
                history,
            }),
        });

        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData.error || 'Failed to send message.');
        }

        const reader = response.body?.getReader();
        if (!reader) {
            throw new Error('Streaming response is unavailable.');
        }

        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() ?? "";

            for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed.startsWith('data:')) continue;
                const jsonStr = trimmed.slice(5).trim();
                if (!jsonStr) continue;

                const event = JSON.parse(jsonStr);
                if (event.error) {
                    throw new Error(event.error);
                }
                if (typeof event.text === 'string' && event.text.length > 0) {
                    accumulatedText += event.text;
                    if (!hasCreatedModelMsg) {
                        hasCreatedModelMsg = true;
                        setIsLoading(false);
                        setMessages(prev => [
                            ...prev,
                            {
                                id: modelMsgId,
                                role: 'model',
                                text: accumulatedText,
                                timestamp: new Date(),
                            },
                        ]);
                    } else {
                        setMessages(prev =>
                            prev.map(msg =>
                                msg.id === modelMsgId ? { ...msg, text: accumulatedText } : msg
                            )
                        );
                    }
                }
            }
        }

        if (!hasCreatedModelMsg) {
            const modelMsg: ChatMessage = {
                id: modelMsgId,
                role: 'model',
                text: "I couldn't generate a response.",
                timestamp: new Date()
            };
            setMessages(prev => [...prev, modelMsg]);
        }
    } catch (e) {
        console.error(e);
        if (!hasCreatedModelMsg) {
            const errorMsg: ChatMessage = {
                id: modelMsgId,
                role: 'model',
                text: "Sorry, I encountered an error. Please try again.",
                timestamp: new Date()
            };
            setMessages(prev => [...prev, errorMsg]);
        }
    } finally {
        setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          sendMessage();
      }
  };

  return (
    <div className="flex flex-col h-full bg-slate-50">
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((msg) => (
                <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[85%] p-4 rounded-2xl text-lg leading-relaxed ${
                        msg.role === 'user' 
                        ? 'bg-blue-600 text-white rounded-br-none' 
                        : 'bg-white border border-slate-200 text-slate-800 rounded-bl-none shadow-sm'
                    }`}>
                        {msg.text}
                    </div>
                </div>
            ))}
            <div ref={messagesEndRef} />
            {isLoading && (
                 <div className="flex justify-start">
                    <div className="bg-white border border-slate-200 p-4 rounded-2xl rounded-bl-none shadow-sm">
                        <div className="flex space-x-2">
                            <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                            <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                            <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                        </div>
                    </div>
                 </div>
            )}
        </div>

        <div className="p-4 bg-white border-t border-slate-200">
            <div className="flex items-center gap-2">
                <button 
                    onClick={toggleListening}
                    className={`p-3 rounded-full transition-colors ${isListening ? 'bg-red-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                    aria-label="Toggle Microphone"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                    </svg>
                </button>
                <div className="flex-1 relative">
                    <input
                        type="text"
                        value={inputText}
                        onChange={(e) => setInputText(e.target.value)}
                        onKeyDown={handleKeyPress}
                        placeholder="Type a message..."
                        className="w-full pl-4 pr-12 py-3 bg-slate-100 rounded-full border-none focus:ring-2 focus:ring-blue-500 text-lg"
                    />
                    <button 
                        onClick={sendMessage}
                        disabled={!inputText.trim() || isLoading}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-blue-600 text-white rounded-full disabled:opacity-50 hover:bg-blue-700 transition-colors"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                            <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
                        </svg>
                    </button>
                </div>
            </div>
        </div>
    </div>
  );
};

export default ChatAssistant;