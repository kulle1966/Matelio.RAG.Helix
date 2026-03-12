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
  filename: join(logDir, 'jira-mcp-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  maxSize: '20m',
  maxFiles: '14d',
  level: process.env.LOG_LEVEL || 'info',
  format: customFormat
});

const errorRotateTransport = new DailyRotateFile({
  filename: join(logDir, 'jira-mcp-error-%DATE%.log'),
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
});

export class Logger {
  private context: string;

  constructor(context: string) {
    this.context = context;
  }

  info(message: string) {
    winstonLogger.info(message, { context: this.context });
  }

  warn(message: string) {
    winstonLogger.warn(message, { context: this.context });
  }

  error(message: string, error?: Error) {
    const errorMsg = error ? `${message}: ${error.message}\n${error.stack}` : message;
    winstonLogger.error(errorMsg, { context: this.context });
  }

  debug(message: string) {
    winstonLogger.debug(message, { context: this.context });
  }
}
