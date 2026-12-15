import { NextResponse } from "next/server";
import type { Slot } from "./types";

/** An error whose message is safe to show to the user. */
export class HttpError extends Error {
  constructor(public status: number, message: string, public alternatives?: Slot[]) { super(message); }
}

/** Runs a route and turns errors into clean JSON, hiding internal details. */
export async function respond(fn: () => Promise<unknown>): Promise<NextResponse> {
  try {
    return NextResponse.json(await fn());
  } catch (error) {
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message, alternatives: error.alternatives }, { status: error.status });
    }
    console.error(error);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
