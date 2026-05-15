'use client';

import React, { useState, useEffect } from 'react';
import { Wifi, WifiOff, Cloud, CloudOff, Loader2, CheckCircle, AlertCircle } from 'lucide-react';
import { syncService } from '@/services/sync';

export function ConnectionStatus() {
  const [isOnline, setIsOnline] = useState(true); // Default to online for SSR
  const [isSyncing, setIsSyncing] = useState(false);
  const [queueLength, setQueueLength] = useState(0);
  const [serverStatus, setServerStatus] = useState<'unknown' | 'connected' | 'disconnected'>('unknown');
  const [isClientSide, setIsClientSide] = useState(false);

  useEffect(() => {
    // Mark as client-side and set initial online status
    setIsClientSide(true);
    setIsOnline(navigator.onLine);

    const updateStatus = async () => {
      const status = syncService.getConnectionStatus();
      setIsOnline(status.online);
      setIsSyncing(status.syncing);
      setQueueLength(await status.queueLength);
    };

    // Test server connection
    const testConnection = async () => {
      try {
        const connected = await syncService.testConnection();
        setServerStatus(connected ? 'connected' : 'disconnected');
      } catch {
        setServerStatus('disconnected');
      }
    };

    // Initial status
    updateStatus();
    testConnection();

    // Set up intervals
    const statusInterval = setInterval(updateStatus, 5000);
    const connectionInterval = setInterval(testConnection, 30000);

    // Event listeners
    const handleOnline = () => {
      setIsOnline(true);
      testConnection();
    };
    
    const handleOffline = () => {
      setIsOnline(false);
      setServerStatus('disconnected');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      clearInterval(statusInterval);
      clearInterval(connectionInterval);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const getStatusIcon = () => {
    if (!isOnline) {
      return <WifiOff size={16} className="text-red-500" />;
    }
    
    if (isSyncing) {
      return <Loader2 size={16} className="text-blue-500 animate-spin" />;
    }
    
    if (serverStatus === 'connected') {
      return <CheckCircle size={16} className="text-green-500" />;
    }
    
    if (serverStatus === 'disconnected') {
      return <AlertCircle size={16} className="text-red-500" />;
    }
    
    return <Cloud size={16} className="text-gray-400" />;
  };

  const getStatusText = () => {
    if (!isOnline) return 'Offline';
    if (isSyncing) return 'Syncing...';
    if (serverStatus === 'connected') return 'Connected';
    if (serverStatus === 'disconnected') return 'Server Unavailable';
    return 'Checking...';
  };

  const getStatusColor = () => {
    if (!isOnline || serverStatus === 'disconnected') return 'text-red-600';
    if (isSyncing) return 'text-blue-600';
    if (serverStatus === 'connected') return 'text-green-600';
    return 'text-gray-600';
  };

  return (
    <div className="flex items-center space-x-2 text-sm">
      {getStatusIcon()}
      <span className={`font-medium ${getStatusColor()}`}>
        {getStatusText()}
      </span>
      
      {queueLength > 0 && (
        <span className="px-2 py-1 bg-orange-100 text-orange-700 rounded-full text-xs font-medium">
          {queueLength} pending
        </span>
      )}
      
      {!isOnline && (
        <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-medium">
          Working offline
        </span>
      )}
    </div>
  );
}