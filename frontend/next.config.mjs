/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    typedRoutes: true,
    serverActions: {
      bodySizeLimit: '1mb'
    }
  },
  webpack: (config) => {
    const asyncStorage = new URL('./lib/stubs/asyncStorage.ts', import.meta.url).pathname;
    const pinoPretty = new URL('./lib/stubs/pinoPretty.ts', import.meta.url).pathname;
    const walletLogger = new URL('./lib/stubs/walletConnectLogger.ts', import.meta.url).pathname;

    config.resolve.alias = {
      ...config.resolve.alias,
      '@react-native-async-storage/async-storage': asyncStorage,
      'pino-pretty': pinoPretty,
      '@walletconnect/logger': walletLogger
    };
    return config;
  }
};

export default nextConfig;
