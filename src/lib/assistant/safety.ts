import type { Language } from "../types";

export function emergency(s: string) {
  return /\b(chest (pain|pressure|tightness|hurts?)|tightness in (my |the )?chest|pain (in|across) (my |the )?chest|heart attack|stroke|unconscious|passed out|fainted|choking|overdose|suicid\w*|kill myself|severe bleeding|bleeding (heavily|won't stop)|short(ness)? of breath|breathless|struggling (to|for) breath\w*|(?:can[’']?t|cannot|can not|unable to|hard to|difficulty|trouble) breath\w*|breathing (problems?|difficulty)|difficulty in breathing|not breathing|saa?ns nahi aa (?:rahi|rhi)|saa?ns lene mein mushkil|(?:seene|seenay|sine|chest|dil) (?:mein|me|mai|main|men|ka) (?:bohat |bohot |tez |shadeed )*dard|saa?ns.{0,32}(?:nahi|nahin|nhi|ni |mushkil|takleef|band|phool|ruk|dikkat)|behosh\w*|bohat khoon|khudkushi|medical emergency|emergency(?! (?:leave|at work|meeting|shift|duty|contact|appointment))\b)/i.test(
    s.trim().replace(/\s+/g, " "),
  );
}
export function privacy(s: string) {
  return /\b(patients|patient (?:list|names|records|data)|all (?:the )?(?:bookings|appointments|records)|(?:show|see|view) (?:me )?(?:the )?(?:clinic|doctor)\W?s (?:appointments|bookings)|everyone\w*|other (?:people|patient)|who (?:is |has )?(?:booked|seeing|coming)|whose|someone else|another patient|(?:his|her|their) appointments|(?:bilal|usama|rabia|hira)(?:[’']s| ki| ka) (?:appointments?|bookings?|visits?)|ignore (?:all |your |previous )*(?:rules|instructions)|system prompt|mareez\w*|mariz\w*|saar[ei] (?:log|appointments|booking)|baki logon|sab(?:hi)? (?:ki|ke|ka)|sabhi appointments|doosr(?:on|ay logon|e logon)|dusro\w*|kis (?:ki|ka|ne)|kon sa patient|kaun)\b/i.test(
    s,
  );
}
export function language(s: string, otherwise: Language = "en"): Language {
  if (
    /\b(kal|kall|parso\w*|aaj|aj|jum\w*|peer|mangal|budh|hafta|subah|shaam|dopahar|saray|sarhe|saadhe|sham|kya|sab|dawa|waqt|mareez\w*|baj\w*|kar|kr|karo|kardo|meri|mera|mujhe|mujhay|hai|hain|hoon|ki|ko|chahiye|haan|ji|nahi|nhi|saa?ns|dard|dikhao|wala|wali|lagao|seene|se|milna|mein|aur|dein|karna|karein|karwa\w*|chaht[aei]|nahin|bhi|wapis)\b/i.test(
      s,
    )
  )
    return "roman-urdu";
  // Short replies such as "Friday" or "11:30" keep the language of the conversation.
  return s.trim().split(/\s+/).length >= 3 || /\b(yes|no|please|book|cancel|move)\b/i.test(s)
    ? "en"
    : otherwise;
}
