/**
 * Simple logger utility for consistent logging
 */
export class Logger {
  constructor(private context: string) {}

  private format(level: string, message: string): string {
    const timestamp = new Date().toISOString();
    return `[${timestamp}] [${level}] [${this.context}] ${message}`;
  }

  info(message: string): void {
    console.log(this.format('INFO', message));
  }

  warn(message: string): void {
    console.warn(this.format('WARN', message));
  }

  error(message: string | Error): void {
    const msg = message instanceof Error ? message.message : message;
    console.error(this.format('ERROR', msg));
  }

  debug(message: string): void {
    console.debug(this.format('DEBUG', message));
  }
}
