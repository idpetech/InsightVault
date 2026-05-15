# HTTPS Mobile Development Setup

This guide explains how to set up HTTPS for mobile microphone testing during development.

## Problem

Modern browsers require HTTPS for microphone access on non-localhost domains. When testing on mobile devices or LAN networks, you need HTTPS to use voice recording features.

## Quick Solutions

### Option 1: Use Local HTTPS Proxy (Already Configured)

The project includes an HTTPS proxy server that forwards requests to the Next.js dev server.

```bash
# Terminal 1: Start Next.js dev server
npm run dev -- --webpack

# Terminal 2: Start HTTPS proxy (in frontend directory)
node https-proxy.js
```

**Access URLs:**
- Desktop: https://localhost:3443
- Mobile/LAN: https://192.168.86.37:3443 (replace with your IP)

**Note:** You'll get a security warning for self-signed certificates. Click "Advanced" → "Proceed to site" to continue.

### Option 2: Ngrok (Recommended for Mobile Testing)

Ngrok creates a secure public tunnel to your local development server.

#### Install ngrok:
```bash
# Using homebrew (macOS)
brew install ngrok

# Or download from https://ngrok.com/download
```

#### Setup:
```bash
# 1. Start your Next.js dev server
npm run dev -- --webpack

# 2. In another terminal, create tunnel
ngrok http 3000
```

#### Result:
```
Session Status: online
Forwarding: https://abc123.ngrok.io -> http://localhost:3000
```

**Use the https://abc123.ngrok.io URL on mobile devices.**

### Option 3: Cloudflare Tunnel

Cloudflare Tunnel provides secure access without exposing ports.

#### Install:
```bash
# Download cloudflared
curl -L https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-darwin-amd64.tgz | tar xzf -
sudo mv cloudflared /usr/local/bin
```

#### Quick tunnel (no account needed):
```bash
# 1. Start your Next.js dev server
npm run dev -- --webpack

# 2. Create tunnel
cloudflared tunnel --url http://localhost:3000
```

#### Result:
```
Your quick tunnel: https://xyz123.trycloudflare.com
```

**Use the provided HTTPS URL on mobile devices.**

## Environment Configuration

### For ngrok/Cloudflare tunnels:

Update your `.env.local`:

```bash
# Backend API URL (update your local IP)
BACKEND_URL=http://192.168.1.100:8000  # Your computer's LAN IP

# Public environment
NEXT_PUBLIC_ENVIRONMENT=development
NEXT_PUBLIC_DEBUG_API=true
```

### Backend CORS:

The backend is already configured to allow all origins in development:

```python
# backend/app/core/config.py
cors_origins: str = "*"  # Development - allows all origins
```

## Testing Steps

1. **Start Backend:**
   ```bash
   cd backend
   source .venv/bin/activate
   uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
   ```

2. **Start Frontend:**
   ```bash
   cd frontend
   npm run dev -- --webpack
   ```

3. **Create HTTPS Access:**
   - **Option A:** `node https-proxy.js` → https://192.168.1.100:3443
   - **Option B:** `ngrok http 3000` → https://abc123.ngrok.io
   - **Option C:** `cloudflared tunnel --url http://localhost:3000` → https://xyz123.trycloudflare.com

4. **Test on Mobile:**
   - Open the HTTPS URL
   - Accept security warnings (for self-signed certs)
   - Grant microphone permission when prompted
   - Test voice recording

## Troubleshooting

### "Microphone access requires HTTPS"
- Ensure you're using an HTTPS URL (not HTTP)
- Check that the green lock icon appears in browser

### "Permission denied" on mobile
- Clear browser data for the site
- Try incognito/private mode
- Manually enable microphone in browser settings

### CORS errors
- Verify backend is running with CORS_ORIGINS="*"
- Check that BACKEND_URL in .env.local points to your local IP
- Restart both frontend and backend after config changes

### Tunnel connection issues
- For ngrok: Check your ngrok account limits
- For Cloudflare: Try a different region with `--region us`
- Verify your local dev server is running first

## Production Considerations

⚠️ **Important:** These are development-only setups!

For production:
- Use proper SSL certificates (Let's Encrypt, etc.)
- Configure specific CORS origins (not "*")
- Use environment-specific configurations
- Implement proper authentication and security headers

## Security Notes

- Self-signed certificates trigger browser warnings (expected)
- Tunnels expose your local server publicly (close when done)
- Never commit tunnel URLs to version control
- Use tunnels only for temporary testing

---

**Quick Start Command:**
```bash
# All-in-one development setup
npm run dev -- --webpack && ngrok http 3000
```

Then use the ngrok HTTPS URL for mobile testing!