const https = require('https');
const httpProxy = require('http-proxy');
const fs = require('fs');

// Create a proxy server that forwards requests to the Next.js dev server
const proxy = httpProxy.createProxyServer({
  target: 'http://localhost:3000',
  changeOrigin: true,
  ws: true // Enable WebSocket proxying for hot reloading
});

// Read SSL certificates
const options = {
  key: fs.readFileSync('./localhost.key'),
  cert: fs.readFileSync('./localhost.crt')
};

// Create HTTPS server
const server = https.createServer(options, (req, res) => {
  proxy.web(req, res, {}, (err) => {
    if (err) {
      console.error('Proxy error:', err);
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('Proxy error');
    }
  });
});

// Handle WebSocket connections for hot reloading
server.on('upgrade', (req, socket, head) => {
  proxy.ws(req, socket, head);
});

// Start the HTTPS proxy server
const HTTPS_PORT = 3443;
server.listen(HTTPS_PORT, '0.0.0.0', () => {
  console.log(`🔒 HTTPS proxy running at:`);
  console.log(`   Local:    https://localhost:${HTTPS_PORT}`);
  console.log(`   Network:  https://192.168.86.37:${HTTPS_PORT}`);
  console.log(`   (Proxying to http://localhost:3000)`);
});

// Handle proxy errors
proxy.on('error', (err, req, res) => {
  console.error('Proxy error:', err);
});