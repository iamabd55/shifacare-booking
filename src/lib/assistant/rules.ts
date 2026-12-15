import type { Extraction } from "./extract";
import { dates } from "./dates";
import { language, privacy, emergency } from "./safety";

export function parseRules(text: string): Extraction {
  const s = text.toLowerCase();
  const doctor = /nadia|rehman|general|physician|\bgp\b|family doctor/.test(s)
    ? "nadia"
    : /kashif|\bmir\b|dent|teeth|tooth|daant/.test(s)
      ? "kashif"
      : /amna|farooq|pa?ediat|child|kids?|bach|baby/.test(s)
        ? "amna"
        : null;
  const ds = text.match(dates) || [];
  const stripped = text.replace(dates, " ");
  const times =
    stripped.match(
      /\b(?:(?:sub[ah]+|sha+m|dopahar)(?: ko| ke)?\s*)?(?:(?:half past|sa+rh?[ae]y?|sa+d[h]?[ae]y?|sa+hr[ae])\s+)?\d{1,2}(?::\d{2})?(?:\s*(?:[ap]\.?m|baj[ae]y?))?\b|\bnoon\b/gi,
    ) || [];
  const option = s.match(/^(?:option |number |#)(\d+)|^(\d+)(?:st|nd|rd|th)? (?:one|option)$/);
  const ordinal = s.match(/\b(first|second|third|pehli|dusri|teesri)\b/);
  const rank = ordinal
    ? 1 + (["first", "second", "third", "pehli", "dusri", "teesri"].indexOf(ordinal[1]) % 3)
    : null;
  const intent = emergency(s)
    ? "emergency"
    : privacy(s)
      ? "privacy"
      : /medicin|diagnos|dose|dawa|treatment|prescri|what (?:should|can) i take|which drug|dawai|goli|kya (?:loon|lun)/.test(
            s,
          )
        ? "medical"
        : /cancel|mansookh|hata do/.test(s)
          ? "cancel"
          : /resched|move|shift|postpone|change|badal|instead of/.test(s) ||
              (/instead/.test(s) && ds.length > 1) ||
              (/busy|masroof|kar do|kardo/.test(s) && !/(book|laga|appointment chahiye)/.test(s))
            ? "reschedule"
            : /free|available|availability|open|slots|khali|working/.test(s)
              ? "availability"
              : /book|laga|chahiye|need|want|milna|schedule/.test(s)
                ? "book"
                : /my appointments|meri appointments|dikha|list|when is my/.test(s)
                  ? "list"
                  : doctor && (ds.length || times.length)
                    ? "book"
                    : doctor || ds.length || times.length || option || rank || /same time/.test(s)
                      ? "followup"
                      : "unknown";
  const cancel = intent === "cancel",
    move = intent === "reschedule";
  const oldDate =
    cancel ||
    (move &&
      (ds.length > 1 ||
        (/from |wali|busy|masroof|instead/.test(s) && !/(?:move|shift|reschedule).* to /.test(s))));
  const oldTime =
    cancel ||
    (move &&
      (times.length > 1 ||
        (/from \d/.test(s) && !ds.length) ||
        (!!times[0] && /\bto\b/.test(s) && s.indexOf(times[0].toLowerCase()) < s.indexOf(" to "))));
  const select = option ? Number(option[1] || option[2]) : !move && !cancel ? rank : null;
  return {
    intent,
    doctor,
    sourceDate: oldDate ? ds[0] || null : null,
    sourceTime: oldTime ? times[0] || null : null,
    sourceOrdinal: move || cancel ? rank : null,
    targetDate: cancel ? null : ds[oldDate ? 1 : 0] || null,
    targetTime: cancel || select ? null : times[oldTime ? 1 : 0] || null,
    sameTime: /same time|usi waqt|wohi time/.test(s),
    answer: select ? "select" : /^(yes|haan)$/.test(s) ? "yes" : /^(no|nahi)$/.test(s) ? "no" : "none",
    option: select,
    language: language(text),
  };
}
