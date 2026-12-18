// Mock session in localStorage. Client-only. Scores live in Supabase (lib/score-actions.ts).

export type SessionUser = { name: string };

const USER_KEY = "av_user";

export function readUser(): SessionUser | null {
  try {
    const user = JSON.parse(localStorage.getItem(USER_KEY) || "null");
    return user && typeof user.name === "string" ? { name: user.name } : null;
  } catch {
    return null;
  }
}

export function writeUser(user: SessionUser): void {
  try {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {}
  notifyUser();
}

export function clearUser(): void {
  try {
    localStorage.removeItem(USER_KEY);
  } catch {}
  notifyUser();
}

// External-store adapter for useSyncExternalStore.
const userListeners = new Set<() => void>();
let cachedUser: SessionUser | null = null;
let cachedRaw: string | null = null;

function notifyUser() {
  userListeners.forEach((listener) => listener());
}

export function subscribeUser(listener: () => void): () => void {
  userListeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    userListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

// Returns the same object while the stored value is unchanged.
export function getUserSnapshot(): SessionUser | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(USER_KEY);
  } catch {}
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedUser = readUser();
  }
  return cachedUser;
}
