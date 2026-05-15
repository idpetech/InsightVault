import { NextRequest, NextResponse } from 'next/server';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8000';

export async function POST(request: NextRequest) {
  console.log('[API] Transcribe request to:', `${BACKEND_URL}/api/v1/transcribe/`);
  console.log('[API] Request origin:', request.headers.get('origin'));
  
  try {
    // Get the FormData from the request
    const formData = await request.formData();
    
    // Log audio file details for debugging
    const audioFile = formData.get('audio_file') as File;
    if (audioFile) {
      console.log('[API] Audio file for transcription:', {
        name: audioFile.name,
        size: audioFile.size,
        type: audioFile.type
      });
    }

    // Forward the request to FastAPI
    const response = await fetch(`${BACKEND_URL}/api/v1/transcribe/`, {
      method: 'POST',
      body: formData, // Forward FormData as-is
      // Don't set Content-Type header - let fetch handle multipart boundaries
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[API] Transcription failed:', response.status, errorText);
      return NextResponse.json(
        { error: 'Transcription failed', status: response.status, details: errorText },
        { status: response.status }
      );
    }

    const data = await response.json();
    console.log('[API] Transcription successful');
    
    return NextResponse.json(data);
  } catch (error) {
    console.error('[API] Transcription error:', error);
    return NextResponse.json(
      { error: 'Failed to transcribe audio', details: String(error) },
      { status: 500 }
    );
  }
}