import React from 'react';
import { useLiveApi } from '../hooks/useLiveApi';

const LiveCompanion: React.FC = () => {
  const { isConnected, connect, disconnect, volume, isTalking, error } = useLiveApi();

  // Simple visualizer based on volume
  const size = Math.min(150, 50 + volume * 500);
  const pulseColor = isTalking ? 'bg-green-500' : 'bg-blue-500';

  return (
    <div className="flex flex-col h-full bg-slate-50 p-6 items-center justify-center relative overflow-hidden">
      {/* Background Circles */}
      <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-20 transition-all duration-100 ${pulseColor}`} 
           style={{ width: `${size * 3}px`, height: `${size * 3}px` }} />
      <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-40 transition-all duration-100 ${pulseColor}`} 
           style={{ width: `${size * 2}px`, height: `${size * 2}px` }} />

      {/* Main Status Circle */}
      <div className="z-10 flex flex-col items-center">
        <div className={`relative w-40 h-40 rounded-full flex items-center justify-center shadow-2xl transition-all duration-500 ${isConnected ? 'bg-white' : 'bg-slate-200'}`}>
             <div className={`w-32 h-32 rounded-full transition-all duration-100 ${isConnected ? pulseColor : 'bg-slate-400'}`} 
                  style={{ transform: isConnected ? `scale(${1 + volume * 2})` : 'scale(1)'}}
             />
             <div className="absolute inset-0 flex items-center justify-center">
                {isConnected ? (
                    isTalking ? (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-white animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                           <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                        </svg>
                    ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                             <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                        </svg>
                    )
                ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                    </svg>
                )}
             </div>
        </div>

        <div className="mt-12 text-center">
            <h2 className="text-2xl font-bold text-slate-800 mb-2">
                {isConnected ? (isTalking ? "AccessAI is Speaking..." : "Listening...") : "Live Companion"}
            </h2>
            <p className="text-slate-500 max-w-xs mx-auto mb-8">
                {isConnected 
                    ? "Speak freely. I can help with real-time conversations, questions, or guidance."
                    : "Connect to start a real-time voice conversation."}
            </p>

            {error && (
                <div className="bg-red-50 text-red-600 px-4 py-2 rounded-lg mb-4 border border-red-200">
                    {error}
                </div>
            )}

            <button
                onClick={isConnected ? disconnect : connect}
                className={`px-12 py-4 rounded-full font-bold text-lg shadow-xl transition-all transform active:scale-95 ${
                    isConnected 
                    ? 'bg-red-500 hover:bg-red-600 text-white' 
                    : 'bg-blue-600 hover:bg-blue-700 text-white'
                }`}
            >
                {isConnected ? "End Session" : "Start Live Session"}
            </button>
        </div>
      </div>
    </div>
  );
};

export default LiveCompanion;