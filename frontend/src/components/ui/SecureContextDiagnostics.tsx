'use client';

import React, { useState, useEffect } from 'react';
import { AlertTriangle, Shield, ShieldCheck, Info } from 'lucide-react';

export function SecureContextDiagnostics() {
  const [diagnostics, setDiagnostics] = useState<{
    isSecureContext: boolean;
    origin: string;
    protocol: string;
    mediaDevicesAvailable: boolean;
    getUserMediaAvailable: boolean;
    hostname: string;
  } | null>(null);

  useEffect(() => {
    // Gather diagnostics on client-side only
    const isSecureContext = window.isSecureContext;
    const origin = window.location.origin;
    const protocol = window.location.protocol;
    const hostname = window.location.hostname;
    const mediaDevicesAvailable = !!(navigator?.mediaDevices);
    const getUserMediaAvailable = !!(navigator?.mediaDevices?.getUserMedia);

    // Log to console
    console.log('🔒 SECURE CONTEXT DIAGNOSTICS:');
    console.log('Secure Context:', isSecureContext);
    console.log('Origin:', origin);
    console.log('Protocol:', protocol);
    console.log('Hostname:', hostname);
    console.log('MediaDevices:', mediaDevicesAvailable);
    console.log('getUserMedia exists:', getUserMediaAvailable);

    setDiagnostics({
      isSecureContext,
      origin,
      protocol,
      mediaDevicesAvailable,
      getUserMediaAvailable,
      hostname,
    });
  }, []);

  if (!diagnostics) return null;

  const isInsecure = !diagnostics.isSecureContext;
  const needsHTTPS = isInsecure && diagnostics.hostname !== 'localhost';

  return (
    <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4 mb-6">
      <div className="flex items-center gap-2 mb-3">
        {isInsecure ? (
          <AlertTriangle className="text-red-500" size={20} />
        ) : (
          <ShieldCheck className="text-green-500" size={20} />
        )}
        <h3 className="font-semibold text-gray-900 dark:text-white">
          Browser Security Status
        </h3>
      </div>

      {/* Insecure Context Warning */}
      {needsHTTPS && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4">
          <div className="flex items-start gap-2">
            <Shield className="text-red-500 mt-0.5" size={16} />
            <div>
              <p className="text-red-800 font-medium text-sm">
                Microphone recording requires HTTPS or localhost
              </p>
              <p className="text-red-700 text-sm mt-1">
                Current browser context is insecure. Microphone APIs are blocked on {diagnostics.hostname}.
              </p>
              <div className="mt-2 text-xs text-red-600">
                <p>Solutions:</p>
                <ul className="list-disc list-inside ml-2 space-y-1">
                  <li>Use <code>https://localhost:3443</code> instead</li>
                  <li>Use ngrok: <code>ngrok http 3000</code></li>
                  <li>Use Cloudflare tunnel</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Secure Context Success */}
      {!isInsecure && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-4">
          <div className="flex items-start gap-2">
            <ShieldCheck className="text-green-500 mt-0.5" size={16} />
            <div>
              <p className="text-green-800 font-medium text-sm">
                Secure context detected ✅
              </p>
              <p className="text-green-700 text-sm">
                Microphone APIs are available for recording.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Diagnostics Details */}
      <div className="grid grid-cols-2 gap-4 text-sm">
        <div className="space-y-2">
          <div className="flex justify-between">
            <span className="text-gray-600 dark:text-gray-400">Secure Context:</span>
            <span className={`font-mono ${diagnostics.isSecureContext ? 'text-green-600' : 'text-red-600'}`}>
              {diagnostics.isSecureContext ? 'true' : 'false'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600 dark:text-gray-400">Protocol:</span>
            <span className={`font-mono ${diagnostics.protocol === 'https:' ? 'text-green-600' : 'text-orange-600'}`}>
              {diagnostics.protocol}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600 dark:text-gray-400">Hostname:</span>
            <span className="font-mono text-gray-700 dark:text-gray-300">
              {diagnostics.hostname}
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between">
            <span className="text-gray-600 dark:text-gray-400">MediaDevices:</span>
            <span className={`font-mono ${diagnostics.mediaDevicesAvailable ? 'text-green-600' : 'text-red-600'}`}>
              {diagnostics.mediaDevicesAvailable ? 'available' : 'unavailable'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600 dark:text-gray-400">getUserMedia:</span>
            <span className={`font-mono ${diagnostics.getUserMediaAvailable ? 'text-green-600' : 'text-red-600'}`}>
              {diagnostics.getUserMediaAvailable ? 'available' : 'unavailable'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600 dark:text-gray-400">Origin:</span>
            <span className="font-mono text-xs text-gray-700 dark:text-gray-300 truncate" title={diagnostics.origin}>
              {diagnostics.origin}
            </span>
          </div>
        </div>
      </div>

      {/* HTTPS Setup Instructions */}
      {needsHTTPS && (
        <div className="mt-4 pt-3 border-t border-gray-200 dark:border-gray-600">
          <div className="flex items-start gap-2">
            <Info className="text-blue-500 mt-0.5" size={16} />
            <div className="text-sm text-gray-600 dark:text-gray-400">
              <p className="font-medium">Quick HTTPS setup:</p>
              <pre className="mt-1 bg-gray-100 dark:bg-gray-700 p-2 rounded text-xs overflow-x-auto">
                {`# Option 1: Use HTTPS proxy
node https-proxy.js
# Then: https://192.168.86.37:3443

# Option 2: Use ngrok
ngrok http 3000
# Use the provided HTTPS URL`}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}