import React, { useRef, useState, useEffect } from 'react';

const VisualAssistant: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [analysis, setAnalysis] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Start Camera
  const startCamera = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment' } 
      });
      setStream(s);
      if (videoRef.current) {
        videoRef.current.srcObject = s;
      }
      setError(null);
    } catch (e) {
      setError("Could not access camera.");
    }
  };

  // Stop Camera
  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach(t => t.stop());
      }
    };
  }, [stream]);

  const captureAndAnalyze = async (prompt: string) => {
    if (!videoRef.current || !canvasRef.current) return;
    
    setIsLoading(true);
    setAnalysis("");
    setError(null);
    
    try {
      const vid = videoRef.current;
      const cvs = canvasRef.current;

      if (vid.videoWidth === 0 || vid.videoHeight === 0) {
        await new Promise((resolve) => {
          vid.onloadedmetadata = resolve;
          setTimeout(resolve, 500); // fallback timeout
        });
      }

      cvs.width = vid.videoWidth || 640;
      cvs.height = vid.videoHeight || 480;
      const ctx = cvs.getContext('2d');
      if (!ctx) {
        throw new Error("Could not initialize canvas context.");
      }
      
      ctx.drawImage(vid, 0, 0, cvs.width, cvs.height);
      const dataUrl = cvs.toDataURL('image/jpeg', 0.8);
      const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;

      if (!base64Data) {
        throw new Error("Failed to capture image from camera.");
      }

      const response = await fetch('/api/visual/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64Data,
          mimeType: 'image/jpeg',
          prompt,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to analyze image.');
      }

      if (data.text) {
        setAnalysis(data.text);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to analyze image.");
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 text-white p-4">
      <div className="relative flex-1 bg-black rounded-3xl overflow-hidden mb-4 border border-slate-700 shadow-lg">
        {!stream ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center space-y-4 p-6 text-center">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <p className="text-slate-400">Camera access is needed for visual assistance.</p>
            <button 
              onClick={startCamera}
              className="px-6 py-3 bg-blue-600 hover:bg-blue-500 rounded-full font-bold transition-colors"
            >
              Start Camera
            </button>
            {error && <p className="text-red-400 mt-2">{error}</p>}
          </div>
        ) : (
          <video 
            ref={videoRef} 
            autoPlay 
            playsInline 
            muted 
            className="w-full h-full object-cover"
          />
        )}
        <canvas ref={canvasRef} className="hidden" />
        
        {/* Analysis Overlay */}
        {analysis && (
          <div className="absolute bottom-0 left-0 right-0 bg-black/80 backdrop-blur-md p-6 border-t border-slate-700 max-h-[50%] overflow-y-auto">
            <div className="flex justify-between items-start mb-2">
                <h3 className="text-blue-400 font-bold uppercase tracking-wider text-sm">Analysis Result</h3>
                <button onClick={() => setAnalysis("")} className="text-slate-400 hover:text-white">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                    </svg>
                </button>
            </div>
            <p className="text-lg leading-relaxed">{analysis}</p>
          </div>
        )}

        {isLoading && (
           <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
             <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
           </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <button 
          onClick={() => captureAndAnalyze("Describe this scene in detail for a visually impaired person.")}
          disabled={!stream || isLoading}
          className="bg-slate-800 hover:bg-slate-700 text-white p-6 rounded-2xl flex flex-col items-center justify-center transition-all active:scale-95 disabled:opacity-50 border border-slate-700"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 mb-2 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
          </svg>
          <span className="font-semibold text-lg">Describe Scene</span>
        </button>

        <button 
          onClick={() => captureAndAnalyze("Read all the visible text in this image. If there is no text, say 'No text detected'.")}
          disabled={!stream || isLoading}
          className="bg-slate-800 hover:bg-slate-700 text-white p-6 rounded-2xl flex flex-col items-center justify-center transition-all active:scale-95 disabled:opacity-50 border border-slate-700"
        >
           <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 mb-2 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <span className="font-semibold text-lg">Read Text</span>
        </button>
      </div>
    </div>
  );
};

export default VisualAssistant;