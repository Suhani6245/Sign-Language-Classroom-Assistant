import type { ISLGesture, RecognizedSignResult } from '../types';

export interface Landmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export type HandLandmarks = Landmark[];
export type PoseLandmarks = Landmark[];

export const ISL_CLASSROOM_DICTIONARY: Record<string, ISLGesture> = {
  NAMASTE: {
    id: 'NAMASTE',
    name: 'Namaste / Greeting',
    englishMeaning: 'Hello / Greetings (Namaste)',
    hindiMeaning: 'नमस्ते / प्रणाम',
    category: 'classroom',
    description: 'Both hands joined together in front of chest with fingers pointing upwards.',
    confidenceThreshold: 0.75,
  },
  QUESTION: {
    id: 'QUESTION',
    name: 'I Have a Question',
    englishMeaning: 'Teacher, I have a doubt/question',
    hindiMeaning: 'मुझे एक प्रश्न / शंका है',
    category: 'classroom',
    description: 'Hand raised high with index finger pointing up or open palm.',
    confidenceThreshold: 0.75,
  },
  YES: {
    id: 'YES',
    name: 'Yes / Understood',
    englishMeaning: 'Yes, I understood',
    hindiMeaning: 'हाँ, समझ आ गया',
    category: 'classroom',
    description: 'Thumbs up gesture with other fingers curled into a fist.',
    confidenceThreshold: 0.80,
  },
  NO: {
    id: 'NO',
    name: 'No / Did Not Understand',
    englishMeaning: 'No, I did not understand',
    hindiMeaning: 'नहीं, समझ नहीं आया',
    category: 'classroom',
    description: 'Index finger pointing up with open palm pushing outward or waving.',
    confidenceThreshold: 0.72,
  },
  HELP: {
    id: 'HELP',
    name: 'Need Help',
    englishMeaning: 'Please help me',
    hindiMeaning: 'कृपया मेरी मदद करें',
    category: 'classroom',
    description: 'One hand flat facing up, the other hand formed as a fist placed on top.',
    confidenceThreshold: 0.70,
  },
  REPEAT: {
    id: 'REPEAT',
    name: 'Please Repeat',
    englishMeaning: 'Could you please repeat that?',
    hindiMeaning: 'कृपया इसे दोबारा दोहराएं',
    category: 'classroom',
    description: 'Index finger moving in circular motion or pointing back and forth.',
    confidenceThreshold: 0.70,
  },
  THANK_YOU: {
    id: 'THANK_YOU',
    name: 'Thank You',
    englishMeaning: 'Thank you teacher',
    hindiMeaning: 'धन्यवाद शिक्षक',
    category: 'classroom',
    description: 'Flat open hand moving outward from the chin/mouth toward the screen.',
    confidenceThreshold: 0.72,
  },
  SLOW_DOWN: {
    id: 'SLOW_DOWN',
    name: 'Slow Down',
    englishMeaning: 'Please speak/teach a bit slower',
    hindiMeaning: 'कृपया थोड़ा धीमे समझाएं',
    category: 'classroom',
    description: 'Both hands with palms facing downward held horizontally.',
    confidenceThreshold: 0.72,
  },
  ALPHABET_A: {
    id: 'ALPHABET_A',
    name: 'ISL Letter A',
    englishMeaning: 'Letter: A',
    hindiMeaning: 'वर्ण: A',
    category: 'finger_alphabet',
    description: 'Fist with thumb resting alongside the curled fingers.',
    confidenceThreshold: 0.75,
  },
  ALPHABET_B: {
    id: 'ALPHABET_B',
    name: 'ISL Letter B',
    englishMeaning: 'Letter: B',
    hindiMeaning: 'वर्ण: B',
    category: 'finger_alphabet',
    description: 'Four fingers pointing straight up together, thumb folded across palm.',
    confidenceThreshold: 0.75,
  },
  ALPHABET_C: {
    id: 'ALPHABET_C',
    name: 'ISL Letter C',
    englishMeaning: 'Letter: C',
    hindiMeaning: 'वर्ण: C',
    category: 'finger_alphabet',
    description: 'Curved hand resembling the letter C.',
    confidenceThreshold: 0.75,
  },
  ALPHABET_L: {
    id: 'ALPHABET_L',
    name: 'ISL Letter L',
    englishMeaning: 'Letter: L',
    hindiMeaning: 'वर्ण: L',
    category: 'finger_alphabet',
    description: 'Thumb and index finger extended at a 90 degree angle (L shape).',
    confidenceThreshold: 0.78,
  },
  NUMBER_1: {
    id: 'NUMBER_1',
    name: 'Number 1',
    englishMeaning: 'Number: 1',
    hindiMeaning: 'संख्या: 1',
    category: 'number',
    description: 'Only index finger pointing straight up.',
    confidenceThreshold: 0.80,
  },
  NUMBER_2: {
    id: 'NUMBER_2',
    name: 'Number 2',
    englishMeaning: 'Number: 2 (V sign)',
    hindiMeaning: 'संख्या: 2',
    category: 'number',
    description: 'Index and middle fingers extended in a V shape.',
    confidenceThreshold: 0.80,
  },
  NUMBER_3: {
    id: 'NUMBER_3',
    name: 'Number 3',
    englishMeaning: 'Number: 3',
    hindiMeaning: 'संख्या: 3',
    category: 'number',
    description: 'Index, middle, and ring fingers extended straight up.',
    confidenceThreshold: 0.80,
  },
  NUMBER_5: {
    id: 'NUMBER_5',
    name: 'Number 5',
    englishMeaning: 'Number: 5 (Open Hand)',
    hindiMeaning: 'संख्या: 5 (खुला हाथ)',
    category: 'number',
    description: 'All 5 fingers extended open.',
    confidenceThreshold: 0.80,
  },
};

/**
 * Calculates Euclidean distance between two 3D landmarks
 */
export function getDistance(p1: Landmark, p2: Landmark): number {
  return Math.sqrt(
    Math.pow(p1.x - p2.x, 2) +
    Math.pow(p1.y - p2.y, 2) +
    Math.pow(p1.z - p2.z, 2)
  );
}

/**
 * Rotation-invariant finger extension checker
 * Compares fingertip distance from wrist against MCP and PIP distances
 */
export function isFingerExtended(hand: HandLandmarks, fingerTipIdx: number, fingerMcpIdx: number): boolean {
  const wrist = hand[0];
  const tip = hand[fingerTipIdx];
  const pip = hand[fingerTipIdx - 2];
  const mcp = hand[fingerMcpIdx];

  const distTip = getDistance(wrist, tip);
  const distPip = getDistance(wrist, pip);
  const distMcp = getDistance(wrist, mcp);

  // Finger is extended if tip is substantially further from wrist than PIP and MCP
  return distTip > distPip * 1.15 && distTip > distMcp * 1.30;
}

/**
 * Checks if thumb is extended away from palm
 */
export function isThumbExtended(hand: HandLandmarks): boolean {
  const wrist = hand[0];
  const thumbTip = hand[4];
  const thumbMcp = hand[2];
  const pinkyMcp = hand[17];
  const indexMcp = hand[5];

  const distTipToPinky = getDistance(thumbTip, pinkyMcp);
  const distMcpToPinky = getDistance(thumbMcp, pinkyMcp);
  const distTipToWrist = getDistance(thumbTip, wrist);
  const distMcpToWrist = getDistance(thumbMcp, wrist);
  const distTipToIndex = getDistance(thumbTip, indexMcp);

  return distTipToPinky > distMcpToPinky * 1.18 && 
         distTipToWrist > distMcpToWrist * 1.15 &&
         distTipToIndex > 0.08;
}

/**
 * Conservative static hand-shape matcher. This is not a full ISL translation model.
 */
export class ISLClassifier {
  private historyBuffer: string[] = [];
  private readonly bufferSize = 6;
  private readonly minConsistentFrames = 5;
  private lastTriggeredSign: string | null = null;
  private neutralFrameCount = 0;

  public evaluate(hands: HandLandmarks[], pose?: PoseLandmarks | null): RecognizedSignResult | null {
    if (!hands || hands.length === 0) {
      this.historyBuffer = [];
      this.neutralFrameCount++;
      if (this.neutralFrameCount >= 3) {
        this.lastTriggeredSign = null;
      }
      return null;
    }

    if (hands.some((hand) =>
      hand.length < 21 || hand.some((point) =>
        !Number.isFinite(point.x) || !Number.isFinite(point.y) || !Number.isFinite(point.z)
      )
    )) {
      return this.recordFrame(null);
    }

    // Verify palm size to filter out noise or hands too far away
    const primaryHand = hands[0];
    const palmLength = getDistance(primaryHand[0], primaryHand[9]);
    if (palmLength < 0.045) {
      this.recordFrame(null);
      return null;
    }

    // Extract key upper-body landmarks if body pose is tracked
    let noseY: number | null = null;

    if (pose && pose.length >= 13) {
      const nose = pose[0];
      if (nose) {
        noseY = nose.y;
      }
    }

    let detectedKey: string | null = null;
    // --- TWO-HANDED ISL GESTURES ---
    if (hands.length >= 2) {
      const hand1 = hands[0];
      const hand2 = hands[1];
      
      const wrist1 = hand1[0];
      const wrist2 = hand2[0];
      const indexTip1 = hand1[8];
      const indexTip2 = hand2[8];
      const middleTip1 = hand1[12];
      const middleTip2 = hand2[12];

      const tipsDist = (getDistance(indexTip1, indexTip2) + getDistance(middleTip1, middleTip2)) / 2;
      const wristDist = getDistance(wrist1, wrist2);

      // 1. ISL NAMASTE (Palms together in prayer, fingers pointing vertically up, hands touching/close)
      const bothFingersUpward = (wrist1.y - indexTip1.y > 0.05) && (wrist2.y - indexTip2.y > 0.05);
      const handsJoined = tipsDist < 0.22 && wristDist < 0.32;
      const handsLevel = Math.abs(wrist1.y - wrist2.y) < 0.20;
      const notAboveHead = noseY !== null ? (wrist1.y > noseY - 0.05 && wrist2.y > noseY - 0.05) : true;

      if (bothFingersUpward && handsJoined && handsLevel && notAboveHead) {
        detectedKey = 'NAMASTE';
      }
    }

    // --- SINGLE-HANDED ISL GESTURES ---
    if (!detectedKey && hands.length >= 1) {
      const hand = hands[0];
      const wrist = hand[0];
      const thumbTip = hand[4];
      const thumbMcp = hand[2];
      const indexTip = hand[8];
      const middleTip = hand[12];
      const pinkyTip = hand[20];

      const thumbUp = isThumbExtended(hand);
      const indexUp = isFingerExtended(hand, 8, 5);
      const middleUp = isFingerExtended(hand, 12, 9);
      const ringUp = isFingerExtended(hand, 16, 13);
      const pinkyUp = isFingerExtended(hand, 20, 17);

      const extendedCount = (indexUp ? 1 : 0) + (middleUp ? 1 : 0) + (ringUp ? 1 : 0) + (pinkyUp ? 1 : 0);

      // Static hand-shape matches only. Motion-based signs are not inferred from a single frame.
      if (
        thumbUp &&
        extendedCount <= 1 &&
        thumbTip.y < thumbMcp.y - 0.04 &&
        wrist.y - thumbTip.y > 0.08
      ) {
        detectedKey = 'YES';
      }
      else if (
        thumbUp &&
        indexUp &&
        extendedCount === 1 &&
        getDistance(thumbTip, indexTip) > 0.08 &&
        Math.abs(thumbTip.y - indexTip.y) > 0.04
      ) {
        detectedKey = 'ALPHABET_L';
      }
      else if (
        indexUp &&
        extendedCount === 1 &&
        !thumbUp &&
        wrist.y - indexTip.y > 0.10
      ) {
        detectedKey = 'NUMBER_1';
      }
      else if (
        indexUp &&
        middleUp &&
        extendedCount === 2 &&
        !thumbUp &&
        getDistance(indexTip, middleTip) > 0.030 &&
        wrist.y - indexTip.y > 0.08
      ) {
        detectedKey = 'NUMBER_2';
      }
      else if (
        indexUp &&
        middleUp &&
        ringUp &&
        extendedCount === 3 &&
        !thumbUp &&
        wrist.y - indexTip.y > 0.08
      ) {
        detectedKey = 'NUMBER_3';
      }
      else if (
        extendedCount === 4 &&
        thumbUp &&
        getDistance(indexTip, pinkyTip) > 0.10
      ) {
        detectedKey = 'NUMBER_5';
      }
      else if (
        extendedCount === 4 &&
        !thumbUp &&
        getDistance(indexTip, pinkyTip) < 0.14 &&
        wrist.y - indexTip.y > 0.10
      ) {
        detectedKey = 'ALPHABET_B';
      }
    }

    return this.recordFrame(detectedKey, hands.length);
  }

  private recordFrame(detectedKey: string | null, handsCount = 1): RecognizedSignResult | null {
    if (!detectedKey) {
      this.historyBuffer.push('NONE');
      if (this.historyBuffer.length > this.bufferSize) {
        this.historyBuffer.shift();
      }
      this.neutralFrameCount++;
      if (this.neutralFrameCount >= 3) {
        this.lastTriggeredSign = null; // Re-arm trigger when user lowers or changes hand
      }
      return null;
    }

    this.neutralFrameCount = 0;
    this.historyBuffer.push(detectedKey);
    if (this.historyBuffer.length > this.bufferSize) {
      this.historyBuffer.shift();
    }

    // Check sliding window consistency
    const counts: Record<string, number> = {};
    for (const key of this.historyBuffer) {
      if (key !== 'NONE') {
        counts[key] = (counts[key] || 0) + 1;
      }
    }

    const keys = Object.keys(counts);
    if (keys.length === 0) return null;

    const dominantKey = keys.reduce((a, b) => (counts[a] > counts[b] ? a : b));
    const dominantCount = counts[dominantKey];

    // Require consistent frames
    const consistency = dominantCount / this.historyBuffer.length;
    if (
      dominantCount >= this.minConsistentFrames &&
      this.historyBuffer[this.historyBuffer.length - 1] === dominantKey
    ) {
      const gesture = ISL_CLASSROOM_DICTIONARY[dominantKey];
      if (!gesture) return null;
      if (consistency < gesture.confidenceThreshold) return null;

      const now = Date.now();

      if (dominantKey === this.lastTriggeredSign) {
        return null;
      }

      this.lastTriggeredSign = dominantKey;

      return {
        gesture,
        confidence: consistency,
        timestamp: now,
        handsDetected: handsCount,
      };
    }

    return null;
  }

  public resetCooldown(): void {
    this.lastTriggeredSign = null;
    this.neutralFrameCount = 0;
    this.historyBuffer = [];
  }
}
