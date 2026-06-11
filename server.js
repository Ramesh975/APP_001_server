require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { passport } = require('./config/passport');
const connectDB = require('./config/db');
const authRoutes         = require('./routes/authRoutes');
const articleRoutes      = require('./routes/articleRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const { initSocket } = require('./utils/socket');

const app = express();
const server = http.createServer(app);

// Connect to MongoDB
connectDB();

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10000,
  message: { message: 'Too many requests, please try again later' },
  skip: (req) => {
    // Skip rate limiting in development or for localhost loopback
    return process.env.NODE_ENV !== 'production' || 
           req.ip === '127.0.0.1' || 
           req.ip === '::1' || 
           req.ip === 'localhost';
  }
});

const clientUrls = [
  process.env.CLIENT_URL || 'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5174',
];

// Initialize Socket.io
initSocket(server, clientUrls);

// Middleware
app.use(limiter);
app.use(cors({
  origin: clientUrls,
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(passport.initialize());

// Routes
app.use('/api/auth',          authRoutes);
app.use('/api/articles',      articleRoutes);
app.use('/api/notifications', notificationRoutes);

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'ok', timestamp: new Date() }));

// 404 handler
app.use((req, res) => res.status(404).json({ message: 'Route not found' }));

// Global error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({ message: err.message || 'Internal server error' });
});

const PORT = process.env.PORT || 5000;

const startServer = () => {
  server.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
  });
};

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.warn(`⚠️ Port ${PORT} is busy. Retrying connection in 1 second...`);
    setTimeout(() => {
      try {
        server.close();
      } catch (_) {}
      server.listen(PORT, () => {
        console.log(`🚀 Server running on port ${PORT}`);
      });
    }, 1000);
  } else {
    console.error('❌ Server error:', error);
  }
});

startServer();
