const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  databaseUrl:
    process.env.DATABASE_URL ||
    'postgresql://postgres:postgres@localhost:5432/tie_club_db',
  jwtSecret:
    process.env.JWT_SECRET ||
    'tie_club_dev_secret_change_before_production_deployment',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  uploadDir: process.env.UPLOAD_DIR
    ? path.resolve(__dirname, '../../', process.env.UPLOAD_DIR)
    : process.env.VERCEL
      ? '/tmp/uploads'
      : path.resolve(__dirname, '../../uploads'),
  maxFileSizeBytes: Number(process.env.MAX_FILE_SIZE_MB || 5) * 1024 * 1024,
};

module.exports = env;
