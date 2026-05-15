'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Mic, Square, Play, Pause, RotateCcw, Save } from 'lucide-react';

export default function VoiceCaptureTest() {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [status, setStatus] = useState<string>('Ready to test voice capture');
  const [captures, setCapturesList] = useState<any[]>([]);
  const [backendStatus, setBackendStatus] = useState<'checking' | 'connected' | 'failed'>('checking');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const durationIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Check backend connectivity
  useEffect(() => {
    const checkBackend = async () => {
      try {
        const backendUrl = getBackendUrl();
        const response = await fetch(`${backendUrl}/health`);
        if (response.ok) {
          setBackendStatus('connected');
          setStatus('✅ SQLite Backend connected - Logging in...');
          
          // Auto-login first
          try {
            const formData = new FormData();
            formData.append('email', 'test@wisdom.com');
            formData.append('password', 'testpass123');

            const loginResponse = await fetch(`${backendUrl}/api/v1/auth/login`, {
              method: 'POST',
              body: formData
            });

            if (loginResponse.ok) {
              const data = await loginResponse.json();
              localStorage.setItem('auth_token', data.access_token);
              setIsAuthenticated(true);
              setStatus('✅ Logged in to SQLite database - Ready to capture!');
              await loadCapturesList();
            } else {
              setStatus('❌ Login failed - Check credentials');
            }
          } catch (authError) {
            setStatus('❌ Authentication error');
            console.error('Auth error:', authError);
          }
        } else {
          setBackendStatus('failed');
          setStatus('❌ Backend not responding');
        }
      } catch (error) {
        setBackendStatus('failed');
        setStatus(`❌ Cannot connect to backend (${getBackendUrl()})`);
      }
    };
    checkBackend();
  }, []);

  // Add this to check if we're on the client side
  useEffect(() => {
    if (typeof window !== 'undefined') {
      console.log('Client side loaded');
    }
  }, []);

  const loadCapturesList = async () => {
    try {
      const backendUrl = getBackendUrl();
      const response = await fetch(`${backendUrl}/api/v1/captures/?user_id=test-user`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('auth_token')}`
        }
      });
      if (response.ok) {
        const data = await response.json();
        setCapturesList(data);
      }
    } catch (error) {
      console.error('Failed to load captures:', error);
    }
  };

  const startRecording = async () => {
    try {
      setStatus('🎤 Starting recording...');
      
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 16000
        } 
      });
      
      streamRef.current = stream;
      
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported('audio/webm;codecs=opus') 
          ? 'audio/webm;codecs=opus' 
          : 'audio/webm'
      });

      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, {
          type: mediaRecorder.mimeType
        });
        setAudioBlob(audioBlob);
        setStatus(`✅ Recording complete (${Math.round(audioBlob.size / 1024)}KB)`);
        
        // Clean up stream
        if (streamRef.current) {
          streamRef.current.getTracks().forEach(track => track.stop());
        }
      };

      mediaRecorder.start(1000);
      setIsRecording(true);
      setRecordingDuration(0);
      setStatus('🔴 Recording in progress...');

      // Start duration counter
      durationIntervalRef.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);

    } catch (err) {
      setStatus('❌ Microphone access denied or not available');
      console.error('Recording failed:', err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    
    setIsRecording(false);
    
    if (durationIntervalRef.current) {
      clearInterval(durationIntervalRef.current);
    }
  };

  const resetRecording = () => {
    setAudioBlob(null);
    setRecordingDuration(0);
    setStatus(backendStatus === 'connected' ? '✅ Backend connected - Ready to test' : 'Ready to test voice capture');
  };

  const saveToIndexedDB = async () => {
    if (!audioBlob) return;

    setStatus('💾 Saving to IndexedDB (offline storage)...');

    try {
      // Simple IndexedDB storage for testing
      const dbName = 'WisdomCaptureTest';
      const storeName = 'captures';
      
      const request = indexedDB.open(dbName, 1);
      
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(storeName)) {
          db.createObjectStore(storeName, { keyPath: 'id', autoIncrement: true });
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        const transaction = db.transaction([storeName], 'readwrite');
        const store = transaction.objectStore(storeName);
        
        const captureData = {
          audioBlob: audioBlob,
          filename: `capture_${Date.now()}.webm`,
          mimeType: audioBlob.type,
          duration: recordingDuration,
          createdAt: new Date().toISOString(),
          size: audioBlob.size,
          syncState: 'LOCAL_ONLY'
        };

        const addRequest = store.add(captureData);
        
        addRequest.onsuccess = () => {
          setStatus(`✅ Saved to IndexedDB! ID: ${addRequest.result}`);
          listIndexedDBItems();
        };
        
        addRequest.onerror = () => {
          setStatus('❌ Failed to save to IndexedDB');
        };
      };

      request.onerror = () => {
        setStatus('❌ Failed to open IndexedDB');
      };

    } catch (error) {
      setStatus('❌ IndexedDB error: ' + error);
    }
  };

  const uploadToBackend = async () => {
    if (!audioBlob || backendStatus !== 'connected') return;

    setStatus('☁️ Uploading to backend...');

    try {
      const formData = new FormData();
      formData.append('audio', audioBlob, 'test-capture.webm');
      formData.append('user_id', 'test-user');
      formData.append('recorded_at', new Date().toISOString());

      const backendUrl = getBackendUrl();
      const response = await fetch(`${backendUrl}/api/v1/captures/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('auth_token')}`
        },
        body: formData
      });

      if (response.ok) {
        const result = await response.json();
        setStatus(`✅ Uploaded successfully! ID: ${result.id}`);
        await loadCapturesList();
      } else {
        setStatus('❌ Upload failed: ' + response.statusText);
      }
    } catch (error) {
      setStatus('❌ Upload error: ' + error);
    }
  };

  const [indexedDBItems, setIndexedDBItems] = useState<any[]>([]);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);

  // Dynamically determine backend URL based on current host
  const getBackendUrl = () => {
    if (typeof window !== 'undefined') {
      const hostname = window.location.hostname;
      return `http://${hostname}:8002`;
    }
    return 'http://localhost:8002';
  };

  // Auto-login for testing
  const autoLogin = async () => {
    try {
      // Try to login first
      const formData = new FormData();
      formData.append('email', 'test@wisdom.com');
      formData.append('password', 'testpass123');

      const response = await fetch('http://localhost:8002/api/v1/auth/login', {
        method: 'POST',
        body: formData
      });

      if (response.ok) {
        const data = await response.json();
        localStorage.setItem('auth_token', data.access_token);
        setIsAuthenticated(true);
        setStatus('✅ Logged in to SQLite database - Ready to capture!');
        return true;
      } else {
        console.log('Login failed, trying to register...');
        
        // Try to register if login fails
        const registerFormData = new FormData();
        registerFormData.append('email', 'test@wisdom.com');
        registerFormData.append('password', 'testpass123');

        const registerResponse = await fetch('http://localhost:8002/api/v1/auth/register', {
          method: 'POST',
          body: registerFormData
        });

        if (registerResponse.ok) {
          const data = await registerResponse.json();
          localStorage.setItem('auth_token', data.access_token);
          setIsAuthenticated(true);
          setStatus('✅ Registered and logged in to SQLite database - Ready to capture!');
          return true;
        } else {
          const errorText = await registerResponse.text();
          setStatus(`❌ Auth failed: ${errorText}`);
        }
      }
    } catch (error) {
      console.error('Auth error:', error);
      setStatus(`❌ Auth error: ${error}`);
    }
    return false;
  };

  const listIndexedDBItems = () => {
    const request = indexedDB.open('WisdomCaptureTest', 1);
    
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction(['captures'], 'readonly');
      const store = transaction.objectStore('captures');
      const getAllRequest = store.getAll();
      
      getAllRequest.onsuccess = () => {
        setIndexedDBItems(getAllRequest.result);
      };
    };
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatBytes = (bytes: number) => {
    return `${Math.round(bytes / 1024)}KB`;
  };

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">
          🎤 Voice Capture & SQLite Database Test
        </h1>

        {/* Status */}
        <div className="bg-white rounded-lg p-6 mb-6 border">
          <h2 className="text-lg font-semibold mb-3">Status</h2>
          <p className="text-gray-700">{status}</p>
          <div className="mt-2 space-x-2">
            <span className={`px-2 py-1 rounded text-sm ${
              backendStatus === 'connected' ? 'bg-green-100 text-green-800' :
              backendStatus === 'failed' ? 'bg-red-100 text-red-800' :
              'bg-yellow-100 text-yellow-800'
            }`}>
              Backend: {backendStatus}
            </span>
            {isAuthenticated && (
              <span className="px-2 py-1 rounded text-sm bg-blue-100 text-blue-800">
                🔐 Authenticated (test@wisdom.com)
              </span>
            )}
          </div>
          <div className="mt-2 text-sm text-gray-600">
            <strong>Credentials:</strong> email: test@wisdom.com, password: testpass123
          </div>
        </div>

        {/* Voice Capture Controls */}
        <div className="bg-white rounded-lg p-6 mb-6 border">
          <h2 className="text-lg font-semibold mb-4">Voice Capture</h2>
          
          <div className="flex flex-col items-center space-y-4">
            {/* Recording Status */}
            {isRecording && (
              <div className="flex items-center space-x-2 text-red-500 animate-pulse">
                <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                <span className="text-sm font-medium">Recording</span>
              </div>
            )}
            
            {recordingDuration > 0 && (
              <div className="text-2xl font-mono font-bold text-gray-700">
                {formatDuration(recordingDuration)}
              </div>
            )}

            {/* Main Recording Button */}
            <button
              onClick={isRecording ? stopRecording : startRecording}
              className={`
                w-20 h-20 rounded-full flex items-center justify-center
                transition-all duration-200 transform active:scale-95
                shadow-lg hover:shadow-xl text-white
                ${isRecording 
                  ? 'bg-red-500 hover:bg-red-600' 
                  : 'bg-blue-500 hover:bg-blue-600'
                }
              `}
            >
              {isRecording ? <Square size={24} /> : <Mic size={24} />}
            </button>

            {/* Action Buttons */}
            {audioBlob && !isRecording && (
              <div className="flex items-center space-x-4">
                <button
                  onClick={resetRecording}
                  className="px-4 py-2 bg-gray-200 hover:bg-gray-300 rounded-lg flex items-center space-x-2"
                >
                  <RotateCcw size={16} />
                  <span>Reset</span>
                </button>

                <button
                  onClick={saveToIndexedDB}
                  className="px-4 py-2 bg-purple-500 hover:bg-purple-600 text-white rounded-lg flex items-center space-x-2"
                >
                  <Save size={16} />
                  <span>Save Offline</span>
                </button>

                {backendStatus === 'connected' && (
                  <button
                    onClick={uploadToBackend}
                    className="px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg flex items-center space-x-2"
                  >
                    <span>☁️</span>
                    <span>Upload</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {audioBlob && (
            <div className="mt-4 p-4 bg-gray-50 rounded-lg">
              <p><strong>Recorded:</strong> {formatBytes(audioBlob.size)} • {formatDuration(recordingDuration)} • {audioBlob.type}</p>
            </div>
          )}
        </div>

        {/* IndexedDB Storage */}
        <div className="bg-white rounded-lg p-6 mb-6 border">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">📱 Offline Storage (IndexedDB)</h2>
            <button
              onClick={listIndexedDBItems}
              className="px-3 py-1 bg-blue-500 text-white rounded text-sm"
            >
              Refresh
            </button>
          </div>
          
          {indexedDBItems.length === 0 ? (
            <p className="text-gray-500">No items in offline storage</p>
          ) : (
            <div className="space-y-2">
              {indexedDBItems.map((item, index) => (
                <div key={index} className="p-3 bg-gray-50 rounded border-l-4 border-purple-500">
                  <div className="text-sm">
                    <strong>ID:</strong> {item.id} • 
                    <strong> Size:</strong> {formatBytes(item.size)} • 
                    <strong> Duration:</strong> {formatDuration(item.duration)} • 
                    <strong> Created:</strong> {new Date(item.createdAt).toLocaleString()}
                  </div>
                  <div className="text-xs text-gray-600 mt-1">
                    State: {item.syncState} • Type: {item.mimeType}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Backend Storage */}
        {backendStatus === 'connected' && (
          <div className="bg-white rounded-lg p-6 border">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">☁️ Backend Storage</h2>
              <button
                onClick={loadCapturesList}
                className="px-3 py-1 bg-blue-500 text-white rounded text-sm"
              >
                Refresh
              </button>
            </div>
            
            {captures.length === 0 ? (
              <p className="text-gray-500">No captures in backend storage</p>
            ) : (
              <div className="space-y-2">
                {captures.map((capture, index) => (
                  <div key={index} className="p-3 bg-gray-50 rounded border-l-4 border-green-500">
                    <div className="text-sm">
                      <strong>ID:</strong> {capture.id} • 
                      <strong> Title:</strong> {capture.title} • 
                      <strong> State:</strong> {capture.sync_state}
                    </div>
                    {capture.concepts && (
                      <div className="text-xs text-gray-600 mt-1">
                        <strong>Concepts:</strong> {capture.concepts.join(', ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}