'use client';

import React, { useState, useEffect } from 'react';
import { Search, Settings, TrendingUp, Brain } from 'lucide-react';
import { VoiceCapture } from '@/components/capture/VoiceCapture';
import { ConnectionStatus } from '@/components/ui/ConnectionStatus';
import { SecureContextDiagnostics } from '@/components/ui/SecureContextDiagnostics';
import { CaptureService, LocalCapture } from '@/lib/db';
import { syncService } from '@/services/sync';

export default function HomePage() {
  const [recentCaptures, setRecentCaptures] = useState<LocalCapture[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userId, setUserId] = useState<string>('user-1'); // Default for MVP
  const [storageInfo, setStorageInfo] = useState<{ captures: number; audioSize: number }>({
    captures: 0,
    audioSize: 0
  });

  useEffect(() => {
    loadRecentCaptures();
    loadStorageInfo();
    checkAuthStatus();
  }, [userId]);

  const checkAuthStatus = () => {
    setIsAuthenticated(syncService.isAuthenticated());
  };

  const loadRecentCaptures = async () => {
    try {
      const captures = await CaptureService.getRecentCaptures(userId, 10);
      setRecentCaptures(captures);
    } catch (error) {
      console.error('Failed to load captures:', error);
    }
  };

  const loadStorageInfo = async () => {
    try {
      const info = await CaptureService.getStorageUsage();
      setStorageInfo(info);
    } catch (error) {
      console.error('Failed to load storage info:', error);
    }
  };

  const handleCaptureComplete = (captureId: number) => {
    loadRecentCaptures();
    loadStorageInfo();
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      loadRecentCaptures();
      return;
    }

    try {
      const searchResults = await CaptureService.searchCaptures(userId, searchQuery);
      setRecentCaptures(searchResults);
    } catch (error) {
      console.error('Search failed:', error);
    }
  };

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  };

  const getSyncStateColor = (state: string) => {
    switch (state) {
      case 'LOCAL_ONLY': return 'bg-gray-100 text-gray-700';
      case 'QUEUED': return 'bg-orange-100 text-orange-700';
      case 'UPLOADING': return 'bg-blue-100 text-blue-700';
      case 'UPLOADED': return 'bg-blue-100 text-blue-700';
      case 'TRANSCRIBED': return 'bg-purple-100 text-purple-700';
      case 'STRUCTURED': return 'bg-indigo-100 text-indigo-700';
      case 'INDEXED': return 'bg-green-100 text-green-700';
      case 'FAILED': return 'bg-red-100 text-red-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  const getSyncStateText = (state: string) => {
    switch (state) {
      case 'LOCAL_ONLY': return 'Local';
      case 'QUEUED': return 'Queued';
      case 'UPLOADING': return 'Uploading';
      case 'UPLOADED': return 'Uploaded';
      case 'TRANSCRIBED': return 'Transcribed';
      case 'STRUCTURED': return 'Processed';
      case 'INDEXED': return 'Ready';
      case 'FAILED': return 'Failed';
      default: return state;
    }
  };

  // Demo login for MVP
  const handleQuickAuth = async () => {
    try {
      // For MVP, just set a demo token
      syncService.setAuthToken('demo-token');
      setIsAuthenticated(true);
    } catch (error) {
      console.error('Auth failed:', error);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <Brain className="text-blue-500" />
                Wisdom Capture
              </h1>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                AI-powered knowledge preservation system
              </p>
            </div>
            
            <div className="flex items-center space-x-4">
              <ConnectionStatus />
              <button 
                className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg touch-manipulation"
                style={{ touchAction: 'manipulation' }}
              >
                <Settings size={20} />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 py-8">
        
        {/* Secure Context Diagnostics */}
        <SecureContextDiagnostics />
        
        {/* Auth Status for MVP */}
        {!isAuthenticated && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-yellow-800 font-medium">Demo Mode</p>
                <p className="text-yellow-700 text-sm">Click to simulate authentication for testing</p>
              </div>
              <button
                onClick={handleQuickAuth}
                className="px-4 py-2 bg-yellow-500 text-white rounded-lg hover:bg-yellow-600 touch-manipulation"
                style={{ touchAction: 'manipulation' }}
              >
                Enable Sync
              </button>
            </div>
          </div>
        )}

        {/* Search Bar */}
        <div className="mb-8">
          <div className="flex items-center space-x-3">
            <div className="flex-1 relative">
              <Search size={20} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search your captured wisdom..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                className="w-full pl-10 pr-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              />
            </div>
            <button
              onClick={handleSearch}
              className="px-6 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors touch-manipulation"
              style={{ touchAction: 'manipulation' }}
            >
              Search
            </button>
          </div>
        </div>

        {/* Voice Capture */}
        <div className="mb-8">
          <VoiceCapture 
            userId={userId} 
            onCaptureComplete={handleCaptureComplete}
          />
        </div>

        {/* Storage Info */}
        <div className="bg-white dark:bg-gray-800 rounded-lg p-6 mb-8 border border-gray-200 dark:border-gray-700">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Storage</h3>
              <div className="flex items-center space-x-6 text-sm text-gray-600 dark:text-gray-400">
                <span>{storageInfo.captures} captures</span>
                <span>{storageInfo.audioSize} MB audio</span>
              </div>
            </div>
            <TrendingUp className="text-green-500" size={24} />
          </div>
        </div>

        {/* Recent Captures */}
        <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
          <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
              {searchQuery ? 'Search Results' : 'Recent Captures'}
            </h2>
          </div>
          
          <div className="divide-y divide-gray-200 dark:divide-gray-700">
            {recentCaptures.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <Brain size={48} className="mx-auto text-gray-400 mb-4" />
                <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                  {searchQuery ? 'No results found' : 'No captures yet'}
                </h3>
                <p className="text-gray-600 dark:text-gray-400">
                  {searchQuery 
                    ? 'Try a different search term or capture some thoughts first.'
                    : 'Start capturing your operational wisdom and insights.'
                  }
                </p>
              </div>
            ) : (
              recentCaptures.map((capture) => (
                <div key={capture.id} className="px-6 py-4 hover:bg-gray-50 dark:hover:bg-gray-750">
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-3 mb-2">
                        <h3 className="text-lg font-medium text-gray-900 dark:text-white truncate">
                          {capture.title || `Capture ${capture.id}`}
                        </h3>
                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${getSyncStateColor(capture.syncState)}`}>
                          {getSyncStateText(capture.syncState)}
                        </span>
                      </div>
                      
                      {capture.summary && (
                        <p className="text-gray-600 dark:text-gray-400 text-sm mb-2 line-clamp-2">
                          {capture.summary}
                        </p>
                      )}
                      
                      {capture.concepts && capture.concepts.length > 0 && (
                        <div className="flex flex-wrap gap-1 mb-2">
                          {capture.concepts.slice(0, 3).map((concept, index) => (
                            <span
                              key={index}
                              className="px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded-full"
                            >
                              {concept}
                            </span>
                          ))}
                          {capture.concepts.length > 3 && (
                            <span className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded-full">
                              +{capture.concepts.length - 3} more
                            </span>
                          )}
                        </div>
                      )}
                      
                      <div className="text-xs text-gray-500 dark:text-gray-400">
                        {formatDate(capture.recordedAt)} • {Math.round(capture.audioDuration)}s
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
