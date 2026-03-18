export {};

declare global {
  const __BUILD_TIME_GEMINI_API_KEY__: string;
  interface Window {
    aistudio: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}
