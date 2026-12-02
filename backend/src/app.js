
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';

import routes from './routes/index.js';
import { notFound, errorHandler } from './middleware/error.js';

const app = express();

// Security middleware
app.use(helmet());

app.use(
  cors({
    origin: (
      process.env.VITE_API_URL|| 'http://localhost:5173'
    )
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    credentials: true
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
