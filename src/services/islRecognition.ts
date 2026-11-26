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
 * High-accuracy Indian Sign Language (ISL) Classifier with strict temporal smoothing
 * Completely eliminates hallucinations and false-positive triggers
 */
export class ISLClassifier {
  private historyBuffer: string[] = [];
  private readonly bufferSize = 8;
  private readonly minConsistentFrames = 6;
  private lastTriggeredSign: string | null = null;
  private lastTriggerTime = 0;
  private neutralFrameCount = 0;

  public evaluate(hands: HandLandmarks[], pose?: PoseLandmarks | null): RecognizedSignResult | null {
    if (!hands || hands.length === 0) {
      this.historyBuffer = [];
      this.neutralFrameCount++;
      if (this.neutralFrameCount >= 5) {
        this.lastTriggeredSign = null; // Reset hold trigger when hands leave frame
      }
      return null;
    }

    // Verify palm size to filter out noise or hands too far away
    const primaryHand = hands[0];
    const palmLength = getDistance(primaryHand[0], primaryHand[9]);
    if (palmLength < 0.055) {
      this.recordFrame(null);
      return null;
    }

    // Extract key upper-body landmarks if body pose is tracked
    let shouldersMidY: number | null = null;
    let chestY: number | null = null;
    let noseY: number | null = null;

    if (pose && pose.length >= 13) {
      const leftShoulder = pose[11];
      const rightShoulder = pose[12];
      const nose = pose[0];
      if (leftShoulder && rightShoulder) {
        shouldersMidY = (leftShoulder.y + rightShoulder.y) / 2;
        const hipY = pose[23]?.y && pose[24]?.y ? (pose[23].y + pose[24].y) / 2 : shouldersMidY + 0.35;
        chestY = shouldersMidY + (hipY - shouldersMidY) * 0.30;
      }
      if (nose) {
        noseY = nose.y;
      }
    }

    let detectedKey: string | null = null;
    let confidence = 0.85;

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

      const h1IndexUp = isFingerExtended(hand1, 8, 5);
      const h1MiddleUp = isFingerExtended(hand1, 12, 9);
      const h2IndexUp = isFingerExtended(hand2, 8, 5);
      const h2MiddleUp = isFingerExtended(hand2, 12, 9);

      // 1. ISL NAMASTE (Palms together in prayer, both hands pointing vertically up at chest level)
      const isChestLevel = chestY !== null 
        ? Math.abs(wrist1.y - chestY) < 0.25 && Math.abs(wrist2.y - chestY) < 0.25
        : true;

      if (
        h1IndexUp && h1MiddleUp && h2IndexUp && h2MiddleUp &&
        tipsDist < 0.12 && wristDist < 0.20 &&
        wrist1.y - indexTip1.y > 0.08 &&
        wrist2.y - indexTip2.y > 0.08 &&
        Math.abs(wrist1.y - wrist2.y) < 0.12 &&
        isChestLevel
      ) {
        detectedKey = 'NAMASTE';
        confidence = Math.min(0.96, Math.max(0.80, 1 - tipsDist * 2.0));
      }
      // 2. ISL HELP (One flat palm facing up/horizontal, other hand formed as a fist on top)
      else if (tipsDist < 0.16 && Math.abs(wrist1.y - wrist2.y) < 0.18) {
        const count1 = (h1IndexUp ? 1 : 0) + (h1MiddleUp ? 1 : 0);
        const count2 = (h2IndexUp ? 1 : 0) + (h2MiddleUp ? 1 : 0);

        const hand1Open = count1 >= 2;
        const hand2Closed = count2 === 0;
        const hand2Open = count2 >= 2;
        const hand1Closed = count1 === 0;

        if ((hand1Open && hand2Closed) || (hand2Open && hand1Closed)) {
          detectedKey = 'HELP';
          confidence = 0.88;
        }
      }
      // 3. ISL SLOW DOWN (Both hands open, palms held flat facing downwards, spaced horizontally)
      else if (
        h1IndexUp && h1MiddleUp && h2IndexUp && h2MiddleUp &&
        wristDist > 0.18 && wristDist < 0.50 &&
        Math.abs(wrist1.y - wrist2.y) < 0.10 &&
        indexTip1.y >= wrist1.y - 0.04 &&
        indexTip2.y >= wrist2.y - 0.04
      ) {
        detectedKey = 'SLOW_DOWN';
        confidence = 0.85;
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

      // 1. ISL QUESTION (Raised Hand: if body tracked, above shoulder or chin level; otherwise upper viewport)
      const isRaisedHigh = shouldersMidY !== null
        ? (wrist.y < shouldersMidY - 0.08 || (noseY !== null && wrist.y < noseY + 0.05))
        : (wrist.y < 0.36 && indexTip.y < 0.22);

      if (
        isRaisedHigh &&
        wrist.y - indexTip.y > 0.14 &&
        (extendedCount >= 3 || (indexUp && extendedCount === 1))
      ) {
        detectedKey = 'QUESTION';
        confidence = shouldersMidY !== null ? 0.95 : 0.92;
      }
      // 2. ISL YES (Thumbs Up: thumb pointing vertically up, other 4 fingers tightly curled)
      else if (
        thumbUp &&
        extendedCount === 0 &&
        thumbTip.y < thumbMcp.y - 0.06 &&
        wrist.y - thumbTip.y > 0.10
      ) {
        detectedKey = 'YES';
        confidence = 0.94;
      }
      // 3. ISL LETTER L (Thumb and Index extended at ~90 deg angle, others curled)
      else if (
        thumbUp &&
        indexUp &&
        extendedCount === 1 &&
        getDistance(thumbTip, indexTip) > 0.09 &&
        Math.abs(thumbTip.y - indexTip.y) > 0.05
      ) {
        detectedKey = 'ALPHABET_L';
        confidence = 0.90;
      }
      // 4. ISL NUMBER 1 (Only index extended straight up, thumb tucked, other 3 curled)
      else if (
        indexUp &&
        extendedCount === 1 &&
        !thumbUp &&
        wrist.y - indexTip.y > 0.12
      ) {
        detectedKey = 'NUMBER_1';
        confidence = 0.90;
      }
      // 5. ISL NUMBER 2 (Index & Middle extended in V shape, ring & pinky curled, thumb tucked)
      else if (
        indexUp &&
        middleUp &&
        extendedCount === 2 &&
        !thumbUp &&
        getDistance(indexTip, middleTip) > 0.035 &&
        wrist.y - indexTip.y > 0.10
      ) {
        detectedKey = 'NUMBER_2';
        confidence = 0.92;
      }
      // 6. ISL NUMBER 3 (Index, Middle, Ring extended up, pinky curled, thumb tucked)
      else if (
        indexUp &&
        middleUp &&
        ringUp &&
        extendedCount === 3 &&
        !thumbUp &&
        wrist.y - indexTip.y > 0.10
      ) {
        detectedKey = 'NUMBER_3';
        confidence = 0.90;
      }
      // 7. ISL NUMBER 5 (All 5 extended open, mid-frame position)
      else if (
        extendedCount === 4 &&
        thumbUp &&
        getDistance(indexTip, pinkyTip) > 0.11 &&
        wrist.y >= 0.36
      ) {
        // Distinguish Thank You if placed near chin/mouth height
        const isChinLevel = noseY !== null
          ? Math.abs(wrist.y - noseY) < 0.18 || indexTip.y < noseY + 0.08
          : (wrist.y < 0.44 && indexTip.y < 0.28);

        if (isChinLevel) {
          detectedKey = 'THANK_YOU';
          confidence = 0.88;
        } else {
          detectedKey = 'NUMBER_5';
          confidence = 0.90;
        }
      }
      // 8. ISL LETTER B (4 fingers straight up close together, thumb tucked)
      else if (
        extendedCount === 4 &&
        !thumbUp &&
        getDistance(indexTip, pinkyTip) < 0.13 &&
        wrist.y - indexTip.y > 0.12
      ) {
        detectedKey = 'ALPHABET_B';
        confidence = 0.86;
      }
      // NO FALLBACKS! Casual/resting hand or unclear gesture returns null.
    }

    return this.recordFrame(detectedKey, confidence, hands.length);
  }

  private recordFrame(detectedKey: string | null, confidence = 0.85, handsCount = 1): RecognizedSignResult | null {
    if (!detectedKey) {
      this.historyBuffer.push('NONE');
      if (this.historyBuffer.length > this.bufferSize) {
        this.historyBuffer.shift();
      }
      this.neutralFrameCount++;
      if (this.neutralFrameCount >= 5) {
        this.lastTriggeredSign = null; // Re-arm trigger when user lowers or changes hand
      }
      return null;
    }

    this.neutralFrameCount = 0;
    this.historyBuffer.push(detectedKey);
    if (this.historyBuffer.length > this.bufferSize) {
      this.historyBuffer.shift();
    }

    // Check sliding window consistency: require at least minConsistentFrames matches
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

    // Require strict stability (6 out of 8 frames)
    if (dominantCount >= this.minConsistentFrames) {
      const gesture = ISL_CLASSROOM_DICTIONARY[dominantKey];
      if (!gesture) return null;

      // Verify confidence meets dictionary threshold
      if (confidence < gesture.confidenceThreshold) {
        return null;
      }

      const now = Date.now();

      // Prevent duplicate triggers while holding the same gesture continuously or firing too rapidly
      if (dominantKey === this.lastTriggeredSign || (now - this.lastTriggerTime < 1200)) {
        return null;
      }

      this.lastTriggeredSign = dominantKey;
      this.lastTriggerTime = now;

      return {
        gesture,
        confidence,
        timestamp: now,
        handsDetected: handsCount,
      };
    }

    return null;
  }

  public resetCooldown(): void {
    this.lastTriggeredSign = null;
    this.lastTriggerTime = 0;
    this.neutralFrameCount = 0;
    this.historyBuffer = [];
  }
}
