export enum AppMode {
  HOME = 'HOME',
  VISUAL = 'VISUAL',
  LIVE = 'LIVE',
  CHAT = 'CHAT'
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: Date;
}

export interface AudioConfig {
  sampleRate: number;
  channels: number;
}
