export const env = {
  backend: import.meta.env.VITE_API_URL ?? "http://localhost:3000",
} as const;
