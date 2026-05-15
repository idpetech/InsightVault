'use client';

import React, { useState } from 'react';

export default function ButtonTest() {
  const [clickCount, setClickCount] = useState(0);
  const [message, setMessage] = useState('Click the button below');

  const handleClick = () => {
    const newCount = clickCount + 1;
    setClickCount(newCount);
    setMessage(`Button clicked ${newCount} times! ✅`);
    console.log('Button clicked:', newCount);
  };

  const testFetch = async () => {
    try {
      setMessage('Testing fetch...');
      const response = await fetch('http://192.168.86.37:8002/health');
      const data = await response.json();
      setMessage(`✅ Fetch successful! Status: ${data.status}`);
    } catch (error) {
      setMessage(`❌ Fetch failed: ${error}`);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 p-8 flex items-center justify-center">
      <div className="bg-white p-8 rounded-lg shadow-lg max-w-md w-full text-center">
        <h1 className="text-2xl font-bold mb-6">🔧 Button Test</h1>
        
        <div className="mb-6 p-4 bg-gray-50 rounded">
          <p className="text-lg">{message}</p>
          <p className="text-sm text-gray-500 mt-2">Count: {clickCount}</p>
        </div>

        <div className="space-y-4">
          <button
            onClick={handleClick}
            className="w-full py-3 px-6 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-lg font-medium transition-colors"
          >
            🖱️ Click Me
          </button>

          <button
            onClick={testFetch}
            className="w-full py-3 px-6 bg-green-500 hover:bg-green-600 text-white rounded-lg text-lg font-medium transition-colors"
          >
            🌐 Test Network
          </button>

          <button
            onClick={() => window.location.reload()}
            className="w-full py-3 px-6 bg-purple-500 hover:bg-purple-600 text-white rounded-lg text-lg font-medium transition-colors"
          >
            🔄 Reload Page
          </button>
        </div>

        <div className="mt-6 text-xs text-gray-400">
          <div>User Agent: {typeof navigator !== 'undefined' ? navigator.userAgent.substring(0, 50) : 'Unknown'}...</div>
          <div>Host: {typeof window !== 'undefined' ? window.location.hostname : 'Unknown'}</div>
        </div>
      </div>
    </div>
  );
}