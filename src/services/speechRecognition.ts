// Web Speech API interface declarations for browser compatibility
interface SpeechRecognitionErrorEvent extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultItem {
  isFinal: boolean;
  length: number;
  item(index: number): SpeechRecognitionAlternative;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionResultList {
  length: number;
  item(index: number): SpeechRecognitionResultItem;
  [index: number]: SpeechRecognitionResultItem;
}

interface SpeechRecognitionEventInit extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

interface IWindowSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onresult: ((event: SpeechRecognitionEventInit) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: {
      new (): IWindowSpeechRecognition;
    };
    webkitSpeechRecognition?: {
      new (): IWindowSpeechRecognition;
    };
  }
}

export type STTProvider = 'web-speech' | 'deepgram-live';

export interface SpeechTranscriptCallback {
  (text: string, isFinal: boolean, confidence: number): void;
}

export class ClassroomSpeechService {
  private recognition: IWindowSpeechRecognition | null = null;
  private isListening = false;
  private shouldKeepListening = false;
  private currentLanguage = 'en-IN'; // Default Indian English
  private callback: SpeechTranscriptCallback | null = null;
  private onErrorCallback: ((error: string) => void) | null = null;
  private onStateChangeCallback: ((active: boolean) => void) | null = null;

  constructor() {
    this.initRecognition();
  }

  private initRecognition(): boolean {
    const SpeechConstructor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechConstructor) {
      console.warn('Speech Recognition API not supported in this browser.');
      return false;
    }

    try {
      this.recognition = new SpeechConstructor();
      this.recognition.continuous = true;
      this.recognition.interimResults = true;
      this.recognition.lang = this.currentLanguage;
      this.recognition.maxAlternatives = 1;

      this.recognition.onstart = () => {
        this.isListening = true;
        this.onStateChangeCallback?.(true);
      };

      this.recognition.onend = () => {
        this.isListening = false;
        this.onStateChangeCallback?.(false);
        // Automatically restart if user hasn't explicitly stopped listening
        if (this.shouldKeepListening) {
          setTimeout(() => {
            if (this.shouldKeepListening) {
              try {
                this.recognition?.start();
              } catch (e) {
                console.debug('Recognition restart attempt:', e);
              }
            }
          }, 300);
        }
      };

      this.recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
        // 'no-speech' is normal when teacher pauses
        if (event.error !== 'no-speech') {
          console.warn('Speech recognition error:', event.error);
          this.onErrorCallback?.(`Microphone error: ${event.error}`);
        }
      };

      this.recognition.onresult = (event: SpeechRecognitionEventInit) => {
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const result = event.results[i];
          const text = result[0].transcript.trim();
          const confidence = result[0].confidence || 0.90;
          const isFinal = result.isFinal;

          if (text) {
            this.callback?.(text, isFinal, confidence);
          }
        }
      };

      return true;
    } catch (e) {
      console.error('Failed to initialize speech recognition:', e);
      return false;
    }
  }

  public setLanguage(langCode: string): void {
    this.currentLanguage = langCode;
    if (this.recognition) {
      this.recognition.lang = langCode;
      if (this.isListening) {
        // Restart with new language
        this.stop();
        setTimeout(() => this.start(), 200);
      }
    }
  }

  public getLanguage(): string {
    return this.currentLanguage;
  }

  public isSupported(): boolean {
    return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  public start(): boolean {
    if (!this.recognition) {
      const initialized = this.initRecognition();
      if (!initialized) return false;
    }

    try {
      this.shouldKeepListening = true;
      this.recognition?.start();
      return true;
    } catch (e) {
      console.debug('Speech recognition already started or busy:', e);
      return false;
    }
  }

  public stop(): void {
    this.shouldKeepListening = false;
    try {
      this.recognition?.stop();
    } catch (e) {
      console.debug('Error stopping recognition:', e);
    }
    this.isListening = false;
    this.onStateChangeCallback?.(false);
  }

  public onTranscript(cb: SpeechTranscriptCallback): void {
    this.callback = cb;
  }

  public onError(cb: (error: string) => void): void {
    this.onErrorCallback = cb;
  }

  public onStateChange(cb: (active: boolean) => void): void {
    this.onStateChangeCallback = cb;
  }

  public getStatus(): boolean {
    return this.isListening;
  }
}

export const speechService = new ClassroomSpeechService();
