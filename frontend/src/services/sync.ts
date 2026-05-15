import { CaptureService, LocalCapture, SyncQueue, db } from '@/lib/db';

export interface ApiCapture {
  id: string;
  user_id: string;
  audio_blob: string; // base64
  audio_filename: string;
  audio_mime_type: string;
  audio_duration: number;
  transcript?: string;
  title?: string;
  summary?: string;
  concepts?: string[];
  heuristics?: string[];
  anti_patterns?: string[];
  diagnostic_signals?: string[];
  decision_rules?: string[];
  tradeoffs?: string[];
  operational_risks?: string[];
  related_domains?: string[];
  emotional_tone?: string;
  confidence_score?: number;
  sync_state: string;
  processing_errors?: any;
  created_at: string;
  updated_at: string;
  recorded_at: string;
  user_notes?: string;
  user_tags?: string[];
  is_archived: boolean;
}

class SyncService {
  private baseUrl: string;
  private token: string | null = null;
  private isOnline: boolean = true;
  private syncInProgress: boolean = false;
  private retryTimeouts: Map<number, NodeJS.Timeout> = new Map();

  constructor() {
    // Use Next.js API proxy routes instead of direct backend calls
    this.baseUrl = ''; // Empty base URL for relative paths
    this.setupOnlineStatusListener();
    this.loadAuthToken();
    
    // Start sync process
    this.startPeriodicSync();
  }

  private setupOnlineStatusListener(): void {
    if (typeof window !== 'undefined') {
      this.isOnline = navigator.onLine;
      
      window.addEventListener('online', () => {
        this.isOnline = true;
        this.triggerSync();
      });

      window.addEventListener('offline', () => {
        this.isOnline = false;
      });
    }
  }

  private loadAuthToken(): void {
    if (typeof window !== 'undefined') {
      this.token = localStorage.getItem('auth_token');
    }
  }

  public setAuthToken(token: string): void {
    this.token = token;
    if (typeof window !== 'undefined') {
      localStorage.setItem('auth_token', token);
    }
  }

  public clearAuthToken(): void {
    this.token = null;
    if (typeof window !== 'undefined') {
      localStorage.removeItem('auth_token');
    }
  }

  private async makeRequest(endpoint: string, options: RequestInit = {}): Promise<Response> {
    // Use Next.js API proxy routes - remove /api/v1 prefix since proxies handle it
    const url = `${this.baseUrl}/api${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    if (process.env.NEXT_PUBLIC_DEBUG_API === 'true') {
      console.log('[SyncService] Making request to:', url);
      console.log('[SyncService] Current origin:', typeof window !== 'undefined' ? window.location.origin : 'SSR');
    }

    const response = await fetch(url, {
      ...options,
      headers,
    });

    if (response.status === 401) {
      this.clearAuthToken();
      throw new Error('Authentication required');
    }

    return response;
  }

  async uploadCapture(capture: LocalCapture): Promise<string> {
    if (!this.isOnline) {
      throw new Error('Cannot upload while offline');
    }

    const formData = new FormData();
    formData.append('audio_file', capture.audioBlob, capture.audioFilename);
    formData.append('user_id', capture.userId);
    formData.append('recorded_at', capture.recordedAt.toISOString());

    if (process.env.NEXT_PUBLIC_DEBUG_API === 'true') {
      console.log('[SyncService] Uploading capture:', {
        filename: capture.audioFilename,
        size: capture.audioBlob.size,
        userId: capture.userId
      });
    }

    // Use Next.js API proxy route
    const response = await fetch('/api/capture', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.token}`
      },
      body: formData
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(`Upload failed: ${response.statusText} - ${JSON.stringify(errorData)}`);
    }

    const result = await response.json();
    return result.id;
  }

  async updateCapture(serverId: string, updates: Partial<LocalCapture>): Promise<void> {
    const response = await this.makeRequest(`/captures/${serverId}`, {
      method: 'PUT',
      body: JSON.stringify({
        user_notes: updates.userNotes,
        user_tags: updates.userTags,
        is_archived: updates.isArchived
      })
    });

    if (!response.ok) {
      throw new Error(`Update failed: ${response.statusText}`);
    }
  }

  async deleteCapture(serverId: string): Promise<void> {
    const response = await this.makeRequest(`/captures/${serverId}`, {
      method: 'DELETE'
    });

    if (!response.ok) {
      throw new Error(`Delete failed: ${response.statusText}`);
    }
  }

  async fetchCapture(serverId: string): Promise<ApiCapture> {
    const response = await this.makeRequest(`/captures/${serverId}`);
    
    if (!response.ok) {
      throw new Error(`Fetch failed: ${response.statusText}`);
    }

    return await response.json();
  }

  async searchCaptures(query: string, userId: string): Promise<ApiCapture[]> {
    const response = await this.makeRequest(
      `/search?query=${encodeURIComponent(query)}&user_id=${userId}`
    );
    
    if (!response.ok) {
      throw new Error(`Search failed: ${response.statusText}`);
    }

    const result = await response.json();
    return result.results || [];
  }

  private async blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = reader.result as string;
        resolve(base64.split(',')[1]); // Remove data:mime;base64, prefix
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  // Sync queue management
  public async triggerSync(): Promise<void> {
    if (!this.isOnline || this.syncInProgress || !this.token) {
      return;
    }

    this.syncInProgress = true;

    try {
      await this.processSyncQueue();
    } catch (error) {
      console.error('Sync failed:', error);
    } finally {
      this.syncInProgress = false;
    }
  }

  private async processSyncQueue(): Promise<void> {
    const queueItem = await CaptureService.getNextQueueItem();
    
    if (!queueItem) {
      return;
    }

    try {
      await this.processSyncItem(queueItem);
      await CaptureService.removeFromQueue(queueItem.id!);
      
      // Process next item
      setTimeout(() => this.processSyncQueue(), 100);
      
    } catch (error) {
      console.error('Sync item failed:', error);
      await this.handleSyncItemError(queueItem);
    }
  }

  private async processSyncItem(item: SyncQueue): Promise<void> {
    const capture = await CaptureService.getCapture(item.captureId);
    
    if (!capture) {
      throw new Error('Capture not found');
    }

    switch (item.action) {
      case 'upload':
        const serverId = await this.uploadCapture(capture);
        await CaptureService.updateCapture(item.captureId, {
          serverId,
          syncState: 'UPLOADED'
        });
        break;

      case 'update':
        if (!capture.serverId) {
          throw new Error('Cannot update capture without server ID');
        }
        await this.updateCapture(capture.serverId, capture);
        break;

      case 'delete':
        if (capture.serverId) {
          await this.deleteCapture(capture.serverId);
        }
        await db.captures.delete(item.captureId);
        break;
    }
  }

  private async handleSyncItemError(item: SyncQueue): Promise<void> {
    const maxRetries = 5;
    const retryDelays = [1000, 2000, 5000, 10000, 30000]; // Exponential backoff

    await CaptureService.markQueueItemFailed(item.id!);
    
    if (item.retryCount < maxRetries) {
      const delay = retryDelays[Math.min(item.retryCount, retryDelays.length - 1)];
      
      const timeout = setTimeout(() => {
        this.triggerSync();
        this.retryTimeouts.delete(item.id!);
      }, delay);
      
      this.retryTimeouts.set(item.id!, timeout);
    } else {
      // Max retries reached, mark capture as failed
      const capture = await CaptureService.getCapture(item.captureId);
      if (capture) {
        await CaptureService.updateCapture(item.captureId, {
          syncState: 'FAILED',
          processingErrors: { error: 'Max sync retries exceeded' }
        });
      }
      await CaptureService.removeFromQueue(item.id!);
    }
  }

  private startPeriodicSync(): void {
    // Sync every 30 seconds when online
    setInterval(() => {
      if (this.isOnline) {
        this.triggerSync();
      }
    }, 30000);

    // Initial sync
    setTimeout(() => this.triggerSync(), 1000);
  }

  // Connection testing
  async testConnection(): Promise<boolean> {
    try {
      if (process.env.NEXT_PUBLIC_DEBUG_API === 'true') {
        console.log('[SyncService] Testing connection to /api/health');
      }
      
      const response = await fetch('/api/health');
      const success = response.ok;
      
      if (process.env.NEXT_PUBLIC_DEBUG_API === 'true') {
        console.log('[SyncService] Connection test result:', success);
      }
      
      return success;
    } catch (error) {
      if (process.env.NEXT_PUBLIC_DEBUG_API === 'true') {
        console.log('[SyncService] Connection test failed:', error);
      }
      return false;
    }
  }

  // Auth methods
  async login(email: string, password: string): Promise<{ token: string; userId: string }> {
    const formData = new FormData();
    formData.append('email', email);
    formData.append('password', password);

    const response = await fetch(`${this.baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      body: formData
    });

    if (!response.ok) {
      throw new Error('Login failed');
    }

    const result = await response.json();
    this.setAuthToken(result.access_token);
    
    return {
      token: result.access_token,
      userId: result.user_id
    };
  }

  async register(email: string, password: string): Promise<{ token: string; userId: string }> {
    const formData = new FormData();
    formData.append('email', email);
    formData.append('password', password);

    const response = await fetch(`${this.baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      body: formData
    });

    if (!response.ok) {
      throw new Error('Registration failed');
    }

    const result = await response.json();
    this.setAuthToken(result.access_token);
    
    return {
      token: result.access_token,
      userId: result.user_id
    };
  }

  // Status methods
  public getConnectionStatus(): { online: boolean; syncing: boolean; queueLength: Promise<number> } {
    return {
      online: this.isOnline,
      syncing: this.syncInProgress,
      queueLength: CaptureService.getQueueLength()
    };
  }

  public isAuthenticated(): boolean {
    return !!this.token;
  }
}

export const syncService = new SyncService();