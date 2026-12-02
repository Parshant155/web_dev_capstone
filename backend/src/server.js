import 'dotenv/config';
if (!process.env.TZ) process.env.TZ = 'Asia/Kolkata';
import app from './app.js';
import connectDB from './config/db.js';

const PORT = process.env.PORT || 5000;

for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET']) {
  if (!process.env[key]) {
    console.error(`Missing ${key} in backend/.env`);
    process.exit(1);
  }
}

connectDB()
  .then(() => app.listen(PORT, () => console.log(`MediMate API running on http://localhost:${PORT}`)))
  .catch((err) => {
    console.error('Startup error:', err.message);
    process.exit(1);
  });
