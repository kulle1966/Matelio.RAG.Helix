import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import { join } from 'path';
import { existsSync, mkdirSync } from 'fs';

const logDir = process.env.LOG_DIR || join(process.cwd(), 'logs');

if (!existsSync(logDir)) {
  mkdirSync(logDir, { recursive: true });
}

const customFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
  winston.format.printf(({ timestamp, level, message, context }) => {
    return `${timestamp} [${level.toUpperCase()}] [${context || 'APP'}] ${message}`;
  })
);

const fileRotateTransport = new DailyRotateFile({
  filename: join(logDir, 'mcp-server-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  maxSize: '20m',
  maxFiles: '14d',
  level: process.env.LOG_LEVEL || 'info',
  format: customFormat
});

const errorRotateTransport = new DailyRotateFile({
  filename: join(logDir, 'mcp-server-error-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  maxSize: '20m',
  maxFiles: '30d',
  level: 'error',
  format: customFormat
});

const consoleTransport = new winston.transports.Console({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.colorize(),
    winston.format.timestamp({ format: 'HH:mm:ss.SSS' }),
    winston.format.printf(({ timestamp, level, message, context }) => {
      return `${timestamp} ${level} [${context || 'APP'}] ${message}`;
    })
  )
});

const winstonLogger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  transports: [fileRotateTransport, errorRotateTransport, consoleTransport],
  exitOnError: false
});

export class Logger {
  private context: string;

  constructor(context: string) {
    this.context = context;
  }

  error(message: string, error?: Error): void {
    winstonLogger.error({ context: this.context, message, error: error?.message, stack: error?.stack });
  }

  warn(message: string): void {
    winstonLogger.warn({ context: this.context, message });
  }

  info(message: string): void {
    winstonLogger.info({ context: this.context, message });
  }

  debug(message: string): void {
    winstonLogger.debug({ context: this.context, message });
  }
}
