import { NextRequest, NextResponse } from 'next/server';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8000';

export async function GET(request: NextRequest) {
  console.log('[API] Health check request to:', `${BACKEND_URL}/health`);
  console.log('[API] Request origin:', request.headers.get('origin'));
  
  try {
    const response = await fetch(`${BACKEND_URL}/health`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      console.error('[API] Backend health check failed:', response.status, response.statusText);
      return NextResponse.json(
        { error: 'Backend health check failed', status: response.status },
        { status: 502 }
      );
    }

    const data = await response.json();
    console.log('[API] Health check successful:', data);
    
    return NextResponse.json(data);
  } catch (error) {
    console.error('[API] Health check error:', error);
    return NextResponse.json(
      { error: 'Failed to connect to backend', details: String(error) },
      { status: 500 }
    );
  }
}