import { NextRequest, NextResponse } from 'next/server';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8000';

export async function POST(request: NextRequest) {
  console.log('[API] Capture upload request to:', `${BACKEND_URL}/api/v1/captures/`);
  console.log('[API] Request origin:', request.headers.get('origin'));
  
  try {
    // Get the FormData from the request
    const formData = await request.formData();
    
    // Log capture details for debugging
    const audioFile = formData.get('audio_file') as File;
    if (audioFile) {
      console.log('[API] Audio file:', {
        name: audioFile.name,
        size: audioFile.size,
        type: audioFile.type
      });
    }

    // Forward the request to FastAPI
    const response = await fetch(`${BACKEND_URL}/api/v1/captures/`, {
      method: 'POST',
      body: formData, // Forward FormData as-is
      // Don't set Content-Type header - let fetch handle multipart boundaries
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[API] Capture upload failed:', response.status, errorText);
      return NextResponse.json(
        { error: 'Capture upload failed', status: response.status, details: errorText },
        { status: response.status }
      );
    }

    const data = await response.json();
    console.log('[API] Capture upload successful:', data.id);
    
    return NextResponse.json(data);
  } catch (error) {
    console.error('[API] Capture upload error:', error);
    return NextResponse.json(
      { error: 'Failed to upload capture', details: String(error) },
      { status: 500 }
    );
  }
}