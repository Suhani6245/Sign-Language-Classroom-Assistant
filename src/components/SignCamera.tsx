import React, { useRef, useEffect, useState, useCallback } from 'react';
import { 
  Camera, 
  CameraOff, 
  Send, 
  Sparkles, 
  HelpCircle,
  Layers,
  Loader2,
  Activity
} from 'lucide-react';
import { 
  ISLClassifier, 
  ISL_CLASSROOM_DICTIONARY 
} from '../services/islRecognition';
import type { HandLandmarks, PoseLandmarks } from '../services/islRecognition';
import type { CaptionEntry } from '../types';
import { ttsService } from '../services/ttsService';

interface SignCameraProps {
  onNewCaption: (caption: CaptionEntry) => void;
  studentName: string;
  setStudentName: (name: string) => void;
  ttsEnabled: boolean;
  onOpenGuide: () => void;
}

export const SignCamera: React.FC<SignCameraProps> = ({
  onNewCaption,
  studentName,
  setStudentName,
  ttsEnabled,
  onOpenGuide,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const classifierRef = useRef<ISLClassifier>(new ISLClassifier());

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [modelLoading, setModelLoading] = useState(false);
  const [handsCount, setHandsCount] = useState(0);
  const [isBodyTracked, setIsBodyTracked] = useState(false);
  const [bodyTrackingEnabled, setBodyTrackingEnabled] = useState(true);
  const [manualSignSelect, setManualSignSelect] = useState('');

  // Performance refs to minimize main thread blocking
  const handLandmarkerRef = useRef<any>(null);
  const poseLandmarkerRef = useRef<any>(null);
  const isInferringRef = useRef(false);
  const lastInferenceTimeRef = useRef(0);
  const animFrameId = useRef<number | null>(null);

  // Lazy load MediaPipe Tasks Vision on-demand ONLY when camera is started
  const initLandmarker = async (): Promise<boolean> => {
    if (handLandmarkerRef.current) return true;

    setModelLoading(true);
    try {
      // Dynamic import to keep initial JS bundle ultra small
      const { FilesetResolver, HandLandmarker, PoseLandmarker } = await import('@mediapipe/tasks-vision');
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
      );

      const handLandmarkerPromise = HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.70,
        minHandPresenceConfidence: 0.70,
        minTrackingConfidence: 0.70,
      });

      const poseLandmarkerPromise = PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.60,
        minPosePresenceConfidence: 0.60,
        minTrackingConfidence: 0.60,
      }).catch((err) => {
        console.warn('PoseLandmarker online load deferred/fallback:', err);
        return null;
      });

      const [handLandmarker, poseLandmarker] = await Promise.all([
        handLandmarkerPromise,
        poseLandmarkerPromise,
      ]);

      handLandmarkerRef.current = handLandmarker;
      if (poseLandmarker) {
        poseLandmarkerRef.current = poseLandmarker;
      }
      setModelLoading(false);
      return true;
    } catch (err) {
      console.warn('MediaPipe online load skipped, using geometric fallback:', err);
      setModelLoading(false);
      return false;
    }
  };

  // Start webcam
  const startCamera = async () => {
    setCameraError(null);

    // Initialize AI model on-demand
    await initLandmarker();

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera API is not supported in this browser environment');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user',
        },
        audio: false,
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current?.play().catch(() => {});
          setIsCameraActive(true);
        };
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Webcam permission denied';
      setCameraError(`Camera error: ${msg}. Please allow camera permissions.`);
      setIsCameraActive(false);
    }
  };

  // Stop webcam
  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
    if (animFrameId.current) {
      cancelAnimationFrame(animFrameId.current);
      animFrameId.current = null;
    }
    setIsCameraActive(false);
    setHandsCount(0);
    setIsBodyTracked(false);
  };

  // Draw upper-body pose skeleton on canvas
  const drawPoseLandmarks = (ctx: CanvasRenderingContext2D, pose: PoseLandmarks, width: number, height: number) => {
    const poseConnections = [
      // Shoulders & Chest
      [11, 12],
      // Left Arm: Shoulder -> Elbow -> Wrist
      [11, 13], [13, 15],
      // Right Arm: Shoulder -> Elbow -> Wrist
      [12, 14], [14, 16],
      // Torso sides & hips
      [11, 23], [12, 24], [23, 24],
      // Collar / Neck to Head
      [0, 11], [0, 12],
      // Facial profile orientation
      [0, 1], [0, 4], [1, 2], [4, 5], [2, 3], [5, 6]
    ];

    // Draw upper body skeleton bones
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2.5;

    poseConnections.forEach(([p1, p2]) => {
      const pt1 = pose[p1];
      const pt2 = pose[p2];
      if (
        pt1 && pt2 &&
        (pt1.visibility === undefined || pt1.visibility > 0.35) &&
        (pt2.visibility === undefined || pt2.visibility > 0.35)
      ) {
        ctx.beginPath();
        ctx.moveTo(pt1.x * width, pt1.y * height);
        ctx.lineTo(pt2.x * width, pt2.y * height);
        ctx.stroke();
      }
    });

    // Draw body joint nodes
    const keyJoints = [0, 11, 12, 13, 14, 15, 16, 23, 24];
    keyJoints.forEach((idx) => {
      const pt = pose[idx];
      if (pt && (pt.visibility === undefined || pt.visibility > 0.35)) {
        ctx.fillStyle = '#06b6d4';
        ctx.beginPath();
        ctx.arc(pt.x * width, pt.y * height, idx === 0 ? 3.5 : 4.5, 0, 2 * Math.PI);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    });
  };

  // Draw hand landmarks on canvas
  const drawHandLandmarks = (ctx: CanvasRenderingContext2D, hands: HandLandmarks[], width: number, height: number) => {
    const connections = [
      [0, 1], [1, 2], [2, 3], [3, 4],
      [0, 5], [5, 6], [6, 7], [7, 8],
      [0, 9], [9, 10], [10, 11], [11, 12],
      [0, 13], [13, 14], [14, 15], [15, 16],
      [0, 17], [17, 18], [18, 19], [19, 20],
      [5, 9], [9, 13], [13, 17],
    ];

    hands.forEach((hand, hIdx) => {
      const color = hIdx === 0 ? '#38bdf8' : '#a855f7';

      // Draw bones
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      connections.forEach(([p1, p2]) => {
        const pt1 = hand[p1];
        const pt2 = hand[p2];
        if (pt1 && pt2) {
          ctx.beginPath();
          ctx.moveTo(pt1.x * width, pt1.y * height);
          ctx.lineTo(pt2.x * width, pt2.y * height);
          ctx.stroke();
        }
      });

      // Draw fingertips and joints
      hand.forEach((pt, idx) => {
        const isFingertip = [4, 8, 12, 16, 20].includes(idx);
        ctx.fillStyle = isFingertip ? '#facc15' : color;
        ctx.beginPath();
        ctx.arc(pt.x * width, pt.y * height, isFingertip ? 5 : 3.5, 0, 2 * Math.PI);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
      });
    });
  };

  // Process frames in optimized animation loop with main thread throttling (~22 FPS)
  const processFrame = useCallback(function runLoop() {
    if (!videoRef.current || !canvasRef.current || videoRef.current.readyState < 2) {
      animFrameId.current = requestAnimationFrame(runLoop);
      return;
    }

    const now = performance.now();
    // Throttle inference to 22 FPS (~45ms) to keep main thread completely unblocked
    if (now - lastInferenceTimeRef.current >= 45 && !isInferringRef.current) {
      lastInferenceTimeRef.current = now;
      isInferringRef.current = true;

      const video = videoRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d', { willReadFrequently: false });

      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }

      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        let detectedHands: HandLandmarks[] = [];
        let detectedPose: PoseLandmarks | null = null;

        // 1. Detect body pose
        if (poseLandmarkerRef.current) {
          try {
            const poseResults = poseLandmarkerRef.current.detectForVideo(video, now);
            if (poseResults.landmarks && poseResults.landmarks.length > 0) {
              detectedPose = poseResults.landmarks[0].map((pt: any) => ({
                x: pt.x,
                y: pt.y,
                z: pt.z || 0,
                visibility: pt.visibility !== undefined ? pt.visibility : 1,
              }));
              setIsBodyTracked(true);
            } else {
              setIsBodyTracked(false);
            }
          } catch {
            setIsBodyTracked(false);
          }
        }

        // 2. Detect hands
        if (handLandmarkerRef.current) {
          try {
            const results = handLandmarkerRef.current.detectForVideo(video, now);
            if (results.landmarks && results.landmarks.length > 0) {
              detectedHands = results.landmarks.map((hand: any) =>
                hand.map((pt: any) => ({ x: pt.x, y: pt.y, z: pt.z || 0 }))
              );
            }
          } catch {
            // Handled safely without breaking
          }
        }

        setHandsCount(detectedHands.length);

        // Render body skeleton if pose tracked and enabled
        if (detectedPose && bodyTrackingEnabled) {
          drawPoseLandmarks(ctx, detectedPose, canvas.width, canvas.height);
        }

        if (detectedHands.length > 0) {
          drawHandLandmarks(ctx, detectedHands, canvas.width, canvas.height);

          // Classify gestures with integrated body posture kinematics
          const signResult = classifierRef.current.evaluate(detectedHands, detectedPose);
          if (signResult) {
            if (ttsEnabled) {
              ttsService.speak(`${studentName.trim() || 'Student'} signed: ${signResult.gesture.englishMeaning}`);
            }

            const newCaption: CaptionEntry = {
              id: `isl-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
              sender: studentName.trim() || 'Student (ISL)',
              role: 'student',
              type: 'sign',
              text: `${signResult.gesture.englishMeaning} (${signResult.gesture.hindiMeaning})`,
              timestamp: Date.now(),
              confidence: signResult.confidence,
            };
            onNewCaption(newCaption);
          }
        }
      }

      isInferringRef.current = false;
    }

    animFrameId.current = requestAnimationFrame(runLoop);
  }, [onNewCaption, studentName, ttsEnabled, bodyTrackingEnabled]);

  useEffect(() => {
    if (isCameraActive) {
      animFrameId.current = requestAnimationFrame(processFrame);
    }
    return () => {
      if (animFrameId.current) {
        cancelAnimationFrame(animFrameId.current);
        animFrameId.current = null;
      }
    };
  }, [isCameraActive, processFrame]);

  // Clean up stream on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  // Quick sign broadcast shortcut
  const sendManualSign = (gestureKey: string) => {
    const gesture = ISL_CLASSROOM_DICTIONARY[gestureKey];
    if (!gesture) return;

    if (ttsEnabled) {
      ttsService.speak(`${studentName.trim() || 'Student'} signed: ${gesture.englishMeaning}`);
    }

    const newCaption: CaptionEntry = {
      id: `manual-isl-${Date.now()}`,
      sender: studentName.trim() || 'Student (ISL)',
      role: 'student',
      type: 'sign',
      text: `${gesture.englishMeaning} (${gesture.hindiMeaning})`,
      timestamp: Date.now(),
      confidence: 1.0,
    };
    onNewCaption(newCaption);
  };

  return (
    <section 
      aria-label="Student Indian Sign Language Camera Feed and Recognition"
      className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xl flex flex-col gap-4"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div 
            aria-hidden="true"
            className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/30 flex items-center justify-center shrink-0"
          >
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center flex-wrap gap-2">
              <h2 className="text-base sm:text-lg font-bold text-white m-0">ISL Gesture Camera</h2>
              <span className="text-xs px-2 py-0.5 rounded-full font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">
                AI Vision
              </span>
              <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 flex items-center gap-1">
                <Activity className="w-3 h-3 text-cyan-400" aria-hidden="true" />
                <span>Body Tracking</span>
              </span>
            </div>
            <p className="text-xs text-slate-400 m-0">
              Webcam detects upper-body posture and hand signs in real time.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            id="toggle-body-skeleton-btn"
            aria-label={bodyTrackingEnabled ? 'Disable Body Skeleton' : 'Enable Body Skeleton'}
            onClick={() => setBodyTrackingEnabled(!bodyTrackingEnabled)}
            className={`min-h-[44px] flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              bodyTrackingEnabled
                ? 'bg-cyan-950/60 text-cyan-300 border-cyan-700/50 hover:bg-cyan-900/60'
                : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-700'
            }`}
            title="Toggle Body Skeleton Overlay"
          >
            <Activity className="w-4 h-4 text-cyan-400" aria-hidden="true" />
            <span className="hidden sm:inline">Skeleton: {bodyTrackingEnabled ? 'On' : 'Off'}</span>
          </button>

          <button
            type="button"
            id="camera-open-guide-btn"
            aria-label="Open Indian Sign Language Reference Chart"
            onClick={onOpenGuide}
            className="min-h-[44px] flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors"
          >
            <HelpCircle className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Reference</span>
          </button>
        </div>
      </div>

      {/* Video & Tracking Canvas Viewport */}
      <div className="relative aspect-video max-h-[340px] bg-slate-950 rounded-xl overflow-hidden border border-slate-800 flex items-center justify-center">
        {/* Hidden video element */}
        <video
          ref={videoRef}
          playsInline
          muted
          aria-label="Webcam video stream"
          className={`w-full h-full object-cover transform -scale-x-100 ${isCameraActive ? 'block' : 'hidden'}`}
        />

        {/* Overlay Canvas for Hand Landmarks Skeleton */}
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className={`absolute inset-0 w-full h-full object-cover pointer-events-none transform -scale-x-100 ${
            isCameraActive ? 'block' : 'hidden'
          }`}
        />

        {/* Camera Idle State */}
        {!isCameraActive && (
          <div className="flex flex-col items-center justify-center text-center p-6">
            <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mb-3 text-indigo-400">
              <Camera className="w-7 h-7" aria-hidden="true" />
            </div>
            <h3 className="text-sm sm:text-base font-bold text-slate-200 mb-1">
              Sign Camera is Standby
            </h3>
            <p className="text-xs text-slate-400 max-w-xs mb-4">
              Turn on the camera to enable real-time Indian Sign Language detection.
            </p>
            <button
              type="button"
              id="start-sign-camera-btn"
              aria-label={modelLoading ? 'Loading AI Model, please wait' : 'Enable Sign Language Camera'}
              onClick={startCamera}
              disabled={modelLoading}
              className="min-h-[44px] flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold text-xs sm:text-sm shadow-lg shadow-indigo-600/30 transition-all border border-indigo-500"
            >
              {modelLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Loading AI Engine...</span>
                </>
              ) : (
                <>
                  <Camera className="w-4 h-4" aria-hidden="true" />
                  <span>Enable Sign Camera</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Top HUD Badges when camera is active */}
        {isCameraActive && (
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/90 text-white backdrop-blur-md shadow-md">
                <span className="w-2 h-2 rounded-full bg-white animate-pulse" aria-hidden="true" />
                TRACKING {handsCount} {handsCount === 1 ? 'HAND' : 'HANDS'}
              </span>

              {isBodyTracked && (
                <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-cyan-600/90 text-white backdrop-blur-md shadow-md">
                  <Activity className="w-3.5 h-3.5 text-cyan-200 animate-pulse" aria-hidden="true" />
                  BODY POSE ACTIVE
                </span>
              )}
            </div>

            <button
              type="button"
              id="stop-sign-camera-btn"
              aria-label="Stop Sign Camera"
              onClick={stopCamera}
              className="pointer-events-auto min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-black/70 hover:bg-black/90 text-white backdrop-blur-md border border-white/20 transition-all"
            >
              <CameraOff className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Camera error banner */}
      {cameraError && (
        <div 
          role="alert"
          className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs"
        >
          {cameraError}
        </div>
      )}

      {/* Student Configuration & Quick Sign Bar */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
        {/* Student Name with explicit label */}
        <div className="md:col-span-5">
          <label htmlFor="student-name-input" className="block text-xs font-semibold text-slate-300 mb-1">
            Student Name / Alias
          </label>
          <input
            id="student-name-input"
            type="text"
            value={studentName}
            onChange={(e) => setStudentName(e.target.value)}
            placeholder="e.g. Priya"
            className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        {/* Quick Sign Shortcut Bar with explicit label */}
        <div className="md:col-span-7">
          <label htmlFor="manual-sign-select" className="block text-xs font-semibold text-slate-300 mb-1 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
            <span>Quick Classroom ISL Sign Express</span>
          </label>
          <div className="flex items-center gap-2">
            <select
              id="manual-sign-select"
              value={manualSignSelect}
              onChange={(e) => setManualSignSelect(e.target.value)}
              className="flex-1 min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
            >
              <option value="">Choose a sign to broadcast...</option>
              {Object.values(ISL_CLASSROOM_DICTIONARY).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} - {g.englishMeaning}
                </option>
              ))}
            </select>
            <button
              type="button"
              id="broadcast-manual-sign-btn"
              aria-label="Broadcast selected sign"
              onClick={() => {
                if (manualSignSelect) {
                  sendManualSign(manualSignSelect);
                  setManualSignSelect('');
                }
              }}
              disabled={!manualSignSelect}
              className="min-h-[44px] flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold border border-indigo-500 shadow-md transition-all shrink-0"
            >
              <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Broadcast</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
