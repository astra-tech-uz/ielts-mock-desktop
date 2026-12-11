const SERVER_KEY = "mockito-server";

export const env = {
  /** The center's server: the one set on this computer, or the app's default. */
  get backend(): string {
    return window.localStorage.getItem(SERVER_KEY) ?? import.meta.env.VITE_API_URL ?? "";
  },
};

export function saveServer(url: string) {
  window.localStorage.setItem(SERVER_KEY, url);
}
