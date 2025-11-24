
export enum GameStatus {
  LANDING = 'LANDING',
  READING = 'READING',
  PLAYING = 'PLAYING',
  FINISHED = 'FINISHED'
}

export interface Vitals {
  hr: number;
  bpSys: number;
  bpDia: number;
  spo2: number;
  rr: number;
  temp: number;
  rhythm: string; // e.g., "Sinus Rhythm", "AFib"
}

export interface ABG {
  ph: number;
  pco2: number;
  po2: number;
  hco3: number;
  be: number;
  lac?: number;
}

export interface ScoreItem {
  id: string;
  description: string;
  score: 0 | 1 | 2;
  maxScore: 2;
  reason?: string;
}

export interface SimulationState {
  vitals: Vitals;
  abg: ABG | null;
  condition: 'stable' | 'deteriorating' | 'critical' | 'improving' | 'recovered';
  alarmLevel: 0 | 1 | 2 | 3; // 0=none, 1=low, 2=med, 3=high
  feedbackMessage: string; // The "DM" voice
  scoreDelta?: number; // Points gained in last turn
  scoreBreakdown?: ScoreItem[]; // Final detailed report
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'system';
  text: string;
  timestamp: Date;
}

export interface Scenario {
  title: string;
  description: string;
  initialVitals: Vitals;
  checklist: string[]; // List of required actions for this specific scenario
}
