import assert from "node:assert/strict";
import { beforeEach, afterEach, test } from "node:test";
import { transcribe } from "./speech";

const audio = new File([new Uint8Array(2048)], "voice.webm", { type: "audio/webm" });
const originalFetch = globalThis.fetch;
const env = process.env;
const calls: { url: string; init: RequestInit }[] = [];
const replies: (Response | Error)[] = [];

beforeEach(() => {
  process.env = { ...env, GROQ_API_KEY: "mock", GEMINI_API_KEY: "mock" };
  calls.length = replies.length = 0;
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    const reply = replies.shift();
    if (!reply || reply instanceof Error) throw reply ?? Error("Unexpected request");
    return reply;
  };
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  process.env = env;
});

function completion(text: string) {
  return Response.json({ choices: [{ message: { content: JSON.stringify({ text }) } }] });
}

test("English uses only Whisper, with multipart audio and a timeout", async () => {
  const text = "Move it to Friday, same time!";
  replies.push(Response.json({ text }));
  assert.equal(await transcribe(audio), text);
  assert.equal(calls.length, 1);
  const { url, init } = calls[0];
  assert.equal(url, "https://api.groq.com/openai/v1/audio/transcriptions");
  assert.equal(init.method, "POST");
  assert.ok(init.signal instanceof AbortSignal);
  assert.ok(init.body instanceof FormData);
  assert.equal(init.body.get("file"), audio);
  assert.equal(init.body.get("model"), "whisper-large-v3-turbo");
  assert.equal(init.body.get("temperature"), "0");
  assert.match(String(init.body.get("prompt")), /Dr. Nadia, Dr. Kashif, Dr. Amna, kal, parson, baje/);
});

test("Whisper retries with the larger model and caps the draft", async () => {
  replies.push(new Error("timeout"), Response.json({ text: "a".repeat(510) }));
  assert.equal((await transcribe(audio)).length, 500);
  assert.equal((calls[1].init.body as FormData).get("model"), "whisper-large-v3");
});

test("malformed and failed provider responses yield a safe error", async () => {
  replies.push(Response.json({ text: 42 }), new Response("private details", { status: 503 }));
  await assert.rejects(transcribe(audio), { status: 502, message: /^Voice transcription is unavailable/ });
  assert.equal(calls.length, 2);
});

test("silence and credits never become a draft", async () => {
  for (const text of [" ", "...", "Thank you.", "Thanks for watching!", "Subtitles by the Amara.org community", "Subtitles and translation by X"]) {
    replies.push(Response.json({ text }));
    await assert.rejects(transcribe(audio), { status: 400, message: /I could not hear anything/ });
  }
});

test("Urdu is sent as data to Gemini", async () => {
  const text = "کل گیارہ بجے";
  replies.push(Response.json({ text }), completion("kal 11 baje"));
  assert.equal(await transcribe(audio), "kal 11 baje");
  const body = JSON.parse(String(calls[1].init.body));
  assert.match(calls[1].url, /generativelanguage.googleapis.com/);
  assert.equal(body.model, "gemini-3.5-flash-lite");
  assert.deepEqual(JSON.parse(body.messages[1].content), { transcript: text });
  assert.equal(body.response_format.type, "json_schema");
});

test("Devanagari left untranslated by Gemini retries on Groq", async () => {
  const text = "कल चार बजे";
  replies.push(Response.json({ text }), completion(text), completion("kal chaar baje"));
  assert.equal(await transcribe(audio), "kal chaar baje");
  assert.equal(JSON.parse(String(calls[2].init.body)).model, "openai/gpt-oss-120b");
});

test("no unusable draft when both transliteration models fail", async () => {
  replies.push(Response.json({ text: "کل" }), completion(""), Response.json({ choices: [] }));
  await assert.rejects(transcribe(audio), { status: 502, message: /Roman Urdu/ });
  assert.equal(calls.length, 3);
});
