"use client";

import { AlertCircle, Download, FileText } from "lucide-react";
import { useEffect, useId, useState, type FormEvent } from "react";
import { getJson, postJson } from "@/lib/client";
import { clinicDateLabel } from "@/lib/clinic";
import type { AppointmentReport, ReportAnalysis } from "@/lib/reports";
import styles from "./reports.module.css";

/** `version` changes when the page knows a visit changed, so the figures stay current. */
export function ReportPanel({ version }: { version?: unknown }) {
  const heading = useId();
  const note = useId();
  const [report, setReport] = useState<AppointmentReport | null>(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<ReportAnalysis | null>(null);
  const [analysing, setAnalysing] = useState(false);
  const [analysisError, setAnalysisError] = useState("");

  useEffect(() => {
    let active = true;
    getJson<AppointmentReport>("/api/reports").then(
      (data) => { if (active) { setReport(data); setLoadError(""); } },
      (error) => { if (active) setLoadError(error.message); },
    );
    return () => { active = false; };
  }, [attempt, version]);

  async function analyse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (analysing) return;
    setAnalysing(true);
    setAnalysisError("");
    setAnswer(null);
    try {
      setAnswer(await postJson<ReportAnalysis>("/api/reports/analysis", { question: question.trim() }));
    } catch (error) {
      setAnalysisError(error instanceof Error ? error.message : "Could not analyse the report.");
    } finally {
      setAnalysing(false);
    }
  }

  return (
    <section className={styles.panel} aria-labelledby={heading}>
      <header className={styles.header}>
        <div>
          <h2 id={heading}><FileText size={20} aria-hidden /> Appointment report</h2>
          <p id={note}>Covers appointments only. Medical results are excluded.</p>
        </div>
        {report && (
          <a className={styles.quiet} href="/api/reports/pdf" download>
            <Download size={18} aria-hidden /> Download PDF
          </a>
        )}
      </header>
      {loadError && (
        <>
          <p className={styles.error} role="alert"><AlertCircle size={20} aria-hidden />{loadError}</p>
          <button type="button" className={styles.quiet} onClick={() => { setLoadError(""); setAttempt(attempt + 1); }}>
            Try again
          </button>
        </>
      )}
      {!report && !loadError && <p role="status">Loading appointment figures…</p>}
      {report && (
        <>
          <p className={styles.scope}>
            {report.scope === "reception" ? "Whole clinic" : "Your visits"} · {clinicDateLabel(report.clinicDate)}
          </p>
          <dl className={styles.figures}>
            <div><dt>Booked visits</dt><dd>{report.figures.booked}</dd></div>
            <div><dt>Cancelled visits</dt><dd>{report.figures.cancelled}</dd></div>
            <div><dt>Moves recorded</dt><dd>{report.figures.moved}</dd></div>
          </dl>
          <p className={styles.availability}>
            Next {report.figures.slots.days.length} clinic days · {report.figures.slots.free} free slots · {report.figures.slots.booked} booked slots
          </p>
          <form onSubmit={analyse} className={styles.form} aria-describedby={note}>
            <label>
              Question for the report (optional)
              <textarea rows={2} maxLength={300} value={question} onChange={(event) => setQuestion(event.target.value)}
                placeholder="Which day has the most booked visits?" />
            </label>
            <button className={styles.primary} disabled={analysing} type="submit">
              {analysing ? "Analysing…" : "Analyse with AI"}
            </button>
          </form>
          <div aria-live="polite" aria-busy={analysing}>
            {analysisError && (
              <p className={styles.error} role="alert"><AlertCircle size={20} aria-hidden />{analysisError}</p>
            )}
            {answer && (
              <div className={styles.answer}>
                <h3>{answer.source === "rules" ? "Basic summary: AI unavailable" : "AI analysis"}</h3>
                <p>{answer.summary}</p>
                {answer.points.length > 0 && <ul>{answer.points.map((point, i) => <li key={i}>{point}</li>)}</ul>}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
