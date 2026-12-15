"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle, Mic, Square } from "lucide-react";
import styles from "./VoiceInput.module.css";

const labels = {
  idle: "Record a voice message for review (up to 30 seconds)",
  starting: "Waiting for microphone access",
  recording: "Stop recording and transcribe",
  transcribing: "Transcribing your recording",
};

function microphoneError(error: unknown) {
  switch (error instanceof Error ? error.name : "") {
    case "NotAllowedError":
    case "SecurityError":
      return "Please allow microphone access in your browser’s site settings, then try again.";
    case "NotFoundError":
      return "No microphone found. Please connect one or type your message.";
    default:
      return "I couldn't use the microphone. Check whether another app is using it and try again.";
  }
}

export function VoiceInput({ disabled, onText, onError }: {
  disabled: boolean;
  onText: (text: string) => void;
  onError: (message: string) => void;
}) {
  const [state, setState] = useState<keyof typeof labels>("idle");
  const [seconds, setSeconds] = useState(0);
  const meter = useRef<HTMLSpanElement>(null);
  const session = useRef<{ stop: () => void; cancel: () => void } | null>(null);

  useEffect(() => () => session.current?.cancel(), []);

  async function start() {
    if (session.current || disabled) return;
    if (!window.isSecureContext) return onError("Open this page over HTTPS to use your microphone.");
    const mimeType = window.MediaRecorder && ["audio/webm;codecs=opus", "audio/mp4"].find(
      type => MediaRecorder.isTypeSupported(type),
    );
    if (!navigator.mediaDevices?.getUserMedia || !mimeType)
      return onError("This browser can't record audio. Please type your message.");

    const controller = new AbortController();
    const chunks: Blob[] = [];
    let stream: MediaStream | undefined;
    let recorder: MediaRecorder | undefined;
    let context: AudioContext | undefined;
    let timer: number, deadline: number, frame: number;

    function release() {
      window.clearInterval(timer);
      window.clearTimeout(deadline);
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach(track => track.stop());
      stream = undefined;
      void context?.close().catch(() => {});
      context = undefined;
    }

    function cancel() {
      controller.abort();
      if (recorder) {
        recorder.onstop = recorder.onerror = recorder.ondataavailable = null;
      }
      release();
      session.current = null;
    }

    function fail(message: string) {
      if (controller.signal.aborted) return;
      cancel();
      setState("idle");
      onError(message);
    }

    function stop() {
      if (recorder?.state !== "recording") return;
      setState("transcribing");
      try {
        recorder.stop();
        release();
      } catch (error) {
        fail(microphoneError(error));
      }
    }

    async function upload() {
      release();
      if (controller.signal.aborted) return;
      setState("transcribing");
      const blob = new Blob(chunks, { type: mimeType });
      if (blob.size < 1024) return fail("I could not hear anything. Please try again.");
      const form = new FormData();
      form.set("audio", blob, mimeType === "audio/mp4" ? "voice.mp4" : "voice.webm");
      const unavailable = "I couldn't transcribe that recording. Please try again or type your message.";
      try {
        const response = await fetch("/api/transcribe", {
          method: "POST", body: form, signal: controller.signal,
        });
        const data = await response.json().catch(() => null);
        if (controller.signal.aborted) return;
        if (!response.ok || typeof data?.text !== "string" || !data.text.trim())
          return fail(typeof data?.error === "string" ? data.error : unavailable);
        session.current = null;
        setState("idle");
        onText(data.text);
      } catch {
        fail("Couldn't reach the voice service. Check your connection and try again.");
      }
    }

    session.current = { stop, cancel };
    setState("starting");
    setSeconds(0);
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Permission may arrive after the patient has left the page.
      if (controller.signal.aborted) return release();
      recorder = new MediaRecorder(stream, { mimeType });
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onerror = () => fail("Recording stopped unexpectedly. Please try again.");
      recorder.onstop = upload;
      recorder.start();
      setState("recording");
      const started = performance.now();
      timer = window.setInterval(() => setSeconds(Math.floor((performance.now() - started) / 1000)), 250);
      deadline = window.setTimeout(stop, 30000);

      if (window.AudioContext && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        context = new AudioContext();
        void context.resume().catch(() => {});
        const analyser = context.createAnalyser();
        analyser.fftSize = 512;
        context.createMediaStreamSource(stream).connect(analyser);
        const samples = new Float32Array(analyser.fftSize);
        function draw() {
          analyser.getFloatTimeDomainData(samples);
          let peak = 0;
          for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
          if (meter.current) meter.current.style.transform = "scaleX(" + Math.min(1, 0.08 + peak * 4) + ")";
          frame = requestAnimationFrame(draw);
        }
        draw();
      }
    } catch (error) {
      fail(microphoneError(error));
    }
  }

  const recording = state === "recording";
  const busy = state === "starting" || state === "transcribing";
  return (
    <button type="button" className={styles.mic} aria-label={labels[state]} title={labels[state]}
      aria-pressed={recording} disabled={busy || (disabled && !recording)}
      onClick={() => recording ? session.current?.stop() : void start()}>
      {busy ? <LoaderCircle className={styles.spinner} size={20} aria-hidden /> :
        recording ? <Square size={16} fill="currentColor" aria-hidden /> : <Mic size={20} aria-hidden />}
      {recording && <span className={styles.status} aria-hidden>
        {seconds}s <span className={styles.track}><span ref={meter} /></span>
      </span>}
    </button>
  );
}
