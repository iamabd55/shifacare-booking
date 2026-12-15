export const ASK_KEY = "shifacare-ask";

/** Keeps the visitor's words while they log in. The patient page puts them in the message box. */
export function askAfterLogin(text: string) {
  if (text.trim()) sessionStorage.setItem(ASK_KEY, text.trim().slice(0, 500));
  else sessionStorage.removeItem(ASK_KEY);
}
