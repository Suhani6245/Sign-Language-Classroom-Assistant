import React, { useRef, useEffect, useState, useCallback } from 'react';
import { 
  Video, 
  VideoOff, 
  Mic, 
  MicOff, 
  PhoneOff, 
  Users, 
  Copy, 
  Check, 
  MessageSquare, 
  Sparkles, 
  HandMetal, 
  Send, 
  Activity, 
  Search, 
  Volume2, 
  VolumeX, 
  Clock, 
  Radio,
  FileDown,
  AlertCircle,
  X,
  MessageSquareWarning,
  ChevronLeft,
  ChevronRight,
  Pin
} from 'lucide-react';
import type { CaptionEntry, User } from '../types';
import { ClassroomSpeechService } from '../services/speechRecognition';
import { 
  ISLClassifier, 
  ISL_CLASSROOM_DICTIONARY 
} from '../services/islRecognition';
import type { HandLandmarks, PoseLandmarks } from '../services/islRecognition';
import type { RecognizedSignResult } from '../types';
import { ttsService } from '../services/ttsService';
import { socketClient } from '../services/socketClient';
import type { SocketMessage } from '../services/socketClient';

type WebRtcSignal = Extract<SocketMessage, { type: 'WEBRTC_SIGNAL' }>;

interface RemoteParticipantState {
  id: string;
  name: string;
  role: 'teacher' | 'student';
  isMicOn: boolean;
  isCamOn: boolean;
  lastActive: number;
  stream: MediaStream | null;
}

const hasLiveTrack = (stream: MediaStream | null, kind: 'video' | 'audio'): boolean => {
  if (!stream) return false;
  const tracks = kind === 'video' ? stream.getVideoTracks() : stream.getAudioTracks();
  return tracks.some((track) => track.readyState === 'live' && track.enabled && !track.muted);
};

const RemoteParticipantTile: React.FC<{
  participant: RemoteParticipantState;
  onPlaybackError: () => void;
  onSelectPrimary?: (id: string) => void;
}> = ({ participant, onPlaybackError, onSelectPrimary }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const showVideo = Boolean(
    participant.stream &&
      (participant.isCamOn || participant.stream.getVideoTracks().some((track) => track.readyState === 'live'))
  );

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !participant.stream) return;
    video.srcObject = participant.stream;
    void video.play().catch(async () => {
      video.muted = true;
      try {
        await video.play();
      } catch {
        onPlaybackError();
      }
    });
  }, [participant.stream, onPlaybackError]);

  return (
    <div className="relative aspect-video min-w-0 overflow-hidden rounded-xl border border-slate-700 bg-slate-950">
      {participant.stream && (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          aria-label={`${participant.name} live audio and video`}
          className={`h-full w-full object-cover ${showVideo ? 'block' : 'hidden'}`}
        />
      )}
      {!showVideo && (
        <div className="flex h-full items-center justify-center text-lg sm:text-2xl font-bold text-slate-500">
          {participant.name.trim().slice(0, 2).toUpperCase()}
        </div>
      )}
      {onSelectPrimary && (
        <button
          type="button"
          onClick={() => onSelectPrimary(participant.id)}
          aria-label={`Focus ${participant.name} in main view`}
          title="Pin to main stage"
          className="absolute top-1.5 right-1.5 z-10 flex h-7 w-7 items-center justify-center rounded-lg bg-black/70 text-slate-200 hover:bg-sky-600 hover:text-white border border-white/15 transition-colors"
        >
          <Pin className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-black/75 px-2 py-1 text-[11px]">
        <span className="truncate font-semibold text-white">{participant.name}</span>
        <span className={`shrink-0 ${participant.isMicOn ? 'text-emerald-300' : 'text-slate-400'}`}>
          {participant.isMicOn ? 'Mic on' : 'Muted'}
        </span>
      </div>
    </div>
  );
};

function isIceServer(value: unknown): value is RTCIceServer {
  if (!value || typeof value !== 'object') return false;
  const server = value as { urls?: unknown; username?: unknown; credential?: unknown };
  const validUrls = typeof server.urls === 'string' ||
    (Array.isArray(server.urls) && server.urls.every((url) => typeof url === 'string'));
  return validUrls &&
    (server.username === undefined || typeof server.username === 'string') &&
    (server.credential === undefined || typeof server.credential === 'string');
}

function getIceServers(): RTCIceServer[] {
  const configured = import.meta.env.VITE_ICE_SERVERS?.trim();
  if (!configured) return [{ urls: 'stun:stun.l.google.com:19302' }];

  const parsed: unknown = JSON.parse(configured);
  if (!Array.isArray(parsed) || !parsed.every(isIceServer)) {
    throw new Error('VITE_ICE_SERVERS must be a JSON array of valid WebRTC ICE server objects.');
  }
  return parsed;
}

interface MeetingRoomProps {
  currentUser: User;
  roomId: string;
  speechService: ClassroomSpeechService;
  captions: CaptionEntry[];
  onNewCaption: (caption: CaptionEntry) => void;
  onClearCaptions: () => void;
  onOpenNotes: () => void;
  onOpenFeedback?: () => void;
  onLeaveMeeting: () => void;
  ttsEnabled: boolean;
  setTtsEnabled: (enabled: boolean) => void;
}

export const MeetingRoom: React.FC<MeetingRoomProps> = ({
  currentUser,
  roomId,
  speechService,
  captions,
  onNewCaption,
  onOpenNotes,
  onOpenFeedback,
  onLeaveMeeting,
  ttsEnabled,
  setTtsEnabled,
}) => {
  // Meeting metadata
  const [meetingSeconds, setMeetingSeconds] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);
  const [transcriptFilter, setTranscriptFilter] = useState<'all' | 'teacher' | 'student'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Media state
  const [isMicOn, setIsMicOn] = useState(false);
  const [isCamOn, setIsCamOn] = useState(false);
  const [bodySkeletonOn, setBodySkeletonOn] = useState(true);
  const [manualSignSelect, setManualSignSelect] = useState('');

  // Live previews
  const [interimSpeech, setInterimSpeech] = useState('');
  const [latestRecognizedSign, setLatestRecognizedSign] = useState<string | null>(null);
  const [pendingSign, setPendingSign] = useState<RecognizedSignResult | null>(null);
  const [remoteParticipants, setRemoteParticipants] = useState(new Map<string, RemoteParticipantState>());
  const [pinnedParticipantId, setPinnedParticipantId] = useState<string | null>(null);
  const [otherParticipantsPage, setOtherParticipantsPage] = useState(0);
  const [remoteAudioMutedByPolicy, setRemoteAudioMutedByPolicy] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [signalingConnected, setSignalingConnected] = useState(socketClient.getConnectionStatus());

  // Video / Canvas refs
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const localCanvasRef = useRef<HTMLCanvasElement>(null);
  const localMediaStreamRef = useRef<MediaStream>(new MediaStream());
  const remoteParticipantsRef = useRef(remoteParticipants);
  const remoteTrackMapRef = useRef(new Map<string, Map<string, MediaStreamTrack>>());
  const isStartingCameraRef = useRef(false);
  const isStartingMicRef = useRef(false);
  const peerConnectionsRef = useRef(new Map<string, RTCPeerConnection>());
  const peerSignalHandlersRef = useRef(new Map<string, (message: WebRtcSignal) => Promise<void>>());
  const classifierRef = useRef<ISLClassifier>(new ISLClassifier());

  useEffect(() => {
    remoteParticipantsRef.current = remoteParticipants;
  }, [remoteParticipants]);

  // MediaPipe AI refs
  const handLandmarkerRef = useRef<any>(null);
  const poseLandmarkerRef = useRef<any>(null);
  const isInferringRef = useRef(false);
  const lastInferenceTimeRef = useRef(0);
  const animFrameId = useRef<number | null>(null);

  // 1. Meeting Timer
  useEffect(() => {
    const timer = setInterval(() => {
      setMeetingSeconds((sec) => sec + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTimer = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const updateRemoteParticipant = useCallback((
    id: string,
    update: Partial<Omit<RemoteParticipantState, 'id'>>
  ) => {
    setRemoteParticipants((current) => {
      const previous = current.get(id);
      if (!previous && (!update.name || !update.role)) return current;
      const next = new Map(current);
      next.set(id, {
        id,
        name: update.name ?? previous?.name ?? 'Classroom participant',
        role: update.role ?? previous?.role ?? (currentUser.role === 'teacher' ? 'student' : 'teacher'),
        isMicOn: update.isMicOn ?? previous?.isMicOn ?? false,
        isCamOn: update.isCamOn ?? previous?.isCamOn ?? false,
        lastActive: update.lastActive ?? Date.now(),
        stream: update.stream ?? previous?.stream ?? null,
      });
      return next;
    });
  }, [currentUser.role]);

  const createPeerConnection = useCallback((participant: { id: string; name: string; role: 'teacher' | 'student' }) => {
    const existing = peerConnectionsRef.current.get(participant.id);
    if (existing) return existing;

    let peer: RTCPeerConnection;
    try {
      peer = new RTCPeerConnection({ iceServers: getIceServers() });
    } catch (error) {
      setMediaError(error instanceof Error ? error.message : 'WebRTC could not initialize. Check the ICE server configuration.');
      return null;
    }
    peerConnectionsRef.current.set(participant.id, peer);

    localMediaStreamRef.current.getTracks().forEach((track) => {
      peer.addTrack(track, localMediaStreamRef.current);
    });

    let makingOffer = false;
    let ignoreOffer = false;
    let settingRemoteAnswer = false;
    let pendingNegotiation = false;
    const pendingCandidates: RTCIceCandidateInit[] = [];
    const polite = currentUser.id > participant.id;
    const sendSignal = (payload: { description?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit }) => {
      socketClient.send({
        type: 'WEBRTC_SIGNAL',
        senderId: currentUser.id,
        targetId: participant.id,
        ...payload,
      });
    };

    const syncRemoteTracks = () => {
      const trackMap = remoteTrackMapRef.current.get(participant.id);
      const tracks = trackMap
        ? Array.from(trackMap.values()).filter((item) => item.readyState !== 'ended')
        : [];
      const stream = tracks.length > 0 ? new MediaStream(tracks) : null;
      const existingInfo = remoteParticipantsRef.current.get(participant.id);
      updateRemoteParticipant(participant.id, {
        name: existingInfo?.name || participant.name,
        role: existingInfo?.role || participant.role,
        isMicOn: tracks.some((track) => track.kind === 'audio' && track.enabled && track.readyState === 'live'),
        isCamOn: tracks.some((track) => track.kind === 'video' && track.enabled && track.readyState === 'live' && !track.muted),
        lastActive: Date.now(),
        stream,
      });
    };

    const runNegotiation = async () => {
      if (makingOffer || peer.signalingState !== 'stable') {
        pendingNegotiation = true;
        return;
      }
      pendingNegotiation = false;
      try {
        makingOffer = true;
        await peer.setLocalDescription();
        if (peer.localDescription) {
          sendSignal({ description: peer.localDescription.toJSON() });
        }
      } catch (error) {
        setMediaError(error instanceof Error ? error.message : 'Could not negotiate meeting media.');
      } finally {
        makingOffer = false;
        if (pendingNegotiation && peer.signalingState === 'stable') {
          void runNegotiation();
        }
      }
    };

    peer.onicecandidate = (event) => {
      if (event.candidate) sendSignal({ candidate: event.candidate.toJSON() });
    };
    peer.ontrack = (event) => {
      let trackMap = remoteTrackMapRef.current.get(participant.id);
      if (!trackMap) {
        trackMap = new Map<string, MediaStreamTrack>();
        remoteTrackMapRef.current.set(participant.id, trackMap);
      }

      // Replace any previous ended/same-kind track so video/audio stay cleanly paired.
      for (const [trackId, existingTrack] of trackMap.entries()) {
        if (existingTrack.kind === event.track.kind && existingTrack.id !== event.track.id) {
          trackMap.delete(trackId);
        }
      }
      trackMap.set(event.track.id, event.track);

      event.track.onunmute = () => syncRemoteTracks();
      event.track.onmute = () => syncRemoteTracks();
      event.track.onended = () => {
        trackMap?.delete(event.track.id);
        syncRemoteTracks();
      };

      syncRemoteTracks();
    };
    peer.onnegotiationneeded = () => {
      void runNegotiation();
    };
    peer.onsignalingstatechange = () => {
      if (peer.signalingState === 'stable' && pendingNegotiation && !makingOffer) {
        void runNegotiation();
      }
    };
    peer.onconnectionstatechange = () => {
      if (peer.connectionState === 'failed') {
        setMediaError('Could not connect to this participant. Check network access and try rejoining.');
      }
    };

    const receiveSignal = async (message: WebRtcSignal) => {
      try {
        if (message.description) {
          const readyForOffer = !makingOffer &&
            (peer.signalingState === 'stable' || settingRemoteAnswer);
          const offerCollision = message.description.type === 'offer' && !readyForOffer;
          ignoreOffer = !polite && offerCollision;
          if (ignoreOffer) return;

          settingRemoteAnswer = message.description.type === 'answer';
          if (offerCollision && polite) {
            await peer.setLocalDescription({ type: 'rollback' });
          }
          await peer.setRemoteDescription(message.description);
          settingRemoteAnswer = false;
          while (pendingCandidates.length > 0) {
            const candidate = pendingCandidates.shift();
            if (candidate) await peer.addIceCandidate(candidate);
          }
          if (message.description.type === 'offer') {
            await peer.setLocalDescription();
            if (peer.localDescription) {
              sendSignal({ description: peer.localDescription.toJSON() });
            }
          }
        } else if (message.candidate && !ignoreOffer) {
          if (peer.remoteDescription) {
            await peer.addIceCandidate(message.candidate);
          } else {
            pendingCandidates.push(message.candidate);
          }
        }
      } catch (error) {
        setMediaError(error instanceof Error ? error.message : 'Could not establish meeting media.');
      }
    };

    peerSignalHandlersRef.current.set(participant.id, receiveSignal);
    return peer;
  }, [currentUser.id, updateRemoteParticipant]);

  useEffect(() => socketClient.onConnectionStatus(setSignalingConnected), []);

  const remoteParticipantList = Array.from(remoteParticipants.values());
  const otherRoleParticipants = remoteParticipantList.filter((participant) => participant.role !== currentUser.role);
  const candidateList = otherRoleParticipants.length > 0 ? otherRoleParticipants : remoteParticipantList;
  const pinnedParticipant = pinnedParticipantId
    ? remoteParticipants.get(pinnedParticipantId) || null
    : null;
  const primaryRemoteParticipant =
    pinnedParticipant ||
    candidateList.find((participant) => hasLiveTrack(participant.stream, 'video')) ||
    candidateList.find((participant) => participant.isCamOn) ||
    candidateList.find((participant) => participant.stream !== null) ||
    candidateList[0] ||
    null;
  const additionalRemoteParticipants = remoteParticipantList.filter(
    (participant) => participant.id !== primaryRemoteParticipant?.id
  );
  const OTHER_PARTICIPANTS_PAGE_SIZE = 2;
  const totalOtherPages = Math.max(1, Math.ceil(additionalRemoteParticipants.length / OTHER_PARTICIPANTS_PAGE_SIZE));
  const safeOtherPage = Math.min(otherParticipantsPage, totalOtherPages - 1);
  const visibleOtherParticipants = additionalRemoteParticipants.slice(
    safeOtherPage * OTHER_PARTICIPANTS_PAGE_SIZE,
    safeOtherPage * OTHER_PARTICIPANTS_PAGE_SIZE + OTHER_PARTICIPANTS_PAGE_SIZE
  );
  const remoteStream = primaryRemoteParticipant?.stream ?? null;
  const primaryHasLiveVideo = Boolean(
    primaryRemoteParticipant &&
      (hasLiveTrack(remoteStream, 'video') ||
        (primaryRemoteParticipant.isCamOn && (remoteStream?.getVideoTracks().length ?? 0) > 0))
  );
  const handleRemotePlaybackError = useCallback(() => {
    setMediaError('Your browser blocked remote audio/video playback. Interact with the meeting to enable playback.');
  }, []);

  useEffect(() => {
    const video = remoteVideoRef.current;
    if (!video) return;
    video.srcObject = remoteStream;
    if (remoteStream) {
      video.muted = false;
      void video.play()
        .then(() => {
          setRemoteAudioMutedByPolicy(false);
        })
        .catch(async () => {
          // Fallback to muted playback so video remains visible even if audio autoplay is blocked.
          video.muted = true;
          try {
            await video.play();
            setRemoteAudioMutedByPolicy(true);
          } catch {
            setMediaError('Your browser blocked remote audio/video playback. Click anywhere in the meeting to enable playback.');
          }
        });
    }
  }, [remoteStream, primaryHasLiveVideo]);

  const unmuteRemotePlayback = () => {
    const video = remoteVideoRef.current;
    if (!video) return;
    video.muted = false;
    setRemoteAudioMutedByPolicy(false);
    void video.play().catch(() => {
      setMediaError('Could not unmute remote audio. Check browser audio permissions.');
    });
  };

  // 2. Broadcast Room Meeting Presence and negotiate peer media.
  useEffect(() => {
    const peerConnections = peerConnectionsRef.current;
    const peerSignalHandlers = peerSignalHandlersRef.current;
    const remoteTracks = remoteTrackMapRef.current;

    const cleanupParticipant = (id: string) => {
      const peer = peerConnectionsRef.current.get(id);
      peer?.close();
      peerConnectionsRef.current.delete(id);
      peerSignalHandlersRef.current.delete(id);
      remoteTrackMapRef.current.delete(id);
      setPinnedParticipantId((current) => (current === id ? null : current));
      setRemoteParticipants((current) => {
        if (!current.has(id)) return current;
        const next = new Map(current);
        next.delete(id);
        return next;
      });
    };

    const unsubscribe = socketClient.onMessage((msg) => {
      if (msg.type === 'MEETING_PARTICIPANTS') {
        const activeRemoteIds = new Set(
          msg.participants
            .filter((participant) => participant.id !== currentUser.id)
            .map((participant) => participant.id)
        );
        // Reconcile stale participants no longer present on server
        for (const existingId of Array.from(remoteParticipantsRef.current.keys())) {
          if (!activeRemoteIds.has(existingId)) {
            cleanupParticipant(existingId);
          }
        }
        msg.participants
          .filter((participant) => participant.id !== currentUser.id)
          .forEach((participant) => {
            updateRemoteParticipant(participant.id, {
              name: participant.name,
              role: participant.role,
              isMicOn: participant.hasMic,
              isCamOn: participant.hasCamera,
            });
            createPeerConnection(participant);
          });
      } else if (msg.type === 'JOIN_MEETING' && msg.participant.id !== currentUser.id) {
        updateRemoteParticipant(msg.participant.id, {
          name: msg.participant.name,
          role: msg.participant.role,
          isMicOn: msg.participant.hasMic,
          isCamOn: msg.participant.hasCamera,
        });
        createPeerConnection(msg.participant);
      } else if (msg.type === 'LEAVE_MEETING') {
        cleanupParticipant(msg.participantId);
      } else if (
        msg.type === 'WEBRTC_SIGNAL' &&
        msg.targetId === currentUser.id &&
        msg.senderId !== currentUser.id
      ) {
        const known = remoteParticipantsRef.current.get(msg.senderId);
        const participant = {
          id: msg.senderId,
          name: known?.name || 'Classroom participant',
          role: known?.role || (currentUser.role === 'teacher' ? 'student' as const : 'teacher' as const),
        };
        if (!known) {
          updateRemoteParticipant(participant.id, {
            name: participant.name,
            role: participant.role,
          });
        }
        createPeerConnection(participant);
        void peerSignalHandlersRef.current.get(msg.senderId)?.(msg);
      } else if (msg.type === 'PARTICIPANT_UPDATE' && msg.id !== currentUser.id) {
        updateRemoteParticipant(msg.id, {
          name: msg.name,
          role: msg.role,
          isMicOn: msg.isMicOn,
          isCamOn: msg.isCamOn,
          lastActive: Date.now(),
        });
      }
    });

    const handleUnload = () => {
      socketClient.send({
        type: 'LEAVE_MEETING',
        participantId: currentUser.id,
      });
    };
    window.addEventListener('beforeunload', handleUnload);
    window.addEventListener('pagehide', handleUnload);

    return () => {
      window.removeEventListener('beforeunload', handleUnload);
      window.removeEventListener('pagehide', handleUnload);
      unsubscribe();
      socketClient.send({
        type: 'LEAVE_MEETING',
        participantId: currentUser.id,
      });
      peerConnections.forEach((peer) => peer.close());
      peerConnections.clear();
      peerSignalHandlers.clear();
      remoteTracks.clear();
    };
  }, [currentUser.id, currentUser.name, currentUser.role, createPeerConnection, updateRemoteParticipant]);

  useEffect(() => {
    if (!signalingConnected) return;
    socketClient.send({
      type: 'JOIN_MEETING',
      participant: {
        id: currentUser.id,
        name: currentUser.name,
        role: currentUser.role,
        hasCamera: false,
        hasMic: false,
        joinedAt: Date.now(),
      },
    });
  }, [currentUser.id, currentUser.name, currentUser.role, signalingConnected]);

  useEffect(() => {
    if (!signalingConnected) return;
    socketClient.send({
      type: 'PARTICIPANT_UPDATE',
      id: currentUser.id,
      role: currentUser.role,
      name: currentUser.name,
      isMicOn,
      isCamOn,
    });
  }, [currentUser.id, currentUser.name, currentUser.role, isCamOn, isMicOn, signalingConnected]);

  // 3. Meeting microphone speech recognition
  useEffect(() => {
    speechService.onTranscript((text, isFinal, confidence) => {
      if (!isFinal) {
        setInterimSpeech(text);
      } else {
        setInterimSpeech('');
        const newEntry: CaptionEntry = {
          id: `meet-speech-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
          sender: currentUser.name,
          role: currentUser.role,
          type: 'speech',
          text,
          timestamp: Date.now(),
          confidence,
        };
        onNewCaption(newEntry);
      }
    });
    speechService.onError(setMediaError);
  }, [currentUser.name, currentUser.role, speechService, onNewCaption]);

  // 4. Lazy-load MediaPipe Vision Models for Student ISL Recognition
  const initLandmarker = async (): Promise<boolean> => {
    if (handLandmarkerRef.current) return true;
    try {
      const { FilesetResolver, HandLandmarker, PoseLandmarker } = await import('@mediapipe/tasks-vision');
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
      );

      const handPromise = HandLandmarker.createFromOptions(vision, {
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

      const posePromise = PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
        },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.60,
        minPosePresenceConfidence: 0.60,
        minTrackingConfidence: 0.60,
      }).catch(() => null);

      const [handLandmarker, poseLandmarker] = await Promise.all([handPromise, posePromise]);
      handLandmarkerRef.current = handLandmarker;
      if (poseLandmarker) poseLandmarkerRef.current = poseLandmarker;
      return true;
    } catch {
      return false;
    }
  };

  // Draw skeleton landmarks on student camera
  const drawSkeleton = useCallback((ctx: CanvasRenderingContext2D, hands: HandLandmarks[], pose: PoseLandmarks | null, width: number, height: number) => {
    // Upper body pose
    if (pose && bodySkeletonOn) {
      const connections = [
        [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
        [11, 23], [12, 24], [23, 24], [0, 11], [0, 12]
      ];
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2.5;
      connections.forEach(([p1, p2]) => {
        const pt1 = pose[p1];
        const pt2 = pose[p2];
        if (pt1 && pt2 && (pt1.visibility === undefined || pt1.visibility > 0.35) && (pt2.visibility === undefined || pt2.visibility > 0.35)) {
          ctx.beginPath();
          ctx.moveTo(pt1.x * width, pt1.y * height);
          ctx.lineTo(pt2.x * width, pt2.y * height);
          ctx.stroke();
        }
      });
      [0, 11, 12, 13, 14, 15, 16].forEach((idx) => {
        const pt = pose[idx];
        if (pt && (pt.visibility === undefined || pt.visibility > 0.35)) {
          ctx.fillStyle = '#06b6d4';
          ctx.beginPath();
          ctx.arc(pt.x * width, pt.y * height, 4, 0, 2 * Math.PI);
          ctx.fill();
        }
      });
    }

    // Hands
    hands.forEach((hand, hIdx) => {
      const color = hIdx === 0 ? '#38bdf8' : '#a855f7';
      const conns = [
        [0, 1], [1, 2], [2, 3], [3, 4],
        [0, 5], [5, 6], [6, 7], [7, 8],
        [0, 9], [9, 10], [10, 11], [11, 12],
        [0, 13], [13, 14], [14, 15], [15, 16],
        [0, 17], [17, 18], [18, 19], [19, 20],
        [5, 9], [9, 13], [13, 17],
      ];
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      conns.forEach(([p1, p2]) => {
        const pt1 = hand[p1];
        const pt2 = hand[p2];
        if (pt1 && pt2) {
          ctx.beginPath();
          ctx.moveTo(pt1.x * width, pt1.y * height);
          ctx.lineTo(pt2.x * width, pt2.y * height);
          ctx.stroke();
        }
      });
      hand.forEach((pt, idx) => {
        const isFingertip = [4, 8, 12, 16, 20].includes(idx);
        ctx.fillStyle = isFingertip ? '#facc15' : color;
        ctx.beginPath();
        ctx.arc(pt.x * width, pt.y * height, isFingertip ? 4.5 : 3, 0, 2 * Math.PI);
        ctx.fill();
      });
    });
  }, [bodySkeletonOn]);

  // Video loop for camera and sign recognition
  const processFrame = useCallback(function runLoop() {
    if (!localVideoRef.current || !localCanvasRef.current || localVideoRef.current.readyState < 2) {
      animFrameId.current = requestAnimationFrame(runLoop);
      return;
    }

    const now = performance.now();
    if (now - lastInferenceTimeRef.current >= 45 && !isInferringRef.current) {
      lastInferenceTimeRef.current = now;
      isInferringRef.current = true;

      const video = localVideoRef.current;
      const canvas = localCanvasRef.current;
      const ctx = canvas.getContext('2d', { willReadFrequently: false });

      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }

      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        let detectedHands: HandLandmarks[] = [];
        let detectedPose: PoseLandmarks | null = null;

        // If Student role, run MediaPipe recognition
        if (currentUser.role === 'student') {
          if (poseLandmarkerRef.current) {
            try {
              const pRes = poseLandmarkerRef.current.detectForVideo(video, now);
              if (pRes.landmarks && pRes.landmarks.length > 0) {
                detectedPose = pRes.landmarks[0].map((pt: any) => ({
                  x: pt.x,
                  y: pt.y,
                  z: pt.z || 0,
                  visibility: pt.visibility !== undefined ? pt.visibility : 1,
                }));
              }
            } catch {
              // ignore
            }
          }

          if (handLandmarkerRef.current) {
            try {
              const hRes = handLandmarkerRef.current.detectForVideo(video, now);
              if (hRes.landmarks && hRes.landmarks.length > 0) {
                detectedHands = hRes.landmarks.map((hand: any) =>
                  hand.map((pt: any) => ({ x: pt.x, y: pt.y, z: pt.z || 0 }))
                );
              }
            } catch {
              // ignore
            }
          }

          drawSkeleton(ctx, detectedHands, detectedPose, canvas.width, canvas.height);

          const signResult = classifierRef.current.evaluate(detectedHands, detectedPose);
          if (signResult) {
            setPendingSign((current) => current || signResult);
          }
        }
      }

      isInferringRef.current = false;
    }

    animFrameId.current = requestAnimationFrame(runLoop);
  }, [currentUser, drawSkeleton]);

  const addTrackToPeers = async (track: MediaStreamTrack) => {
    const tasks = Array.from(peerConnectionsRef.current.values()).map(async (peer) => {
      const transceiver = peer
        .getTransceivers()
        .find((item) => item.receiver.track.kind === track.kind || item.sender.track?.kind === track.kind);
      if (transceiver) {
        try {
          await transceiver.sender.replaceTrack(track);
          if (typeof transceiver.sender.setStreams === 'function') {
            transceiver.sender.setStreams(localMediaStreamRef.current);
          }
          // Upgrade recvonly/inactive transceivers (e.g., student joining after teacher started video)
          // so the remote professor actually receives our outgoing video/audio stream.
          if (transceiver.direction === 'recvonly' || transceiver.direction === 'inactive') {
            transceiver.direction = 'sendrecv';
          }
        } catch (error: unknown) {
          setMediaError(error instanceof Error ? error.message : 'Could not attach a media track.');
        }
      } else {
        peer.addTrack(track, localMediaStreamRef.current);
      }
    });
    await Promise.all(tasks);
  };

  // Start Camera
  const startCamera = async () => {
    if (isStartingCameraRef.current) return;
    isStartingCameraRef.current = true;
    setMediaError(null);
    let videoTrack: MediaStreamTrack | undefined;
    try {
      if (currentUser.role === 'student') {
        const modelReady = await initLandmarker();
        if (!modelReady) {
          setMediaError('Gesture model unavailable. Camera video can still be shared, but automatic sign suggestions are disabled; use the sign selector.');
        }
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera access requires HTTPS or localhost in a supported browser.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false,
      });

      videoTrack = stream.getVideoTracks()[0];
      if (!videoTrack) throw new Error('No camera track was returned by the browser.');
      localMediaStreamRef.current.addTrack(videoTrack);
      await addTrackToPeers(videoTrack);
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = new MediaStream([videoTrack]);
        await localVideoRef.current.play();
      }
      setIsCamOn(true);
    } catch (error) {
      if (videoTrack) {
        videoTrack.stop();
        localMediaStreamRef.current.removeTrack(videoTrack);
        peerConnectionsRef.current.forEach((peer) => {
          const sender = peer.getSenders().find((item) => item.track === videoTrack);
          if (sender) {
            void sender.replaceTrack(null).catch((replaceError: unknown) => {
              setMediaError(replaceError instanceof Error ? replaceError.message : 'Could not stop the camera track.');
            });
          }
        });
      }
      setIsCamOn(false);
      setMediaError(error instanceof Error ? error.message : 'Camera access failed. Check browser permissions.');
    } finally {
      isStartingCameraRef.current = false;
    }
  };

  // Stop Camera
  const stopCamera = useCallback(() => {
    localMediaStreamRef.current.getVideoTracks().forEach((track) => {
      track.stop();
      localMediaStreamRef.current.removeTrack(track);
      peerConnectionsRef.current.forEach((peer) => {
        const transceiver = peer.getTransceivers().find((item) => item.receiver.track.kind === track.kind);
        if (transceiver) {
          void transceiver.sender.replaceTrack(null).catch((error: unknown) => {
            setMediaError(error instanceof Error ? error.message : 'Could not stop the camera track.');
          });
        }
      });
    });
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (animFrameId.current) {
      cancelAnimationFrame(animFrameId.current);
      animFrameId.current = null;
    }
    setIsCamOn(false);
  }, []);

  const toggleMic = async () => {
    if (isStartingMicRef.current) return;
    setMediaError(null);
    if (isMicOn) {
      localMediaStreamRef.current.getAudioTracks().forEach((track) => {
        track.stop();
        localMediaStreamRef.current.removeTrack(track);
        peerConnectionsRef.current.forEach((peer) => {
          const transceiver = peer.getTransceivers().find((item) => item.receiver.track.kind === track.kind);
          if (transceiver) {
            void transceiver.sender.replaceTrack(null).catch((error: unknown) => {
              setMediaError(error instanceof Error ? error.message : 'Could not stop the microphone track.');
            });
          }
        });
      });
      speechService.stop();
      setInterimSpeech('');
      setIsMicOn(false);
      return;
    }

    isStartingMicRef.current = true;
    let audioTrack: MediaStreamTrack | undefined;
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Microphone access requires HTTPS or localhost in a supported browser.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: false,
      });
      audioTrack = stream.getAudioTracks()[0];
      if (!audioTrack) throw new Error('No microphone track was returned by the browser.');
      localMediaStreamRef.current.addTrack(audioTrack);
      await addTrackToPeers(audioTrack);
      setIsMicOn(true);
      const captionsStarted = speechService.start();
      if (!captionsStarted && !speechService.getStatus()) {
        setMediaError(speechService.isSupported()
          ? 'Meeting microphone is connected, but speech captioning could not start.'
          : 'Meeting microphone is connected, but speech captions are not supported in this browser.');
      }
    } catch (error) {
      if (audioTrack) {
        audioTrack.stop();
        localMediaStreamRef.current.removeTrack(audioTrack);
        peerConnectionsRef.current.forEach((peer) => {
          const sender = peer.getSenders().find((item) => item.track === audioTrack);
          if (sender) {
            void sender.replaceTrack(null).catch((replaceError: unknown) => {
              setMediaError(replaceError instanceof Error ? replaceError.message : 'Could not stop the microphone track.');
            });
          }
        });
      }
      setIsMicOn(false);
      setMediaError(error instanceof Error ? error.message : 'Microphone access failed. Check browser permissions.');
    } finally {
      isStartingMicRef.current = false;
    }
  };

  useEffect(() => {
    if (isCamOn) {
      animFrameId.current = requestAnimationFrame(processFrame);
    }
    return () => {
      if (animFrameId.current) {
        cancelAnimationFrame(animFrameId.current);
        animFrameId.current = null;
      }
    };
  }, [isCamOn, processFrame]);

  // Cleanup on unmount
  useEffect(() => {
    const localStream = localMediaStreamRef.current;
    return () => {
      stopCamera();
      localStream.getTracks().forEach((track) => track.stop());
      speechService.stop();
    };
  }, [speechService, stopCamera]);

  // Quick Sign Broadcast
  const sendManualSign = (gestureKey: string, confidence = 1.0) => {
    const gesture = ISL_CLASSROOM_DICTIONARY[gestureKey];
    if (!gesture) return;

    if (ttsEnabled) {
      ttsService.speak(`${currentUser.name} signed: ${gesture.englishMeaning}`);
    }

    setLatestRecognizedSign(`${gesture.name} (${gesture.hindiMeaning})`);
    setTimeout(() => setLatestRecognizedSign(null), 4000);

    const newCaption: CaptionEntry = {
      id: `meet-manual-isl-${Date.now()}`,
      sender: `${currentUser.name} (ISL)`,
      role: 'student',
      type: 'sign',
      text: `${gesture.englishMeaning} (${gesture.hindiMeaning})`,
      timestamp: Date.now(),
      confidence,
    };
    onNewCaption(newCaption);
  };

  // Filtered Transcripts
  const teacherCaptions = captions.filter((c) => c.role === 'teacher' || c.type === 'speech');
  const studentCaptions = captions.filter((c) => c.role === 'student' || c.type === 'sign');

  const filteredCaptions = (
    transcriptFilter === 'teacher'
      ? teacherCaptions
      : transcriptFilter === 'student'
      ? studentCaptions
      : captions
  ).filter((c) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return c.text.toLowerCase().includes(query) || c.sender.toLowerCase().includes(query);
  });

  const copyRoomInvite = async () => {
    const url = new URL(window.location.href);
    url.searchParams.set('room', roomId);
    url.searchParams.set('meeting', '1');
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard access is unavailable in this browser.');
      await navigator.clipboard.writeText(url.toString());
      setMediaError(null);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setMediaError('Could not copy the invite link. Copy this URL from the address bar: ' + url.toString());
    }
  };

  // Determine Video Tile Roles
  const isLocalTeacher = currentUser.role === 'teacher';

  return (
    <div className="flex-1 flex flex-col bg-slate-950 text-slate-100 min-h-[calc(100dvh-73px)] lg:h-[calc(100dvh-73px)] lg:overflow-hidden">
      {/* 1. Meeting Top Bar */}
      <header className="border-b border-slate-800 bg-slate-900/90 backdrop-blur-md px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap min-w-0">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" aria-hidden="true" />
            <h1 className="text-sm sm:text-base font-bold text-white m-0 truncate">
              Live Classroom Meet
            </h1>
          </div>

          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono text-emerald-400">
            <span>Room: {roomId}</span>
          </div>

          <div className="flex items-center gap-1 text-xs text-slate-400 font-mono">
            <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            <span>{formatTimer(meetingSeconds)}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          {remoteAudioMutedByPolicy && (
            <button
              type="button"
              id="unmute-remote-audio-btn"
              onClick={unmuteRemotePlayback}
              className="min-h-[40px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold border border-amber-400/40 transition-colors"
            >
              <Volume2 className="w-4 h-4" aria-hidden="true" />
              <span>Enable Audio</span>
            </button>
          )}

          {/* Copy Meeting Link */}
          <button
            type="button"
            id="copy-meet-link-btn"
            aria-label="Copy meeting room invitation link"
            onClick={copyRoomInvite}
            className="min-h-[40px] flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 transition-colors"
          >
            {copiedLink ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            <span className="hidden sm:inline">{copiedLink ? 'Link Copied!' : 'Invite Link'}</span>
          </button>

          {/* Report / Complaint Feedback Button */}
          {onOpenFeedback && (
            <button
              type="button"
              id="meeting-feedback-btn"
              aria-label="Submit complaint or feedback"
              onClick={onOpenFeedback}
              className="min-h-[40px] flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-rose-950/70 text-slate-200 hover:text-rose-200 text-xs font-semibold border border-slate-700 hover:border-rose-700/60 transition-colors"
            >
              <MessageSquareWarning className="w-4 h-4 text-rose-400" aria-hidden="true" />
              <span className="hidden md:inline">Complaint / Feedback</span>
            </button>
          )}

          {/* AI Notes Button */}
          <button
            type="button"
            id="meeting-generate-notes-btn"
            aria-label="Generate AI notes from meeting transcript"
            onClick={onOpenNotes}
            className="min-h-[40px] flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md transition-all border border-indigo-400/30"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">AI Notes & PDF</span>
          </button>

          {/* Leave Meeting Button */}
          <button
            type="button"
            id="leave-meeting-btn"
            aria-label="Leave meeting room"
            onClick={onLeaveMeeting}
            className="min-h-[40px] flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-md shadow-rose-600/30 transition-all border border-rose-500"
          >
            <PhoneOff className="w-4 h-4" aria-hidden="true" />
            <span>Leave</span>
          </button>
        </div>
      </header>

      {/* 2. Main Stage: Dual Video Grid & Transcript Side Pane */}
      <div className="flex-1 min-h-0 flex flex-col gap-3 p-2.5 sm:p-4 lg:overflow-hidden">
        {(mediaError || !signalingConnected || (pendingSign && currentUser.role === 'student')) && (
          <div className="flex flex-col gap-2 shrink-0">
            {mediaError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                <span>{mediaError}</span>
              </div>
            )}
            {!signalingConnected && (
              <div
                role="alert"
                className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
              >
                Realtime meeting server is disconnected. Remote audio/video requires the WebSocket backend to be running; configure VITE_WS_URL for the deployed site.
              </div>
            )}
            {pendingSign && currentUser.role === 'student' && (
              <div role="status" className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-100">
                <span>Possible static sign: <strong>{pendingSign.gesture.name}</strong>. Confirm only if this matches your intended sign.</span>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => {
                    sendManualSign(pendingSign.gesture.id, pendingSign.confidence);
                    setPendingSign(null);
                  }} className="min-h-[40px] flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500">
                    <Check className="h-4 w-4" aria-hidden="true" /> Confirm and send
                  </button>
                  <button type="button" onClick={() => setPendingSign(null)} className="min-h-[40px] flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 font-semibold text-slate-200 hover:bg-slate-700">
                    <X className="h-4 w-4" aria-hidden="true" /> Dismiss
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 lg:overflow-hidden">
          {/* Left / Center Video Stage (Col 8) */}
          <div className="lg:col-span-8 flex flex-col gap-3 min-h-0 lg:overflow-y-auto lg:pr-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 shrink-0">
              {/* TILE A: Teacher Video Stream */}
              <div className="relative aspect-video w-full max-h-[380px] bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden flex flex-col justify-between shadow-xl">
                {/* Top Meta Header */}
                <div className="absolute top-2.5 left-2.5 right-2.5 z-20 flex items-center justify-between gap-2 pointer-events-none">
                  <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-md text-[11px] sm:text-xs font-bold text-sky-300 border border-sky-500/30 min-w-0 max-w-[70%]">
                    <Radio className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {isLocalTeacher
                        ? `${currentUser.name} (You - Teacher)`
                        : primaryRemoteParticipant?.name || 'Waiting for teacher'}
                    </span>
                  </span>

                  <span className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-semibold border ${
                    (isLocalTeacher ? isMicOn : primaryRemoteParticipant?.isMicOn ?? false)
                      ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                      : 'bg-slate-800 text-slate-400 border-slate-700'
                  }`}>
                    {(isLocalTeacher ? isMicOn : primaryRemoteParticipant?.isMicOn ?? false) ? 'LIVE VOICE' : 'MUTED'}
                  </span>
                </div>

                {/* Video Surface */}
                <div className="relative w-full h-full flex items-center justify-center bg-slate-950">
                  {isLocalTeacher ? (
                    <>
                      <video
                        ref={localVideoRef}
                        playsInline
                        muted
                        aria-label="Teacher local webcam stream"
                        className={`w-full h-full object-cover transform -scale-x-100 ${isCamOn ? '' : 'hidden'}`}
                      />
                      {!isCamOn && (
                        <div className="flex flex-col items-center justify-center text-slate-500 p-4 text-center">
                          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center mb-2 text-sky-400">
                            <VideoOff className="w-6 h-6 sm:w-7 sm:h-7" aria-hidden="true" />
                          </div>
                          <span className="text-xs font-bold text-slate-300">Teacher Camera Off</span>
                          <span className="text-[11px] text-slate-500">Audio broadcast remains active</span>
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      {remoteStream && (
                        <video
                          ref={remoteVideoRef}
                          autoPlay
                          playsInline
                          aria-label="Teacher live audio and video stream"
                          className={`w-full h-full object-cover ${primaryHasLiveVideo ? 'block' : 'hidden'}`}
                        />
                      )}
                      {!primaryHasLiveVideo && (
                        <div className="flex flex-col items-center justify-center text-slate-500 p-4 text-center">
                          <Users className="w-8 h-8 text-slate-600 mb-2" aria-hidden="true" />
                          <span className="text-xs font-bold text-slate-300">
                            {remoteStream ? `${primaryRemoteParticipant?.name || 'Teacher'} Camera Off` : 'Awaiting Teacher Stream'}
                          </span>
                          <span className="text-[11px] text-slate-500">Teacher video or audio will appear here</span>
                        </div>
                      )}
                    </>
                  )}

                  {/* Teacher Subtitle Banner (Bottom of Tile) */}
                  <div className="absolute bottom-2.5 left-2.5 right-2.5 z-20 pointer-events-none">
                    {((isLocalTeacher && interimSpeech) || (isLocalTeacher && captions.filter((c) => c.role === 'teacher').slice(-1)[0])) && (
                      <div className="bg-black/85 backdrop-blur-md border border-sky-500/40 rounded-xl px-3 py-1.5 shadow-lg">
                        <div className="text-[10px] font-bold text-sky-400 uppercase tracking-wider mb-0.5">
                          Teacher Speech Subtitles:
                        </div>
                        <p className="text-xs font-medium text-white m-0 truncate">
                          {(isLocalTeacher && interimSpeech) || captions.filter((c) => c.role === 'teacher').slice(-1)[0]?.text}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* TILE B: Student ISL Video Stream */}
              <div className="relative aspect-video w-full max-h-[380px] bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden flex flex-col justify-between shadow-xl">
                {/* Top Meta Header */}
                <div className="absolute top-2.5 left-2.5 right-2.5 z-20 flex items-center justify-between gap-2 pointer-events-none">
                  <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-md text-[11px] sm:text-xs font-bold text-indigo-300 border border-indigo-500/30 min-w-0 max-w-[70%]">
                    <HandMetal className="w-3.5 h-3.5 text-indigo-400 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {!isLocalTeacher
                        ? `${currentUser.name} (You - ISL)`
                        : primaryRemoteParticipant?.name || 'Waiting for students'}
                    </span>
                  </span>

                  <span className="shrink-0 px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-semibold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 flex items-center gap-1">
                    <Activity className="w-3 h-3 text-cyan-400" aria-hidden="true" />
                    <span>ISL Vision</span>
                  </span>
                </div>

                {/* Video Surface */}
                <div className="relative w-full h-full flex items-center justify-center bg-slate-950">
                  {!isLocalTeacher ? (
                    /* Student Local Camera with Skeleton */
                    <>
                      <video
                        ref={localVideoRef}
                        playsInline
                        muted
                        aria-label="Student local sign camera stream"
                        className={`w-full h-full object-cover transform -scale-x-100 ${isCamOn ? '' : 'hidden'}`}
                      />
                      {isCamOn && (
                        <canvas
                          ref={localCanvasRef}
                          aria-hidden="true"
                          className="absolute inset-0 w-full h-full object-cover pointer-events-none transform -scale-x-100"
                        />
                      )}
                      {!isCamOn && (
                        <div className="flex flex-col items-center justify-center text-slate-500 p-4 text-center">
                          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mb-2 text-indigo-400">
                            <VideoOff className="w-6 h-6 sm:w-7 sm:h-7" aria-hidden="true" />
                          </div>
                          <span className="text-xs font-bold text-slate-300">Sign Camera Standby</span>
                          <span className="text-[11px] text-slate-500">Enable camera below to track ISL gestures</span>
                        </div>
                      )}
                    </>
                  ) : (
                    /* Remote Student Video */
                    <>
                      {remoteStream && (
                        <video
                          ref={remoteVideoRef}
                          autoPlay
                          playsInline
                          aria-label="Student live audio and video stream"
                          className={`w-full h-full object-cover ${primaryHasLiveVideo ? 'block' : 'hidden'}`}
                        />
                      )}
                      {!primaryHasLiveVideo && (
                        <div className="flex flex-col items-center justify-center text-slate-500 p-4 text-center">
                          <Users className="w-8 h-8 text-slate-600 mb-2" aria-hidden="true" />
                          <span className="text-xs font-bold text-slate-300">
                            {primaryRemoteParticipant ? `${primaryRemoteParticipant.name} Camera Off` : 'Awaiting Student Stream'}
                          </span>
                          <span className="text-[11px] text-slate-500">Student camera and sign skeleton will show here</span>
                        </div>
                      )}
                    </>
                  )}

                  {/* Sign Translation Banner (Bottom of Tile) */}
                  <div className="absolute bottom-2.5 left-2.5 right-2.5 z-20 pointer-events-none">
                    {(latestRecognizedSign || captions.filter((c) => c.role === 'student' && c.type === 'sign').slice(-1)[0]) && (
                      <div className="bg-black/85 backdrop-blur-md border border-indigo-500/40 rounded-xl px-3 py-1.5 shadow-lg">
                        <div className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider mb-0.5 flex items-center justify-between">
                          <span>Recognized ISL Sign:</span>
                          <span className="text-emerald-400 font-normal">Translated to Voice</span>
                        </div>
                        <p className="text-xs font-bold text-white m-0 truncate">
                          {latestRecognizedSign || captions.filter((c) => c.role === 'student' && c.type === 'sign').slice(-1)[0]?.text}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {additionalRemoteParticipants.length > 0 && (
              <section
                aria-label="Additional meeting participants"
                className="rounded-xl border border-slate-800 bg-slate-900 p-2.5 sm:p-3 shrink-0"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h2 className="text-xs font-bold text-slate-300 m-0">
                    Other participants ({additionalRemoteParticipants.length})
                  </h2>
                  {totalOtherPages > 1 && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-slate-400 font-mono">
                        {safeOtherPage + 1}/{totalOtherPages}
                      </span>
                      <button
                        type="button"
                        aria-label="Previous participants"
                        disabled={safeOtherPage === 0}
                        onClick={() => setOtherParticipantsPage((page) => Math.max(0, page - 1))}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 disabled:opacity-40"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label="Next participants"
                        disabled={safeOtherPage >= totalOtherPages - 1}
                        onClick={() => setOtherParticipantsPage((page) => Math.min(totalOtherPages - 1, page + 1))}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 disabled:opacity-40"
                      >
                        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {visibleOtherParticipants.map((participant) => (
                    <RemoteParticipantTile
                      key={participant.id}
                      participant={participant}
                      onPlaybackError={handleRemotePlaybackError}
                      onSelectPrimary={(id) => setPinnedParticipantId(id)}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Quick ISL Express Bar for Instant Classroom Communication */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <HandMetal className="w-3.5 h-3.5 text-indigo-400" aria-hidden="true" />
                  <span>Quick Sign Express:</span>
                </span>
              </div>

              <div className="flex items-center gap-1.5 w-full sm:flex-1 sm:max-w-lg min-w-0">
                <select
                  id="meet-sign-express-select"
                  aria-label="Select gesture to broadcast in meeting"
                  value={manualSignSelect}
                  onChange={(e) => setManualSignSelect(e.target.value)}
                  className="flex-1 min-w-0 min-h-[38px] bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="">Choose an ISL gesture to broadcast...</option>
                  {Object.values(ISL_CLASSROOM_DICTIONARY).map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} - {g.englishMeaning}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  id="meet-broadcast-sign-btn"
                  aria-label="Broadcast selected sign to meeting"
                  onClick={() => {
                    if (manualSignSelect) {
                      sendManualSign(manualSignSelect);
                      setManualSignSelect('');
                    }
                  }}
                  disabled={!manualSignSelect}
                  className="min-h-[38px] flex items-center justify-center gap-1 px-3 py-1 rounded-lg bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-500 hover:to-sky-500 disabled:opacity-40 text-white text-xs font-bold transition-all shrink-0"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sign</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Stage: Dedicated Real-Time Split Transcript (Col 4) */}
          <div className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-2xl flex flex-col overflow-hidden shadow-xl h-[380px] sm:h-[440px] lg:h-full lg:min-h-0">
            {/* Transcript Header & Tabs */}
            <div className="p-3 border-b border-slate-800 bg-slate-950/70 flex flex-col gap-2.5 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <MessageSquare className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                  <h2 className="text-xs sm:text-sm font-bold text-white m-0 truncate">
                    Live Classroom Transcript
                  </h2>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full font-mono bg-sky-500/10 text-sky-400 border border-sky-500/20 shrink-0">
                  {captions.length} statements
                </span>
              </div>

              {/* Split Filter Tabs */}
              <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
                <button
                  type="button"
                  id="tab-filter-all"
                  aria-label="Show all statements"
                  onClick={() => setTranscriptFilter('all')}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-colors ${
                    transcriptFilter === 'all'
                      ? 'bg-slate-800 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  All ({captions.length})
                </button>
                <button
                  type="button"
                  id="tab-filter-teacher"
                  aria-label="Filter teacher speech statements"
                  onClick={() => setTranscriptFilter('teacher')}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-colors ${
                    transcriptFilter === 'teacher'
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-sky-300'
                  }`}
                >
                  Teacher ({teacherCaptions.length})
                </button>
                <button
                  type="button"
                  id="tab-filter-student"
                  aria-label="Filter student sign statements"
                  onClick={() => setTranscriptFilter('student')}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-colors ${
                    transcriptFilter === 'student'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-indigo-300'
                  }`}
                >
                  Student ({studentCaptions.length})
                </button>
              </div>

              {/* Search filter */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 transform -translate-y-1/2" aria-hidden="true" />
                <input
                  type="text"
                  id="meeting-transcript-search"
                  placeholder="Search transcript..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-3 py-1 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            {/* Transcript List Feed (Latest on Top) */}
            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2.5">
              {interimSpeech && (
                <div role="status" className="rounded-xl border border-sky-500/40 bg-sky-950/30 p-3">
                  <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-sky-300">
                    {currentUser.name} is speaking
                  </div>
                  <p className="m-0 text-xs leading-relaxed text-white">{interimSpeech}</p>
                </div>
              )}
              {filteredCaptions.length === 0 && !interimSpeech ? (
                <div className="flex flex-col items-center justify-center h-full py-10 text-center text-slate-500">
                  <MessageSquare className="w-8 h-8 text-slate-700 mb-2" aria-hidden="true" />
                  <p className="text-xs m-0">No statements recorded in this view.</p>
                  <p className="text-[11px] text-slate-600 m-0 mt-0.5">Teacher speech and student signs stream in real time.</p>
                </div>
              ) : (
                [...filteredCaptions].reverse().map((entry) => (
                  <div
                    key={entry.id}
                    className={`p-3 rounded-xl border text-xs transition-all ${
                      entry.role === 'teacher'
                        ? 'bg-sky-950/20 border-sky-800/40 text-slate-100'
                        : 'bg-indigo-950/20 border-indigo-800/40 text-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className={`font-bold flex items-center gap-1.5 min-w-0 ${
                        entry.role === 'teacher' ? 'text-sky-300' : 'text-indigo-300'
                      }`}>
                        {entry.type === 'speech' ? (
                          <Radio className="w-3 h-3 text-sky-400 shrink-0" aria-hidden="true" />
                        ) : (
                          <HandMetal className="w-3 h-3 text-indigo-400 shrink-0" aria-hidden="true" />
                        )}
                        <span className="truncate">{entry.sender}</span>
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono shrink-0">
                        {new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </span>
                    </div>

                    <p className="text-xs text-slate-200 leading-relaxed m-0 break-words">
                      {entry.text}
                    </p>

                    <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-500">
                      <span className="uppercase tracking-wider">
                        {entry.type === 'speech' ? 'Spoken Voice' : 'ISL Sign Gesture'}
                      </span>
                      {entry.confidence && (
                        <span>{(entry.confidence * 100).toFixed(0)}% frame consistency</span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Meeting Bottom Controls Bar (Zoom / Google Meet style) */}
      <footer className="border-t border-slate-800 bg-slate-900/95 backdrop-blur-md px-3 sm:px-4 py-2.5 sm:py-3 flex items-center justify-center gap-2 sm:gap-3 flex-wrap shrink-0">
        {/* Mic Toggle Button */}
        <button
          type="button"
          id="meet-mic-toggle-btn"
          aria-label={isMicOn ? 'Mute Microphone' : 'Unmute Microphone'}
          onClick={toggleMic}
          className={`min-h-[44px] sm:min-h-[48px] px-3.5 sm:px-4 rounded-xl flex items-center gap-2 text-xs font-bold transition-all border shadow-md ${
            isMicOn
              ? 'bg-rose-600 hover:bg-rose-500 text-white border-rose-500 shadow-rose-600/20'
              : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
          }`}
        >
          {isMicOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
          <span>{isMicOn ? 'Mute Mic' : 'Unmute Mic'}</span>
        </button>

        {/* Camera Toggle Button */}
        <button
          type="button"
          id="meet-cam-toggle-btn"
          aria-label={isCamOn ? 'Turn Camera Off' : 'Turn Camera On'}
          onClick={() => {
            if (isCamOn) stopCamera();
            else startCamera();
          }}
          className={`min-h-[44px] sm:min-h-[48px] px-3.5 sm:px-4 rounded-xl flex items-center gap-2 text-xs font-bold transition-all border shadow-md ${
            isCamOn
              ? 'bg-sky-600 hover:bg-sky-500 text-white border-sky-400 shadow-sky-600/20'
              : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
          }`}
        >
          {isCamOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
          <span>{isCamOn ? 'Stop Camera' : 'Start Camera'}</span>
        </button>

        {/* Body Skeleton Overlay Toggle (When camera is on) */}
        {isCamOn && (
          <button
            type="button"
            id="meet-skeleton-toggle-btn"
            aria-label={bodySkeletonOn ? 'Hide Pose Skeleton' : 'Show Pose Skeleton'}
            onClick={() => setBodySkeletonOn(!bodySkeletonOn)}
            className={`min-h-[44px] sm:min-h-[48px] px-3 sm:px-3.5 rounded-xl flex items-center gap-1.5 text-xs font-semibold border transition-all ${
              bodySkeletonOn
                ? 'bg-cyan-950/70 text-cyan-300 border-cyan-700/60'
                : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
          >
            <Activity className="w-4 h-4 text-cyan-400" aria-hidden="true" />
            <span className="hidden sm:inline">Skeleton: {bodySkeletonOn ? 'On' : 'Off'}</span>
          </button>
        )}

        {/* Sign Vocalization TTS Toggle */}
        <button
          type="button"
          id="meet-tts-toggle-btn"
          aria-label={ttsEnabled ? 'Mute Sign Vocalization' : 'Enable Sign Vocalization'}
          onClick={() => setTtsEnabled(!ttsEnabled)}
          className={`min-h-[44px] sm:min-h-[48px] px-3 sm:px-3.5 rounded-xl flex items-center gap-1.5 text-xs font-semibold border transition-all ${
            ttsEnabled
              ? 'bg-emerald-950/70 text-emerald-300 border-emerald-700/60'
              : 'bg-slate-800 text-slate-400 border-slate-700'
          }`}
          title="Vocalize recognized ISL signs aloud via Text-to-Speech"
        >
          {ttsEnabled ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4" />}
          <span className="hidden sm:inline">Vocalization</span>
        </button>

        {/* Download Notes PDF from Meet */}
        <button
          type="button"
          id="meet-notes-btn"
          aria-label="Generate & download meeting notes PDF"
          onClick={onOpenNotes}
          className="min-h-[44px] sm:min-h-[48px] px-3.5 sm:px-4 rounded-xl flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-500 hover:to-sky-500 text-white text-xs font-bold shadow-lg shadow-indigo-600/25 transition-all border border-indigo-400/30"
        >
          <FileDown className="w-4 h-4" aria-hidden="true" />
          <span>Meeting Notes & PDF</span>
        </button>
      </footer>
    </div>
  );
};
