import Dexie, { Table } from 'dexie';

export interface LocalCapture {
  id?: number;
  serverId?: string;
  userId: string;
  audioBlob: Blob;
  audioFilename: string;
  audioMimeType: string;
  audioDuration: number;
  transcript?: string;
  title?: string;
  summary?: string;
  concepts?: string[];
  heuristics?: string[];
  antiPatterns?: string[];
  diagnosticSignals?: string[];
  decisionRules?: string[];
  tradeoffs?: string[];
  operationalRisks?: string[];
  relatedDomains?: string[];
  emotionalTone?: string;
  confidenceScore?: number;
  syncState: 'LOCAL_ONLY' | 'QUEUED' | 'UPLOADING' | 'UPLOADED' | 'TRANSCRIBED' | 'STRUCTURED' | 'INDEXED' | 'FAILED';
  processingErrors?: any;
  createdAt: Date;
  updatedAt: Date;
  recordedAt: Date;
  userNotes?: string;
  userTags?: string[];
  isArchived: boolean;
  retryCount?: number;
  lastSyncAttempt?: Date;
}

export interface SyncQueue {
  id?: number;
  captureId: number;
  action: 'upload' | 'update' | 'delete';
  retryCount: number;
  lastAttempt?: Date;
  createdAt: Date;
}

export class WisdomCaptureDB extends Dexie {
  captures!: Table<LocalCapture>;
  syncQueue!: Table<SyncQueue>;

  constructor() {
    super('WisdomCaptureDB');
    
    this.version(1).stores({
      captures: '++id, serverId, userId, syncState, createdAt, recordedAt, isArchived',
      syncQueue: '++id, captureId, action, createdAt, lastAttempt'
    });
  }
}

export const db = new WisdomCaptureDB();

// Database operations
export class CaptureService {
  static async saveCapture(capture: Omit<LocalCapture, 'id' | 'createdAt' | 'updatedAt'>): Promise<number> {
    const now = new Date();
    const captureWithTimestamps = {
      ...capture,
      createdAt: now,
      updatedAt: now,
      syncState: 'LOCAL_ONLY' as const,
      isArchived: false,
      retryCount: 0
    };
    
    const id = await db.captures.add(captureWithTimestamps);
    
    // Add to sync queue
    await this.addToSyncQueue(id, 'upload');
    
    return id;
  }

  static async updateCapture(id: number, updates: Partial<LocalCapture>): Promise<void> {
    const updatedData = {
      ...updates,
      updatedAt: new Date()
    };
    
    await db.captures.update(id, updatedData);
    
    // Add to sync queue if not already uploaded
    const capture = await db.captures.get(id);
    if (capture && !capture.serverId) {
      await this.addToSyncQueue(id, 'update');
    }
  }

  static async getCapture(id: number): Promise<LocalCapture | undefined> {
    return await db.captures.get(id);
  }

  static async getAllCaptures(userId: string): Promise<LocalCapture[]> {
    return await db.captures
      .where('userId')
      .equals(userId)
      .and(capture => !capture.isArchived)
      .reverse()
      .sortBy('recordedAt');
  }

  static async getRecentCaptures(userId: string, limit: number = 20): Promise<LocalCapture[]> {
    return await db.captures
      .where('userId')
      .equals(userId)
      .and(capture => !capture.isArchived)
      .reverse()
      .sortBy('recordedAt')
      .then(captures => captures.slice(0, limit));
  }

  static async deleteCapture(id: number): Promise<void> {
    const capture = await db.captures.get(id);
    if (capture?.serverId) {
      // If synced, mark for deletion on server
      await this.addToSyncQueue(id, 'delete');
      await db.captures.update(id, { isArchived: true });
    } else {
      // If not synced, just delete locally
      await db.captures.delete(id);
      await db.syncQueue.where('captureId').equals(id).delete();
    }
  }

  static async searchCaptures(userId: string, query: string): Promise<LocalCapture[]> {
    const lowerQuery = query.toLowerCase();
    
    return await db.captures
      .where('userId')
      .equals(userId)
      .and(capture => 
        !capture.isArchived && 
        (
          capture.title?.toLowerCase().includes(lowerQuery) ||
          capture.summary?.toLowerCase().includes(lowerQuery) ||
          capture.transcript?.toLowerCase().includes(lowerQuery) ||
          capture.concepts?.some(c => c.toLowerCase().includes(lowerQuery)) ||
          capture.heuristics?.some(h => h.toLowerCase().includes(lowerQuery)) ||
          capture.userNotes?.toLowerCase().includes(lowerQuery)
        )
      )
      .reverse()
      .sortBy('recordedAt');
  }

  static async addToSyncQueue(captureId: number, action: 'upload' | 'update' | 'delete'): Promise<void> {
    // Remove existing queue items for this capture/action
    await db.syncQueue.where(['captureId', 'action']).equals([captureId, action]).delete();
    
    await db.syncQueue.add({
      captureId,
      action,
      retryCount: 0,
      createdAt: new Date()
    });
  }

  static async getNextQueueItem(): Promise<SyncQueue | undefined> {
    return await db.syncQueue
      .orderBy('createdAt')
      .first();
  }

  static async markQueueItemFailed(id: number): Promise<void> {
    const item = await db.syncQueue.get(id);
    if (item) {
      await db.syncQueue.update(id, {
        retryCount: item.retryCount + 1,
        lastAttempt: new Date()
      });
    }
  }

  static async removeFromQueue(id: number): Promise<void> {
    await db.syncQueue.delete(id);
  }

  static async getQueueLength(): Promise<number> {
    return await db.syncQueue.count();
  }

  static async clearSyncedCaptures(): Promise<void> {
    // Remove captures that have been successfully synced and processed
    await db.captures
      .where('syncState')
      .equals('INDEXED')
      .and(capture => !!capture.serverId)
      .delete();
  }

  // Utility methods for offline functionality
  static async getStorageUsage(): Promise<{ captures: number; audioSize: number }> {
    const captures = await db.captures.toArray();
    const audioSize = captures.reduce((total, capture) => {
      return total + (capture.audioBlob?.size || 0);
    }, 0);

    return {
      captures: captures.length,
      audioSize: Math.round(audioSize / 1024 / 1024 * 100) / 100 // MB
    };
  }

  static async cleanupOldCaptures(daysToKeep: number = 30): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);
    
    const oldCaptures = await db.captures
      .where('createdAt')
      .below(cutoffDate)
      .and(capture => capture.syncState === 'INDEXED' && !!capture.serverId)
      .toArray();

    await db.captures.bulkDelete(oldCaptures.map(c => c.id!));
    
    return oldCaptures.length;
  }
}