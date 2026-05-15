# Deployment Guide

## Quick Start with Docker Compose

The easiest way to deploy the entire Wisdom Capture stack is using Docker Compose:

```bash
# Clone and navigate to the project
cd wisdom-capture

# Set required environment variables
export OPENAI_API_KEY="sk-your-openai-key-here"
export SECRET_KEY="your-secure-secret-key-here"

# Start all services
docker-compose up -d

# Check status
docker-compose ps

# View logs
docker-compose logs -f
```

The application will be available at:
- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- Database: localhost:5432

## Manual Deployment

### 1. Database Setup (PostgreSQL with pgvector)

```bash
# Install PostgreSQL and pgvector
sudo apt-get install postgresql postgresql-contrib

# Install pgvector extension
git clone https://github.com/pgvector/pgvector.git
cd pgvector
make
sudo make install

# Create database
sudo -u postgres psql
CREATE DATABASE wisdom_capture;
CREATE USER wisdom_user WITH PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE wisdom_capture TO wisdom_user;
\q
```

### 2. Backend Deployment (FastAPI)

```bash
cd backend

# Create virtual environment
python3 -m venv .venv
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env with your settings

# Run with production server
gunicorn app.main:app -w 4 -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:8000
```

### 3. Frontend Deployment (Next.js)

```bash
cd frontend

# Install dependencies
npm ci

# Configure environment
cp .env.local.example .env.local
# Edit .env.local with your settings

# Build for production
npm run build

# Start production server
npm start
```

## Railway Deployment

### Backend on Railway

1. Create a new Railway project
2. Connect your repository
3. Add environment variables:
   - `OPENAI_API_KEY`: Your OpenAI API key
   - `SECRET_KEY`: Generate a secure key
   - `DATABASE_URL`: Railway will provide PostgreSQL automatically
4. Add PostgreSQL addon
5. Deploy

### Frontend on Vercel

1. Connect your repository to Vercel
2. Set framework preset to "Next.js"
3. Add environment variables:
   - `NEXT_PUBLIC_API_URL`: Your Railway backend URL
4. Deploy

## Production Considerations

### Security
- Use HTTPS in production
- Set strong SECRET_KEY
- Rotate API keys regularly
- Enable rate limiting
- Use environment-specific CORS origins

### Database
- Set up backups
- Monitor disk usage
- Optimize queries
- Consider read replicas for scale

### Monitoring
- Set up health checks
- Monitor API response times
- Track error rates
- Monitor storage usage

### Scaling
- Use horizontal scaling for backend
- Implement database connection pooling
- Add Redis for caching
- Use CDN for frontend assets

## Environment Variables Reference

### Backend (.env)
```env
DATABASE_URL=postgresql://user:pass@host:5432/wisdom_capture
OPENAI_API_KEY=sk-your-openai-key
SECRET_KEY=your-secure-secret-key
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
CORS_ORIGINS=https://yourdomain.com
MAX_FILE_SIZE=52428800
UPLOAD_DIR=uploads
```

### Frontend (.env.local)
```env
NEXT_PUBLIC_API_URL=https://your-backend-url.com
NEXT_PUBLIC_WS_URL=wss://your-backend-url.com
NEXT_PUBLIC_ENVIRONMENT=production
```

## Troubleshooting

### Common Issues

1. **CORS Errors**
   - Verify CORS_ORIGINS includes your frontend domain
   - Check protocol (http vs https) matches

2. **Database Connection**
   - Verify DATABASE_URL format
   - Ensure pgvector extension is installed
   - Check firewall settings

3. **Voice Capture Issues**
   - HTTPS required for microphone access
   - Check browser permissions
   - Verify mobile compatibility

4. **Build Failures**
   - Ensure all environment variables are set
   - Check Node.js/Python versions
   - Clear build caches

### Health Checks

```bash
# Backend health
curl https://your-backend-url.com/health

# Test authentication
curl -X POST https://your-backend-url.com/api/v1/auth/register \
  -F "email=test@example.com" \
  -F "password=testpass123"

# Frontend connectivity
curl https://your-frontend-url.com
```

## Backup and Recovery

### Database Backup
```bash
pg_dump -h host -U user -d wisdom_capture > backup.sql
```

### File Storage Backup
```bash
# Backup uploaded audio files
tar -czf uploads-backup.tar.gz uploads/
```

### Restoration
```bash
# Restore database
psql -h host -U user -d wisdom_capture < backup.sql

# Restore files
tar -xzf uploads-backup.tar.gz
```

## Performance Optimization

### Backend
- Enable connection pooling
- Add database indexes
- Implement caching
- Use background job queues

### Frontend
- Enable Next.js optimization
- Use CDN for static assets
- Implement service workers
- Add offline caching

### Database
- Regular VACUUM and ANALYZE
- Index optimization
- Query performance monitoring
- Connection pooling

---

Your Wisdom Capture system is ready for production! 🚀