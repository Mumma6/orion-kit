const sessionSignal = "orion:session";

// A storage event reaches other tabs only. Session credentials stay in HTTP-only cookies.
export function notifySessionChange() {
  try {
    localStorage.setItem(sessionSignal, String(Date.now()));
  } catch {
    // When storage is blocked, the API's account check still rejects stale requests.
  }
}

export function listenForSessionChanges(onChange: () => void) {
  function receive(event: StorageEvent) {
    if (event.key === sessionSignal) onChange();
  }
  function resume(event: PageTransitionEvent) {
    if (event.persisted) onChange();
  }
  window.addEventListener("storage", receive);
  window.addEventListener("pageshow", resume);
  return () => {
    window.removeEventListener("storage", receive);
    window.removeEventListener("pageshow", resume);
  };
}
