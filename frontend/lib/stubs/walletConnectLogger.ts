export function getDefaultLoggerOptions() {
  return {
    level: "silent"
  };
}

export function generatePlatformLogger() {
  const logger = {
    error: (..._args: unknown[]) => {}
  } as const;
  return { logger };
}

export default {
  getDefaultLoggerOptions,
  generatePlatformLogger
};
