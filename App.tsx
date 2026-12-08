import React, { useState } from 'react';
import { AppMode } from './types';
import VisualAssistant from './components/VisualAssistant';
import LiveCompanion from './components/LiveCompanion';
import ChatAssistant from './components/ChatAssistant';

const App: React.FC = () => {
  const [mode, setMode] = useState<AppMode>(AppMode.HOME);

  const renderContent = () => {
    switch (mode) {
      case AppMode.VISUAL:
        return <VisualAssistant />;
      case AppMode.LIVE:
        return <LiveCompanion />;
      case AppMode.CHAT:
        return <ChatAssistant />;
      case AppMode.HOME:
      default:
        return (
          <div className="flex flex-col h-full p-6 space-y-6 overflow-y-auto">
            <header className="mb-6">
                <h1 className="text-4xl font-extrabold text-slate-800 mb-2">AccessAI</h1>
                <p className="text-xl text-slate-500">Your universal accessibility companion powered by Gemini.</p>
            </header>

            <button 
                onClick={() => setMode(AppMode.VISUAL)}
                className="group flex items-center p-6 bg-white rounded-3xl shadow-lg border-2 border-slate-100 hover:border-blue-500 transition-all active:scale-95"
            >
                <div className="w-16 h-16 rounded-2xl bg-blue-100 flex items-center justify-center text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                </div>
                <div className="ml-6 text-left">
                    <h2 className="text-2xl font-bold text-slate-800">Visual Assistant</h2>
                    <p className="text-slate-500">Describe scenes, read text, and identify objects.</p>
                </div>
            </button>

            <button 
                onClick={() => setMode(AppMode.LIVE)}
                className="group flex items-center p-6 bg-white rounded-3xl shadow-lg border-2 border-slate-100 hover:border-green-500 transition-all active:scale-95"
            >
                <div className="w-16 h-16 rounded-2xl bg-green-100 flex items-center justify-center text-green-600 group-hover:bg-green-600 group-hover:text-white transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                    </svg>
                </div>
                <div className="ml-6 text-left">
                    <h2 className="text-2xl font-bold text-slate-800">Live Companion</h2>
                    <p className="text-slate-500">Real-time conversational voice assistance.</p>
                </div>
            </button>

            <button 
                onClick={() => setMode(AppMode.CHAT)}
                className="group flex items-center p-6 bg-white rounded-3xl shadow-lg border-2 border-slate-100 hover:border-purple-500 transition-all active:scale-95"
            >
                <div className="w-16 h-16 rounded-2xl bg-purple-100 flex items-center justify-center text-purple-600 group-hover:bg-purple-600 group-hover:text-white transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                         <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                    </svg>
                </div>
                <div className="ml-6 text-left">
                    <h2 className="text-2xl font-bold text-slate-800">Chat Assistant</h2>
                    <p className="text-slate-500">Ask questions and get help via text.</p>
                </div>
            </button>
            
            <div className="mt-auto pt-6 text-center text-slate-400 text-sm">
                AccessAI v1.0 • Powered by Gemini
            </div>
          </div>
        );
    }
  };

  return (
    <div className="flex flex-col h-full max-w-2xl mx-auto bg-slate-50 shadow-2xl relative">
        {mode !== AppMode.HOME && (
            <div className="absolute top-4 left-4 z-50">
                <button 
                    onClick={() => setMode(AppMode.HOME)}
                    className="p-3 bg-white/90 backdrop-blur rounded-full shadow-lg border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                    </svg>
                </button>
            </div>
        )}
        <div className="flex-1 overflow-hidden h-full relative">
            {renderContent()}
        </div>
    </div>
  );
};

export default App;