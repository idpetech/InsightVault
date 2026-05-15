'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Mic, Square, Play, Pause, RotateCcw } from 'lucide-react';
import { CaptureService } from '@/lib/db';
import { syncService } from '@/services/sync';

interface VoiceCaptureProps {
  userId: string;
  onCaptureComplete?: (captureId: number) => void;
}

export function VoiceCapture({ userId, onCaptureComplete }: VoiceCaptureProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [isProcessing, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isTouched, setIsTouched] = useState(false);
  const [microphoneSupported, setMicrophoneSupported] = useState<boolean | null>(null);
  const [isSecureContext, setIsSecureContext] = useState<boolean>(false);
  const [permissionState, setPermissionState] = useState<'prompt' | 'granted' | 'denied' | 'unknown'>('unknown');
  const [isClient, setIsClient] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const durationIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Initialize client-side state and microphone capabilities
  useEffect(() => {
    setIsClient(true);
    checkMicrophoneCapabilities();
    return cleanup;
  }, []);

  const checkMicrophoneCapabilities = async () => {
    // Debug logging
    console.log('[VoiceCapture] Checking microphone capabilities');
    console.log('[VoiceCapture] Current origin:', typeof window !== 'undefined' ? window.location.origin : 'SSR');
    console.log('[VoiceCapture] Secure context:', typeof window !== 'undefined' ? window.isSecureContext : 'SSR');
    console.log('[VoiceCapture] Protocol:', typeof window !== 'undefined' ? window.location.protocol : 'SSR');

    // Check secure context first
    const secure = typeof window !== 'undefined' ? window.isSecureContext : false;
    const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
    setIsSecureContext(secure);

    // CRITICAL: Check for insecure context early
    if (!secure && hostname !== 'localhost') {
      setError('Microphone recording requires HTTPS or localhost. Current browser context is insecure.');
      setMicrophoneSupported(false);
      setPermissionState('denied');
      return;
    }

    // Check if mediaDevices API is available
    const mediaDevicesAvailable = !!(navigator?.mediaDevices);
    const getUserMediaAvailable = !!(navigator?.mediaDevices?.getUserMedia);
    
    if (!mediaDevicesAvailable) {
      setError('MediaDevices API not available in this browser');
      setMicrophoneSupported(false);
      return;
    }

    if (!getUserMediaAvailable) {
      setError('getUserMedia API not available in this browser');
      setMicrophoneSupported(false);
      return;
    }

    setMicrophoneSupported(true);

    // Check current permission state
    if ('permissions' in navigator) {
      try {
        const permission = await navigator.permissions.query({ name: 'microphone' as PermissionName });
        setPermissionState(permission.state as 'prompt' | 'granted' | 'denied');
        
        if (permission.state === 'denied') {
          setError('Microphone permission denied. Please enable it in your browser settings.');
          return;
        }

        // Listen for permission changes
        permission.onchange = () => {
          setPermissionState(permission.state as 'prompt' | 'granted' | 'denied');
        };
      } catch (err) {
        console.warn('Could not query microphone permission');
        setPermissionState('unknown');
      }
    }

    // Do NOT test microphone automatically - only test when user clicks record button
    // This ensures recording only starts from explicit user interaction
    console.log('[VoiceCapture] Microphone capability check complete. Recording will require user action.');
  };

  const requestMicrophonePermission = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 16000
        } 
      });
      
      // Test successful - clean up immediately
      stream.getTracks().forEach(track => track.stop());
      setPermissionState('granted');
      setError(null);
      
      if (process.env.NEXT_PUBLIC_DEBUG_API === 'true') {
        console.log('[VoiceCapture] Microphone permission granted');
      }
      
    } catch (err: any) {
      if (process.env.NEXT_PUBLIC_DEBUG_API === 'true') {
        console.error('[VoiceCapture] Microphone permission error:', err);
      }

      setPermissionState('denied');
      
      // Provide specific error messages based on error type
      if (err.name === 'NotAllowedError') {
        setError('Microphone permission denied. Please click Allow when prompted or enable it in browser settings.');
      } else if (err.name === 'NotFoundError') {
        setError('No microphone found. Please connect a microphone and try again.');
      } else if (err.name === 'NotSupportedError') {
        setError('Microphone is not supported in this browser. Please try Chrome, Firefox, or Safari.');
      } else if (err.name === 'SecurityError') {
        setError('Microphone access blocked by security policy. Please use HTTPS or localhost.');
      } else if (err.name === 'AbortError') {
        setError('Microphone access was aborted. Please try again.');
      } else {
        setError(`Microphone access failed: ${err.message || 'Unknown error'}`);
      }
    }
  };

  const startRecording = async () => {
    console.log('[VoiceCapture] startRecording called');
    
    try {
      // Ensure this is only called from explicit user interaction
      if (!microphoneSupported) {
        setError('Microphone is not supported in this browser');
        return;
      }

      if (!isSecureContext && window.location.hostname !== 'localhost') {
        setError('Recording requires HTTPS. Please use https:// or localhost');
        return;
      }

      if (permissionState === 'denied') {
        setError('Microphone permission denied. Please enable in browser settings and refresh.');
        return;
      }

      setError(null);
      
      if (process.env.NEXT_PUBLIC_DEBUG_API === 'true') {
        console.log('[VoiceCapture] Requesting microphone access...');
      }
      
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 16000
        } 
      });
      
      if (process.env.NEXT_PUBLIC_DEBUG_API === 'true') {
        console.log('[VoiceCapture] Microphone access granted, setting up MediaRecorder...');
      }
      
      streamRef.current = stream;
      
      // Check MediaRecorder support
      if (!window.MediaRecorder) {
        throw new Error('MediaRecorder not supported in this browser');
      }

      let mimeType = 'audio/webm';
      if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        mimeType = 'audio/webm;codecs=opus';
      } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
        mimeType = 'audio/mp4';
      } else if (MediaRecorder.isTypeSupported('audio/ogg')) {
        mimeType = 'audio/ogg';
      }
      
      const mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        setAudioBlob(audioBlob);
        
        if (process.env.NEXT_PUBLIC_DEBUG_API === 'true') {
          console.log('[VoiceCapture] Recording stopped, blob size:', audioBlob.size);
        }
        
        // Clean up stream
        if (streamRef.current) {
          streamRef.current.getTracks().forEach(track => track.stop());
        }
      };

      mediaRecorder.onerror = (event) => {
        console.error('[VoiceCapture] MediaRecorder error:', event);
        setError('Recording failed due to MediaRecorder error');
        setIsRecording(false);
      };

      mediaRecorder.start(1000); // Collect data every second
      setIsRecording(true);
      setRecordingDuration(0);

      // Start duration counter
      durationIntervalRef.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);

      if (process.env.NEXT_PUBLIC_DEBUG_API === 'true') {
        console.log('[VoiceCapture] Recording started successfully');
      }

    } catch (err: any) {
      if (process.env.NEXT_PUBLIC_DEBUG_API === 'true') {
        console.error('[VoiceCapture] Start recording error:', err);
      }

      // Handle specific error types
      if (err.name === 'NotAllowedError') {
        setError('Microphone permission denied. Please allow microphone access and try again.');
        setPermissionState('denied');
      } else if (err.name === 'NotFoundError') {
        setError('No microphone found. Please connect a microphone.');
      } else if (err.name === 'NotSupportedError') {
        setError('Recording not supported in this browser. Please try Chrome, Firefox, or Safari.');
      } else if (err.name === 'SecurityError') {
        setError('Microphone access blocked. Please use HTTPS or localhost.');
      } else {
        setError(`Failed to start recording: ${err.message || 'Unknown error'}`);
      }
    }
  };

  const stopRecording = () => {
    console.log('[VoiceCapture] stopRecording called - FORCE CONSOLE LOG');
    console.log('[VoiceCapture] Current recording state:', isRecording);
    console.log('[VoiceCapture] MediaRecorder exists:', !!mediaRecorderRef.current);
    
    if (mediaRecorderRef.current) {
      console.log('[VoiceCapture] MediaRecorder state:', mediaRecorderRef.current.state);
    }
    
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        console.log('[VoiceCapture] Calling MediaRecorder.stop()');
        mediaRecorderRef.current.stop();
        console.log('[VoiceCapture] MediaRecorder.stop() called successfully');
      } catch (err) {
        console.error('[VoiceCapture] Error stopping MediaRecorder:', err);
      }
    } else {
      console.log('[VoiceCapture] MediaRecorder not active or not available');
    }
    
    console.log('[VoiceCapture] Setting isRecording to false');
    setIsRecording(false);
    
    if (durationIntervalRef.current) {
      console.log('[VoiceCapture] Clearing duration interval');
      clearInterval(durationIntervalRef.current);
      durationIntervalRef.current = null;
    }

    // Clean up stream immediately when stopping
    if (streamRef.current) {
      console.log('[VoiceCapture] Cleaning up media stream');
      streamRef.current.getTracks().forEach(track => {
        track.stop();
        console.log('[VoiceCapture] Stopped track:', track.kind);
      });
      streamRef.current = null;
    }
    
    console.log('[VoiceCapture] stopRecording completed');
  };

  const playRecording = () => {
    if (audioBlob && audioRef.current) {
      const audioUrl = URL.createObjectURL(audioBlob);
      audioRef.current.src = audioUrl;
      audioRef.current.play();
      setIsPlaying(true);

      audioRef.current.onended = () => {
        setIsPlaying(false);
        URL.revokeObjectURL(audioUrl);
      };
    }
  };

  const pauseRecording = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
    }
  };

  const resetRecording = () => {
    setAudioBlob(null);
    setRecordingDuration(0);
    setIsPlaying(false);
    setError(null);
    
    if (audioRef.current) {
      audioRef.current.src = '';
    }
  };

  const saveCapture = async () => {
    if (!audioBlob) return;

    setSaving(true);
    setError(null);

    try {
      const mimeType = audioBlob.type || 'audio/webm';
      const extension = mimeType.includes('webm') ? 'webm' : 'wav';
      const filename = `capture_${Date.now()}.${extension}`;

      const captureId = await CaptureService.saveCapture({
        userId,
        audioBlob,
        audioFilename: filename,
        audioMimeType: mimeType,
        audioDuration: recordingDuration,
        recordedAt: new Date()
      });

      // Trigger sync
      syncService.triggerSync();

      // Reset for next capture
      resetRecording();

      // Notify parent
      onCaptureComplete?.(captureId);

    } catch (err) {
      setError('Failed to save capture. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const cleanup = () => {
    if (durationIntervalRef.current) {
      clearInterval(durationIntervalRef.current);
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleTouchStart = (event: React.TouchEvent) => {
    event.preventDefault();
    setIsTouched(true);
  };

  const handleTouchEnd = (event: React.TouchEvent) => {
    event.preventDefault();
    setIsTouched(false);
  };

  const handleMainButtonAction = (event: React.MouseEvent | React.TouchEvent) => {
    // Prevent event propagation and default behavior
    event.preventDefault();
    event.stopPropagation();
    
    console.log('[VoiceCapture] Button clicked - direct user action');
    console.log('[VoiceCapture] Current isRecording state:', isRecording);
    console.log('[VoiceCapture] Current isProcessing state:', isProcessing);
    
    if (isRecording) {
      console.log('[VoiceCapture] Stopping recording from user action');
      stopRecording();
    } else {
      console.log('[VoiceCapture] Starting recording from user action');
      startRecording();
    }
  };

  return (
    <div className="flex flex-col items-center space-y-6 p-6 bg-gray-50 dark:bg-gray-900 rounded-lg">
      <audio ref={audioRef} className="hidden" />
      
      {/* Recording Status */}
      <div className="text-center">
        {isRecording && (
          <div className="flex items-center space-x-2 text-red-500 animate-pulse">
            <div className="w-3 h-3 bg-red-500 rounded-full"></div>
            <span className="text-sm font-medium">Recording</span>
          </div>
        )}
        
        {recordingDuration > 0 && (
          <div className="text-2xl font-mono font-bold text-gray-700 dark:text-gray-300 mt-2">
            {formatDuration(recordingDuration)}
          </div>
        )}
      </div>

      {/* Main Recording Button */}
      <div className="relative">
        <button
          type="button"
          onClick={handleMainButtonAction}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onMouseDown={(e) => e.preventDefault()}
          disabled={false}
          className={`
            w-24 h-24 rounded-full flex items-center justify-center
            transition-all duration-200 transform active:scale-95
            shadow-lg hover:shadow-xl touch-manipulation
            ${isRecording 
              ? 'bg-red-500 hover:bg-red-600 text-white' 
              : 'bg-blue-500 hover:bg-blue-600 text-white'
            }
            ${isTouched ? 'scale-95' : ''}
            cursor-pointer
          `}
          style={{ 
            touchAction: 'manipulation',
            userSelect: 'none',
            WebkitTapHighlightColor: 'transparent'
          }}
        >
          {isRecording ? (
            <Square size={32} />
          ) : (
            <Mic size={32} />
          )}
        </button>

        {/* Recording pulse animation */}
        {isRecording && (
          <div className="absolute inset-0 rounded-full border-4 border-red-300 animate-ping pointer-events-none"></div>
        )}
      </div>

      {/* Playback Controls */}
      {audioBlob && !isRecording && (
        <div className="flex items-center space-x-4">
          <button
            onClick={isPlaying ? pauseRecording : playRecording}
            className="w-12 h-12 rounded-full bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 flex items-center justify-center transition-colors touch-manipulation"
            style={{ touchAction: 'manipulation' }}
          >
            {isPlaying ? <Pause size={20} /> : <Play size={20} />}
          </button>

          <button
            onClick={resetRecording}
            className="w-12 h-12 rounded-full bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 flex items-center justify-center transition-colors touch-manipulation"
            style={{ touchAction: 'manipulation' }}
          >
            <RotateCcw size={20} />
          </button>
        </div>
      )}

      {/* Save Button */}
      {audioBlob && !isRecording && (
        <button
          onClick={saveCapture}
          disabled={isProcessing}
          className="px-8 py-3 bg-green-500 hover:bg-green-600 disabled:bg-gray-400 text-white font-semibold rounded-lg transition-colors shadow-md hover:shadow-lg touch-manipulation"
          style={{ touchAction: 'manipulation' }}
        >
          {isProcessing ? (
            <div className="flex items-center space-x-2">
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              <span>Saving...</span>
            </div>
          ) : (
            'Save Capture'
          )}
        </button>
      )}

      {/* Error Message */}
      {error && (
        <div className="text-red-500 text-sm text-center max-w-sm">
          {error}
        </div>
      )}

      {/* Debug Info - Only show after client hydration */}
      {process.env.NEXT_PUBLIC_DEBUG_API === 'true' && isClient && (
        <div className="text-xs bg-gray-100 dark:bg-gray-800 p-2 rounded text-gray-600 dark:text-gray-400 max-w-sm">
          <div>Microphone: {microphoneSupported ? '✅' : '❌'}</div>
          <div>Secure Context: {isSecureContext ? '✅' : '❌'}</div>
          <div>Permission: {permissionState}</div>
          <div>Origin: {typeof window !== 'undefined' ? window.location.origin : 'SSR'}</div>
          <div>Recording: {isRecording ? '🔴' : '⭕'}</div>
        </div>
      )}

      {/* Instructions */}
      {!isRecording && !audioBlob && (
        <div className="text-center text-gray-600 dark:text-gray-400 text-sm max-w-sm">
          {permissionState === 'granted' ? (
            <>
              <p>Tap the microphone to start capturing your thoughts.</p>
              <p className="mt-1">Your voice will be processed by AI to extract key insights.</p>
            </>
          ) : permissionState === 'denied' ? (
            <>
              <p>Microphone access is required for voice capture.</p>
              <p className="mt-1">Please enable microphone permissions in your browser settings.</p>
            </>
          ) : (
            <>
              <p>Click the microphone button to enable voice recording.</p>
              <p className="mt-1">You'll be prompted to allow microphone access.</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}