// Tiny in-memory "message bus" for the live list (SSE). When someone checks in we call
// notifySession(id); every open teacher page for that session hears it and reloads its list.
// In memory = works for one local server, which is all V1 needs.
import { EventEmitter } from "node:events";

const bus = new EventEmitter();
bus.setMaxListeners(100);

export const notifySession = (sessionId: number) => bus.emit(`session:${sessionId}`);

// Returns a function that stops listening (call it when the browser disconnects).
export function onSessionChange(sessionId: number, listener: () => void) {
  bus.on(`session:${sessionId}`, listener);
  return () => bus.off(`session:${sessionId}`, listener);
}
