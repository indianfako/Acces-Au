import { useState, useRef, useCallback, useEffect } from 'react';
import { createPcmBlob, decodeAudioData, base64ToUint8Array, AUDIO_SAMPLE_RATE, INPUT_SAMPLE_RATE } from '../utils/audio';

interface UseLiveApiReturn {
  isConnected: boolean;
  isTalking: boolean; // Is the user talking or model talking
  connect: () => Promise<void>;
  disconnect: () => void;
  error: string | null;
  volume: number; // For visualization
}

export const useLiveApi = (): UseLiveApiReturn => {
  const [isConnected, setIsConnected] = useState(false);
  const [isTalking, setIsTalking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [volume, setVolume] = useState(0);

  // Refs for audio handling to avoid re-renders
  const audioContextRef = useRef<AudioContext | null>(null);
  const inputContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  
  // Playback queue
  const nextStartTimeRef = useRef<number>(0);
  const sourceNodesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  // WebSocket client to server proxy
  const wsRef = useRef<WebSocket | null>(null);

  const disconnect = useCallback(() => {
    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      try { processorRef.current.disconnect(); } catch {}
      processorRef.current = null;
    }
    if (sourceRef.current) {
      try { sourceRef.current.disconnect(); } catch {}
      sourceRef.current = null;
    }

    if (wsRef.current) {
      const ws = wsRef.current;
      wsRef.current = null;
      ws.onopen = null;
      ws.onmessage = null;
      ws.onerror = null;
      ws.onclose = null;
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        ws.close();
      }
    }

    // Stop all audio sources
    sourceNodesRef.current.forEach(node => {
      try { node.stop(); } catch {}
    });
    sourceNodesRef.current.clear();

    // Close Audio Contexts
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    if (inputContextRef.current) {
      inputContextRef.current.close().catch(() => {});
      inputContextRef.current = null;
    }

    // Stop Stream
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }

    setIsConnected(false);
    setIsTalking(false);
    setVolume(0);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  const connect = useCallback(async () => {
    setError(null);

    try {
      // 1. Setup Audio Input
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      inputContextRef.current = new AudioCtx({ sampleRate: INPUT_SAMPLE_RATE });
      const inputCtx = inputContextRef.current;

      // 2. Setup Audio Output
      audioContextRef.current = new AudioCtx({ sampleRate: AUDIO_SAMPLE_RATE });
      const outputCtx = audioContextRef.current;
      const outputGain = outputCtx.createGain();
      outputGain.connect(outputCtx.destination); // Connect to speakers

      nextStartTimeRef.current = outputCtx.currentTime;

      // 3. Connect to server WebSocket proxy for Gemini Live
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/api/live`);
      wsRef.current = ws;

      ws.onmessage = async (event) => {
        try {
          const msg = JSON.parse(event.data);

          if (msg.type === 'ready') {
            console.log('Gemini Live Connected');
            setIsConnected(true);

            // Start Processing Audio Input
            const source = inputCtx.createMediaStreamSource(stream);
            sourceRef.current = source;

            const processor = inputCtx.createScriptProcessor(4096, 1, 1);
            processorRef.current = processor;

            processor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);

              // Calculate volume for viz
              let sum = 0;
              for (let i = 0; i < inputData.length; i++) sum += inputData[i] * inputData[i];
              setVolume(Math.sqrt(sum / inputData.length));

              if (wsRef.current?.readyState === WebSocket.OPEN) {
                const pcmBlob = createPcmBlob(inputData);
                wsRef.current.send(JSON.stringify({ audio: pcmBlob.data }));
              }
            };

            source.connect(processor);
            processor.connect(inputCtx.destination);
          } else if (msg.type === 'audio' && typeof msg.audio === 'string' && outputCtx) {
            setIsTalking(true);
            try {
              const bytes = base64ToUint8Array(msg.audio);
              const buffer = await decodeAudioData(bytes, outputCtx);

              const source = outputCtx.createBufferSource();
              source.buffer = buffer;
              source.connect(outputGain);

              // Schedule playback
              const now = outputCtx.currentTime;
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, now);

              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += buffer.duration;

              sourceNodesRef.current.add(source);
              source.onended = () => {
                sourceNodesRef.current.delete(source);
                if (sourceNodesRef.current.size === 0) {
                  setIsTalking(false);
                }
              };
            } catch (err) {
              console.error("Error decoding audio", err);
            }
          } else if (msg.type === 'interrupted') {
            sourceNodesRef.current.forEach(node => {
              try { node.stop(); } catch {}
            });
            sourceNodesRef.current.clear();
            nextStartTimeRef.current = outputCtx?.currentTime || 0;
            setIsTalking(false);
          } else if (msg.type === 'error') {
            setError(msg.error || "Connection error. Please try again.");
            disconnect();
          }
        } catch (err) {
          console.error("Error handling server Live message", err);
        }
      };

      ws.onclose = () => {
        console.log('Gemini Live Closed');
        disconnect();
      };

      ws.onerror = (e) => {
        console.error('Gemini Live Error', e);
        setError("Connection error. Please try again.");
        disconnect();
      };
    } catch (err) {
      console.error("Failed to connect", err);
      setError("Failed to access microphone or connect.");
      disconnect();
    }
  }, [disconnect]);

  return {
    isConnected,
    isTalking,
    connect,
    disconnect,
    error,
    volume
  };
};
