import { Buffer } from "buffer";

// Polyfill Buffer for crypto libraries that need it in the browser
if (typeof window !== "undefined") {
  (window as any).Buffer = Buffer;
  (window as any).global = window;
}
