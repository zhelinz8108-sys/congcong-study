// Generic drafts and bookmarks only. Graded answers use the first-submission API.
type Snapshot = { key: string; raw: string };
type Channel = {
  revision: number;
  url: string;
  tail: Promise<void>;
  reading?: { key: string; value: Promise<unknown> };
  queued?: Snapshot;
  latest?: Snapshot;
};

const channels = new Map<string, Channel>();
const keepaliveBudget = 60 * 1024;
let keepaliveBytes = 0;

// This readable cookie is a change marker, never a credential. The server still
// selects the student. Do not let a queued save cross a logout or profile switch.
function profileMarker() {
  try {
    return typeof document === "undefined" ? "" : document.cookie.match(/(?:^|;\s*)congcong_student_profile=([^;]+)/)?.[1] ?? "";
  } catch {
    return "";
  }
}

// Login and logout reload the app. A tab left open under an older profile
// must not write its already-rendered inputs using the new session cookies.
const pageProfile = profileMarker();

function channelFor(scope: string) {
  const url = "/api/progress/" + encodeURIComponent(scope);
  let channel = channels.get(url);
  if (!channel) {
    channel = { revision: 0, url, tail: Promise.resolve() };
    channels.set(url, channel);
  }
  return channel;
}

function active(channel: Channel) {
  return channels.get(channel.url) === channel && pageProfile === profileMarker();
}

function enqueue<T>(channel: Channel, operation: () => Promise<T>) {
  const result = channel.tail.then(operation);
  const finish = () => {
    if (channel.tail === tail && !channel.latest && channels.get(channel.url) === channel) {
      channels.delete(channel.url);
    }
  };
  const tail = result.then(finish, finish);
  channel.tail = tail;
  return result;
}

function readRaw(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return undefined;
  }
}

function parseLocal<T>(raw: string | null | undefined): T | undefined {
  try {
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
}

function mirror(key: string, raw: string | null) {
  try {
    if (raw === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, raw);
  } catch {
    // Quota and privacy settings must not prevent a cloud save.
  }
}

async function put(channel: Channel, snapshot: Snapshot) {
  if (!active(channel)) return;
  const body = '{"payload":' + snapshot.raw + '}';
  // Fetch limits the sum of in-flight keepalive bodies to 64 KiB, in bytes.
  const remaining = keepaliveBudget - keepaliveBytes;
  const size = body.length > remaining ? Infinity : new TextEncoder().encode(body).byteLength;
  const reserved = size <= remaining ? size : 0;
  keepaliveBytes += reserved;
  try {
    const response = await fetch(channel.url, {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body, cache: "no-store", keepalive: reserved > 0, signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) {
      if (response.status < 500 && channel.latest === snapshot) channel.latest = undefined;
      return;
    }
    const { payload } = await response.json();
    if (!active(channel) || channel.latest !== snapshot) return;
    // Respect the server's canonical draft, but not at the expense of a newer
    // local edit in another tab.
    if (readRaw(snapshot.key) === snapshot.raw) {
      mirror(snapshot.key, payload == null ? snapshot.raw : JSON.stringify(payload));
    }
    channel.latest = undefined;
    return payload;
  } catch {
    // Keep a failed draft for the next read in this page. Never replay it in
    // the background or let a stale GET overwrite it.
  } finally {
    keepaliveBytes -= reserved;
  }
}

async function read<T>(channel: Channel, key: string, fallback: T): Promise<T> {
  if (!active(channel)) return fallback;
  const local = () => parseLocal<T>(channel.latest?.key === key ? channel.latest.raw : readRaw(key)) ?? fallback;
  if (channel.latest?.key === key) return local();
  const before = readRaw(key);
  try {
    const response = await fetch(channel.url, { cache: "no-store", signal: AbortSignal.timeout(20000) });
    if (response.status === 401 || response.status === 403) return fallback;
    if (response.ok) {
      const { payload } = await response.json();
      if (!active(channel)) return fallback;
      if (channel.latest || readRaw(key) !== before) return local();
      if (payload != null) {
        mirror(key, JSON.stringify(payload));
        return payload;
      }
      // Only migrate a real legacy mirror. Opening an empty page is read-only.
      const legacy = parseLocal<T>(before);
      if (payload === null && before && legacy != null) {
        const snapshot = { key, raw: before };
        channel.latest = snapshot;
        const accepted = await put(channel, snapshot);
        if (!active(channel)) return fallback;
        return channel.latest ? local() : accepted ?? legacy;
      }
    }
  } catch {
    // Local progress remains available offline.
  }
  return active(channel) ? local() : fallback;
}

export function loadCloudState<T>(scope: string, storageKey: string, fallback: T): Promise<T> {
  const channel = channelFor(scope);
  if (!active(channel)) return Promise.resolve(fallback);
  if (channel.reading?.key === storageKey) return channel.reading.value as Promise<T>;
  const value = enqueue(channel, () => read(channel, storageKey, fallback));
  channel.reading = { key: storageKey, value };
  return value;
}

export function saveCloudState<T>(scope: string, storageKey: string, payload: T) {
  const channel = channelFor(scope);
  if (!active(channel)) return;
  const raw = JSON.stringify(payload);
  channel.revision++;
  mirror(storageKey, raw);
  channel.reading = undefined;
  // These are complete snapshots. Replace the waiting snapshot rather than
  // adding a network request for every keystroke. Never mutate an in-flight one.
  if (channel.queued?.key === storageKey) {
    channel.queued.raw = raw;
    return;
  }
  const snapshot = { key: storageKey, raw };
  channel.latest = channel.queued = snapshot;
  void enqueue(channel, async () => {
    if (channel.queued === snapshot) channel.queued = undefined;
    await put(channel, snapshot);
  });
}

export function updateCloudState<T>(
  scope: string,
  storageKey: string,
  fallback: T,
  update: (current: T) => T,
) {
  const channel = channelFor(scope);
  const revision = channel.revision;
  channel.reading = channel.queued = undefined;
  // Serialize the entire read-modify-write, not just the final PUT.
  return enqueue(channel, async () => {
    const current = await read(channel, storageKey, fallback);
    if (!active(channel) || channel.revision !== revision) return current;
    const next = update(current);
    const snapshot = { key: storageKey, raw: JSON.stringify(next) };
    mirror(storageKey, snapshot.raw);
    channel.latest = snapshot;
    const accepted = await put(channel, snapshot);
    return active(channel) ? (accepted ?? next) as T : fallback;
  });
}

export function clearCloudState(scope: string, storageKey: string) {
  const channel = channelFor(scope);
  const revision = channel.revision;
  channel.reading = channel.queued = undefined;
  return enqueue(channel, async () => {
    if (!active(channel)) throw new Error("学习档案已切换");
    const response = await fetch(channel.url, {
      method: "DELETE", cache: "no-store", keepalive: true, signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error("首次答题记录不能清除");
    if (active(channel) && channel.revision === revision) {
      channel.latest = undefined;
      mirror(storageKey, null);
    }
  });
}
