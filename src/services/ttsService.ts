/**
 * Text-to-Speech service for vocalizing student sign language gestures
 * Configured specifically for natural, clear female voice output
 */
class TTSService {
  private synth: SpeechSynthesis | null = null;
  private voices: SpeechSynthesisVoice[] = [];
  private isEnabled = true;

  // Recognized female voice indicators across Windows, macOS, Chrome, Edge, and iOS
  private readonly femaleKeywords = [
    'female',
    'woman',
    'girl',
    'heera',     // Microsoft Heera (English - India)
    'kalpana',   // Microsoft Kalpana (Hindi - India)
    'veena',     // macOS / iOS Veena (English - India)
    'neerja',    // Microsoft Neerja (English - India Online Natural)
    'swara',     // Microsoft Swara (Hindi - India Online Natural)
    'zira',      // Microsoft Zira (English - US)
    'jenny',     // Microsoft Jenny (English - US Natural)
    'aria',      // Microsoft Aria (English - US Natural)
    'samantha',  // macOS Samantha
    'victoria',  // macOS Victoria
    'karen',     // macOS Karen (Australian English)
    'moira',     // macOS Moira
    'tessa',     // macOS Tessa
    'fiona',     // macOS Fiona
    'aditi',     // Google Aditi
    'priya',     // Priya
    'sangeeta',  // Sangeeta
    'kavya',     // Kavya
    'eva',       // Windows Eva
  ];

  private readonly maleKeywords = [
    'male',
    'david',
    'ravi',
    'mark',
    'george',
    'richard',
    'guy',
    'hemant',
    'madhav',
    'prabhat',
    'stefan',
  ];

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.synth = window.speechSynthesis;
      this.loadVoices();
      if (this.synth.onvoiceschanged !== undefined) {
        this.synth.onvoiceschanged = () => this.loadVoices();
      }
    }
  }

  private loadVoices(): void {
    if (!this.synth) return;
    this.voices = this.synth.getVoices();
  }

  /**
   * Selects the highest quality female voice available on the host system
   */
  private selectFemaleVoice(lang = 'en-IN'): SpeechSynthesisVoice | null {
    if (!this.voices || this.voices.length === 0) {
      this.loadVoices();
    }
    if (this.voices.length === 0) return null;

    const isExplicitMale = (name: string) => {
      const lower = name.toLowerCase();
      return this.maleKeywords.some((k) => lower.includes(k));
    };

    const isExplicitFemale = (name: string) => {
      const lower = name.toLowerCase();
      return this.femaleKeywords.some((k) => lower.includes(k));
    };

    // 1. Priority 1: Indian English or Hindi Female voice matching requested lang
    const indianFemale = this.voices.find((v) => {
      const name = v.name.toLowerCase();
      const voiceLang = v.lang.toLowerCase();
      const isTargetLang = voiceLang.includes(lang.toLowerCase()) || voiceLang.includes('in') || name.includes('india');
      return isTargetLang && isExplicitFemale(v.name) && !isExplicitMale(v.name);
    });
    if (indianFemale) return indianFemale;

    // 2. Priority 2: Any English Female voice (e.g. Zira, Jenny, Aria, Samantha)
    const englishFemale = this.voices.find((v) => {
      const voiceLang = v.lang.toLowerCase();
      return voiceLang.startsWith('en') && isExplicitFemale(v.name) && !isExplicitMale(v.name);
    });
    if (englishFemale) return englishFemale;

    // 3. Priority 3: Any voice explicitly containing female keywords
    const anyFemale = this.voices.find((v) => isExplicitFemale(v.name) && !isExplicitMale(v.name));
    if (anyFemale) return anyFemale;

    // 4. Priority 4: Non-male English voice
    const nonMaleEnglish = this.voices.find((v) => {
      return v.lang.toLowerCase().startsWith('en') && !isExplicitMale(v.name);
    });
    if (nonMaleEnglish) return nonMaleEnglish;

    // 5. Fallback: First voice
    return this.voices[0] || null;
  }

  public speak(text: string, lang = 'en-IN'): Promise<void> {
    return new Promise((resolve) => {
      if (!this.synth || !this.isEnabled) {
        resolve();
        return;
      }

      // Stop any current utterance
      this.synth.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.95; // clear classroom pacing
      utterance.pitch = 1.18; // distinct, natural female vocal pitch register

      const femaleVoice = this.selectFemaleVoice(lang);
      if (femaleVoice) {
        utterance.voice = femaleVoice;
      }

      utterance.onend = () => resolve();
      utterance.onerror = () => resolve();

      this.synth.speak(utterance);
    });
  }

  public setEnabled(enabled: boolean): void {
    this.isEnabled = enabled;
  }

  public getEnabled(): boolean {
    return this.isEnabled;
  }
}

export const ttsService = new TTSService();
