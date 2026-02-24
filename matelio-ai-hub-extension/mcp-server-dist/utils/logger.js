export class Logger {
    context;
    constructor(context) {
        this.context = context;
    }
    info(message, ...args) {
        console.error(`[INFO] [${this.context}] ${message}`, ...args);
    }
    warn(message, ...args) {
        console.error(`[WARN] [${this.context}] ${message}`, ...args);
    }
    error(message, error, ...args) {
        console.error(`[ERROR] [${this.context}] ${message}`, error, ...args);
    }
    debug(message, ...args) {
        console.error(`[DEBUG] [${this.context}] ${message}`, ...args);
    }
}
//# sourceMappingURL=logger.js.map