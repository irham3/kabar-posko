// This browser's storage for desk drafts, hand-overs and pinned leads.

/**
 * JSON values in localStorage. When storage is blocked, values last until the page closes.
 */
export class BrowserStore {
  static memory = new Map();

  /**
   * Read a stored value.
   *
   * :param key: The storage key.
   * :return: The parsed value, or null.
   */
  static get(key) {
    try {
      const text = globalThis.localStorage.getItem(key);
      return text === null ? null : JSON.parse(text);
    } catch {
      return BrowserStore.memory.has(key) ? BrowserStore.memory.get(key) : null;
    }
  }

  /**
   * Store a value.
   *
   * :param key: The storage key.
   * :param value: Any JSON value.
   */
  static set(key, value) {
    BrowserStore.memory.set(key, value);
    try {
      globalThis.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Private mode or a full quota: the in-memory copy keeps the page working.
    }
  }
}

/**
 * Today's date in western Indonesia (WIB), as YYYY-MM-DD.
 *
 * :return: The date.
 */
export function jakartaToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
}

/**
 * A date or time written the way a posko notice would, such as "19 Dec, 19.30 WIB".
 *
 * :param iso: An ISO date or date-time.
 * :return: The readable text.
 */
export function wibTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  const day = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", day: "numeric", month: "short" }).format(date);
  if (!String(iso).includes("T")) {
    return day;
  }
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);
  return `${day}, ${time.replace(":", ".")} WIB`;
}
