
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';

import routes from './routes/index.js';
import { notFound, errorHandler } from './middleware/error.js';

const app = express();

// Trust reverse proxy (Render, etc.) so express-rate-limit reads X-Forwarded-For accurately
app.set('trust proxy', 1);

// Security middleware
app.use(helmet());

const defaultOrigins = [
  'http://localhost:5173',
  'https://web-dev-capstone-zbc7.vercel.app',
  'https://web-dev-capstone-2-y9vr.onrender.com',
];
const envOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((s) => s.trim().replace(/\/+$/, ''))
  .filter(Boolean);
const allowedOrigins = [...new Set([...defaultOrigins, ...envOrigins])];

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);

// Body parser
app.use(express.json({ limit: '1mb' }));

// Logger
if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}



// Rate limiting
app.use(
  '/api/auth/login',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    message: { message: 'Too many attempts, try again later' }
  })
);

app.use(
  '/api/auth/register',
  rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 30,
    message: { message: 'Too many attempts, try again later' }
  })
);

// Home route
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Welcome to MediMate API',
    status: 'Server is running'
  });
});

// Health check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    status: 'ok',
    app: 'MediMate API'
  });
});

// API routes
app.use('/api', routes);

// 404 handler
app.use(notFound);

// Global error handler
app.use(errorHandler);

export default app;
