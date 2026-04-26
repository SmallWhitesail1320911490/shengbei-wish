import { useEffect, useRef, useState } from 'react';
import { advanceGesture, initialGestureState, type GestureName } from '../domain/gestureMachine';
import type { GesturePhase } from '../domain/types';

type HandLandmark = {
  x: number;
  y: number;
  z?: number;
};

type UseGestureRecognizerOptions = {
  enabled: boolean;
  active: boolean;
  onPhaseChange: (phase: GesturePhase) => void;
  onThrow: () => void;
};

export type GestureRecognizerState = {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  status: string;
  error: string | null;
  seenGesture: GestureName;
};

export function detectCameraSupport(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }

  return Boolean(navigator.mediaDevices?.getUserMedia);
}

export function useGestureRecognizer({
  enabled,
  active,
  onPhaseChange,
  onThrow,
}: UseGestureRecognizerOptions): GestureRecognizerState {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const machineRef = useRef(initialGestureState());
  const onThrowRef = useRef(onThrow);
  const onPhaseChangeRef = useRef(onPhaseChange);
  const [status, setStatus] = useState('握拳蓄势，松开投掷');
  const [error, setError] = useState<string | null>(null);
  const [seenGesture, setSeenGesture] = useState<GestureName>('none');

  onThrowRef.current = onThrow;
  onPhaseChangeRef.current = onPhaseChange;

  useEffect(() => {
    if (!enabled || !active) {
      machineRef.current = initialGestureState();
      setSeenGesture('none');
      setStatus(enabled ? '写下愿望后即可启用手势' : '摄像头未就绪，可手动投掷');
      return;
    }

    let cancelled = false;
    let animationFrame = 0;
    let stream: MediaStream | null = null;

    setStatus('握拳蓄势，松开投掷');

    async function startRecognizer() {
      try {
        const [{ FilesetResolver, GestureRecognizer }] = await Promise.all([
          import('@mediapipe/tasks-vision'),
        ]);
        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.20/wasm',
        );
        const recognizer = await GestureRecognizer.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 1,
        });

        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 960 },
            height: { ideal: 540 },
            facingMode: 'user',
          },
          audio: false,
        });

        if (cancelled || !videoRef.current) {
          stream.getTracks().forEach((track) => track.stop());
          recognizer.close();
          return;
        }

        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setError(null);
        setStatus('握拳蓄势，松开投掷');

        const detect = () => {
          if (cancelled || !videoRef.current) {
            recognizer.close();
            return;
          }

          const result = recognizer.recognizeForVideo(videoRef.current, performance.now());
          const gesture = mapMediaPipeGesture(result.gestures?.[0]?.[0]?.categoryName, result.landmarks?.[0]);
          setSeenGesture(gesture);

          const transition = advanceGesture(machineRef.current, gesture, performance.now());
          machineRef.current = transition.state;
          onPhaseChangeRef.current(transition.state.phase);

          if (transition.event === 'throw') {
            setStatus('圣杯已投下');
            onThrowRef.current();
          } else if (transition.state.phase === 'armed') {
            setStatus('已蓄势，松开手掌投掷');
          } else if (transition.state.phase === 'charging') {
            setStatus('已识别握拳，请保持片刻');
          } else if (transition.state.phase === 'idle') {
            setStatus('握拳蓄势，松开投掷');
          }

          animationFrame = window.requestAnimationFrame(detect);
        };

        animationFrame = window.requestAnimationFrame(detect);
      } catch (reason) {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : '无法启动手势识别。');
          setStatus('摄像头未就绪，可手动投掷');
        }
      }
    }

    void startRecognizer();

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(animationFrame);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [active, enabled]);

  return {
    videoRef,
    status,
    error,
    seenGesture,
  };
}

export function mapMediaPipeGesture(categoryName?: string, landmarks?: HandLandmark[]): GestureName {
  if (categoryName === 'Closed_Fist') {
    return 'fist';
  }

  if (categoryName === 'Open_Palm') {
    return 'openPalm';
  }

  if (isLikelyClosedFist(landmarks)) {
    return 'fist';
  }

  if (isLikelyOpenPalm(landmarks)) {
    return 'openPalm';
  }

  if (categoryName && categoryName !== 'None') {
    return 'other';
  }

  return landmarks?.length ? 'other' : 'none';
}

function isLikelyOpenPalm(landmarks?: HandLandmark[]): boolean {
  if (!landmarks || landmarks.length < 21) {
    return false;
  }

  const extendedFingerCount = [
    [8, 6],
    [12, 10],
    [16, 14],
    [20, 18],
  ].filter(([tip, joint]) => landmarks[tip].y < landmarks[joint].y - 0.015).length;

  return extendedFingerCount >= 3;
}

function isLikelyClosedFist(landmarks?: HandLandmark[]): boolean {
  if (!landmarks || landmarks.length < 21) {
    return false;
  }

  const foldedFingerCount = [
    [8, 6],
    [12, 10],
    [16, 14],
    [20, 18],
  ].filter(([tip, joint]) => landmarks[tip].y > landmarks[joint].y - 0.005).length;

  return foldedFingerCount >= 3;
}
