// Small fetch helpers for the screens.
import type { ChatEvent, Role, Slot } from "./types";

/** Where each kind of user lands after login, or when they open a page that is not theirs. */
export const HOME: Record<Role, string> = { patient: "/patient", reception: "/reception", doctor: "/doctor" };

export class RequestError extends Error {
  constructor(message: string, public alternatives?: Slot[]) { super(message); }
}

const OFFLINE = "Could not reach the clinic. Please check your connection and try again.";

async function request(url: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(url, init).catch(() => { throw new Error(OFFLINE); });
  if (response.status === 401 && url !== "/api/login") window.location.replace("/login");
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new RequestError(body?.error ?? "Something went wrong. Please try again.", body?.alternatives);
  }
  return response;
}

const post = (body: unknown): RequestInit => ({
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
});

export const getJson = async <T>(url: string): Promise<T> => (await request(url, { cache: "no-store" })).json();
export const postJson = async <T>(url: string, body: unknown = {}): Promise<T> => (await request(url, post(body))).json();

/** Reads the chat reply line by line, so each progress message shows as soon as it arrives. */
export async function readEvents(url: string, body: unknown, onEvent: (event: ChatEvent) => void | Promise<void>) {
  const reader = (await request(url, post(body))).body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let finished = false;
  while (true) {
    const { done, value } = await reader.read().catch(() => { throw new Error(OFFLINE); });
    if (done) break;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop()!;
    for (const line of lines.filter(Boolean)) {
      const event = JSON.parse(line) as ChatEvent;
      if (event.type !== "progress") finished = true;
      await onEvent(event);
    }
  }
  if (!finished) throw new Error("The reply was interrupted. Please check My appointments, then try again.");
}
