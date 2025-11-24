// A simple synthesizer for medical alarms to avoid external assets

class AudioService {
  private ctx: AudioContext | null = null;
  private oscillator: OscillatorNode | null = null;
  private gainNode: GainNode | null = null;
  private intervalId: number | null = null;
  private isMuted: boolean = false;
  private currentLevel: number = 0;

  constructor() {
    // AudioContext must be initialized after user interaction
  }

  init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
  }

  setMute(mute: boolean) {
    this.isMuted = mute;
    if (this.ctx && this.ctx.state === 'suspended' && !mute) {
      this.ctx.resume();
    }
    this.updateAlarm();
  }

  setAlarmLevel(level: number) {
    // Level 0: Off
    // Level 1: Low priority (slow beep)
    // Level 2: Medium (faster)
    // Level 3: High (urgent, continuous bursts)
    if (this.currentLevel === level) return;
    this.currentLevel = level;
    this.updateAlarm();
  }

  private updateAlarm() {
    this.stopAlarm();
    
    if (this.isMuted || this.currentLevel === 0 || !this.ctx) return;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    
    // Create nodes
    this.oscillator = this.ctx.createOscillator();
    this.gainNode = this.ctx.createGain();
    
    this.oscillator.connect(this.gainNode);
    this.gainNode.connect(this.ctx.destination);

    // Alarm Characteristics
    let frequency = 880; // A5
    let beepDuration = 0.2;
    let gapDuration = 0.2;
    let burstCount = 1;

    if (this.currentLevel === 1) {
      frequency = 440; // A4
      beepDuration = 0.5;
      gapDuration = 2.0;
      burstCount = 1;
    } else if (this.currentLevel === 2) {
      frequency = 660; // E5
      beepDuration = 0.3;
      gapDuration = 1.0;
      burstCount = 2;
    } else if (this.currentLevel === 3) {
      frequency = 980; // B5
      beepDuration = 0.15;
      gapDuration = 0.1;
      burstCount = 3; // Rapid bursts
    }

    this.oscillator.type = 'square';
    this.oscillator.frequency.value = frequency;

    // Schedule beeps using gain envelope
    // We can't schedule infinite beeps easily with Web Audio without a loop.
    // For simplicity, we use setInterval to re-trigger a burst pattern if needed,
    // or just schedule the oscillator to pulse.
    
    // Better approach for React loop: Use a simple pulse via gain
    this.gainNode.gain.setValueAtTime(0, now);

    const playBurst = () => {
        if (!this.ctx || !this.gainNode || this.isMuted || this.currentLevel === 0) return;
        const t = this.ctx.currentTime;
        
        // Simple Beep logic
        this.gainNode.gain.cancelScheduledValues(t);
        this.gainNode.gain.setValueAtTime(0, t);
        
        if (this.currentLevel === 3) {
           // High urgency: Beep-Beep-Beep ... pause ...
           this.gainNode.gain.linearRampToValueAtTime(0.3, t + 0.05);
           this.gainNode.gain.linearRampToValueAtTime(0, t + 0.15);
           
           this.gainNode.gain.linearRampToValueAtTime(0.3, t + 0.25);
           this.gainNode.gain.linearRampToValueAtTime(0, t + 0.35);

           this.gainNode.gain.linearRampToValueAtTime(0.3, t + 0.45);
           this.gainNode.gain.linearRampToValueAtTime(0, t + 0.55);
        } else if (this.currentLevel === 2) {
           // Med: Beep-Beep ... pause ...
           this.gainNode.gain.linearRampToValueAtTime(0.2, t + 0.05);
           this.gainNode.gain.linearRampToValueAtTime(0, t + 0.3);
           
           this.gainNode.gain.linearRampToValueAtTime(0.2, t + 0.4);
           this.gainNode.gain.linearRampToValueAtTime(0, t + 0.7);
        } else {
           // Low: Beep ... long pause
           this.gainNode.gain.linearRampToValueAtTime(0.1, t + 0.05);
           this.gainNode.gain.linearRampToValueAtTime(0, t + 0.5);
        }
    }

    this.oscillator.start();
    playBurst();
    
    // Repeat intervals based on urgency
    const intervalTime = this.currentLevel === 3 ? 1000 : (this.currentLevel === 2 ? 2000 : 4000);
    
    this.intervalId = window.setInterval(playBurst, intervalTime);
  }

  private stopAlarm() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.oscillator) {
      try {
        this.oscillator.stop();
        this.oscillator.disconnect();
      } catch (e) { /* ignore */ }
      this.oscillator = null;
    }
    if (this.gainNode) {
      this.gainNode.disconnect();
      this.gainNode = null;
    }
  }
}

export const audioService = new AudioService();
