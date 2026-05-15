'use client';

import React, { useState, useEffect } from 'react';

export default function SimpleTest() {
  const [status, setStatus] = useState<string>('Initializing...');
  const [backendConnected, setBackendConnected] = useState<boolean>(false);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [authToken, setAuthToken] = useState<string>('');
  
  // Dynamically determine backend URL based on current host
  const getBackendUrl = () => {
    if (typeof window !== 'undefined') {
      const hostname = window.location.hostname;
      return `http://${hostname}:8002`;
    }
    return 'http://localhost:8002';
  };

  useEffect(() => {
    console.log('Component loaded');
    testBackend();
  }, []);

  const testBackend = async () => {
    try {
      setStatus('🔄 Testing SQLite backend...');
      
      // Test health
      const backendUrl = getBackendUrl();
      const healthResponse = await fetch(`${backendUrl}/health`);
      if (!healthResponse.ok) {
        setStatus('❌ Backend not responding');
        return;
      }

      const healthData = await healthResponse.json();
      setBackendConnected(true);
      setStatus('✅ Backend connected. Logging in...');

      // Login
      const formData = new FormData();
      formData.append('email', 'test@wisdom.com');
      formData.append('password', 'testpass123');

      const loginResponse = await fetch(`${backendUrl}/api/v1/auth/login`, {
        method: 'POST',
        body: formData
      });

      if (loginResponse.ok) {
        const loginData = await loginResponse.json();
        setAuthToken(loginData.access_token);
        setIsAuthenticated(true);
        setStatus(`✅ Authenticated! Token: ${loginData.access_token.substring(0, 20)}...`);
      } else {
        setStatus('❌ Login failed');
      }

    } catch (error) {
      setStatus(`❌ Error: ${error}`);
      console.error('Backend test error:', error);
    }
  };

  const testMicrophone = async () => {
    try {
      setStatus('🎤 Testing microphone...');
      
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setStatus('✅ Microphone access granted!');
      
      // Stop the stream
      stream.getTracks().forEach(track => track.stop());
      
      setTimeout(() => {
        setStatus('✅ Ready for voice capture!');
      }, 1000);
      
    } catch (error) {
      setStatus(`❌ Microphone error: ${error}`);
    }
  };

  const testUpload = async () => {
    if (!isAuthenticated) {
      setStatus('❌ Not authenticated - cannot upload');
      return;
    }

    try {
      setStatus('🔄 Testing upload endpoint...');

      // Create a simple test blob
      const testBlob = new Blob(['test audio data'], { type: 'audio/webm' });
      
      const formData = new FormData();
      formData.append('audio', testBlob, 'test-upload.webm');
      formData.append('user_id', 'test-user');
      formData.append('recorded_at', new Date().toISOString());

      const backendUrl = getBackendUrl();
      const response = await fetch(`${backendUrl}/api/v1/captures/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${authToken}`
        },
        body: formData
      });

      if (response.ok) {
        const result = await response.json();
        setStatus(`✅ Upload test successful! ID: ${result.id}`);
      } else {
        const error = await response.text();
        setStatus(`❌ Upload failed: ${error}`);
      }

    } catch (error) {
      setStatus(`❌ Upload error: ${error}`);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">
          🔧 Simple SQLite Connection Test
        </h1>

        <div className="bg-white rounded-lg p-6 mb-6 border">
          <h2 className="text-lg font-semibold mb-3">Status</h2>
          <p className="text-gray-700 mb-4">{status}</p>
          
          <div className="space-y-2">
            <div className="flex items-center space-x-2">
              <span className={`px-2 py-1 rounded text-sm ${backendConnected ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                Backend: {backendConnected ? 'Connected' : 'Disconnected'}
              </span>
              {isAuthenticated && (
                <span className="px-2 py-1 rounded text-sm bg-blue-100 text-blue-800">
                  🔐 Authenticated
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 border">
          <h2 className="text-lg font-semibold mb-4">Tests</h2>
          
          <div className="space-y-4">
            <button
              onClick={testBackend}
              className="w-full px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors"
            >
              🔄 Test Backend Connection
            </button>

            <button
              onClick={testMicrophone}
              className="w-full px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg transition-colors"
            >
              🎤 Test Microphone Access
            </button>

            <button
              onClick={testUpload}
              disabled={!isAuthenticated}
              className={`w-full px-4 py-2 rounded-lg transition-colors ${
                isAuthenticated 
                  ? 'bg-purple-500 hover:bg-purple-600 text-white' 
                  : 'bg-gray-300 text-gray-500 cursor-not-allowed'
              }`}
            >
              ☁️ Test Upload (requires auth)
            </button>
          </div>
        </div>

        <div className="mt-6 p-4 bg-gray-100 rounded-lg">
          <h3 className="font-semibold mb-2">Debug Info:</h3>
          <div className="text-sm text-gray-600 space-y-1">
            <div><strong>Backend URL:</strong> {getBackendUrl()}</div>
            <div><strong>User:</strong> test@wisdom.com</div>
            <div><strong>Password:</strong> testpass123</div>
            <div><strong>Auth Token:</strong> {authToken ? `${authToken.substring(0, 20)}...` : 'Not set'}</div>
          </div>
        </div>
      </div>
    </div>
  );
}