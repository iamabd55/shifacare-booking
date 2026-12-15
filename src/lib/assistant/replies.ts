import type { Doctor, Language, Slot, SlotProblem, Proposal } from "../types";
const weekdays = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export function day(date: string) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  })
    .format(new Date(date))
    .replace(",", "");
}
export function replies(l: Language) {
  const pick = (en: string, ur: string) => (l === "en" ? en : ur);
  const slot = (s: Slot) => day(s.date) + pick(" at ", " ko ") + s.time;
  return {
    slot,
    start: pick("Understanding your request...", "Aap ki baat samajh raha hoon..."),
    checking: (d: Doctor, date: string) =>
      pick(
        "Checking " + d.name + "'s availability on " + day(date) + "...",
        day(date) + " ko " + d.name + " ka waqt check kar raha hoon...",
      ),
    lookup: pick("Looking up your appointments...", "Aap ki appointments dekh raha hoon..."),
    emergency: pick(
      "Call 1122 or go to the nearest emergency department now. Please do not wait for an appointment.",
      "Abhi 1122 par call karein ya foran qareebi hospital ki emergency mein jayein. Appointment ka intezar na karein.",
    ),
    privacy: pick(
      "I can only show your own appointments.",
      "Main sirf aap ki appointments dikha sakta hoon.",
    ),
    medical: (name: string) =>
      pick(
        "I can’t diagnose or recommend medicine. Would you like a visit with " +
          name +
          "? Please tell me the day.",
        "Main tashkhees ya dawa nahi bata sakta. " + name + " se milna chahein to din batayein.",
      ),
    none: pick("You have no upcoming appointments.", "Aap ki koi appointment nahi hai."),
    unmatched: pick(
      "I couldn’t match that visit. Which appointment do you mean?",
      "Yeh appointment nahi mili. Kaunsi appointment chahiye?",
    ),
    which: pick("Which appointment do you mean?", "Kaunsi appointment ki baat kar rahe hain?"),
    doctor: pick("Which doctor or specialty would you like?", "Kis doctor ya specialist se milna hai?"),
    date: pick("Which day would you like?", "Kaunsa din chahiye?"),
    time: pick("What time would you like?", "Kis waqt aana chahenge?"),
    choose: pick("Which date do you mean?", "Kaunsi tareekh chahiye?"),
    help: pick(
      "I can book, move, cancel or list your visits. What would you like to do?",
      "Appointment book, tabdeel ya cancel karni hai ya list dekhni hai?",
    ),
    retry: pick(
      "AI is unavailable and I couldn’t understand that. Please retry or give the doctor, day and time.",
      "AI nahi chal raha aur baat samajh nahi aayi. Dobara koshish karein ya doctor, din aur waqt batayein.",
    ),
    stale: pick(
      "There’s no active confirmation for that. Please check your appointments.",
      "Yeh tasdeeq ab baqi nahi hai. Apni appointments dekh lein.",
    ),
    no: pick("Okay, nothing changed.", "Theek hai, koi tabdeeli nahi hui."),
    free: pick("Please choose a free time.", "Khaali waqt chun lein."),
    empty: pick("No free times found. Try another day.", "Khaali waqt nahi mila. Koi aur din batayein."),
    same: pick("That’s already your appointment time.", "Aap ki appointment pehle hi is waqt hai."),
    reason: (key: SlotProblem | "patient_busy" | "full", d: Doctor) => {
      const days = d.weekdays.map((i) => weekdays[i]).join(", ");
      return {
        clinic_closed: pick(
          "The clinic is closed on Saturday and Sunday.",
          "Clinic Saturday aur Sunday ko band hai.",
        ),
        doctor_off: pick(
          d.name + " does not work on that day. Working days are " + days + ".",
          d.name + " us din nahi aate. Kaam ke din " + days + " hain.",
        ),
        outside_hours:
          pick("Outside working hours ", "Kaam ke auqat se bahar hai ") + d.opens + "–" + d.closes + ".",
        not_on_grid: pick(
          "Visits start on the hour or half hour.",
          "Appointment poore ya saadhe ghante par hoti hai.",
        ),
        past: pick("That time has passed.", "Yeh waqt guzar gaya hai."),
        taken: pick("This slot is already booked.", "Yeh waqt pehle hi book hai."),
        patient_busy: pick("You already have an appointment then.", "Us waqt aap ki doosri appointment hai."),
        full: pick("No times are free that day.", "Us din koi waqt khaali nahi hai."),
      }[key];
    },
    /** The question on a confirmation card, with old and new details. */
    details: (p: Proposal) => {
      const oldSlot = p.current && slot(p.current);
      const newSlot = p.target && slot(p.target);
      if (p.action === "cancel")
        return pick(
          `Cancel your appointment with ${p.doctorName} on ${oldSlot}?`,
          `${p.doctorName} ke saath ${oldSlot} wali appointment cancel kar doon?`,
        );
      if (p.action === "book")
        return pick(
          `${newSlot} is free. Book this appointment with ${p.doctorName}?`,
          `${newSlot} khaali hai. ${p.doctorName} ke saath appointment book kar doon?`,
        );
      return pick(
        `${newSlot} is free. Move your appointment with ${p.doctorName} from ${oldSlot} to ${newSlot}?`,
        `${newSlot} khaali hai. ${p.doctorName} ke saath aap ki appointment ${oldSlot} se ${newSlot} kar doon?`,
      );
    },
    done: (p: Proposal) => {
      const oldSlot = p.current && slot(p.current);
      const newSlot = p.target && slot(p.target);
      if (p.action === "cancel")
        return pick(
          `Done. Your appointment with ${p.doctorName} on ${oldSlot} is cancelled.`,
          `Ho gaya. ${p.doctorName} ke saath ${oldSlot} wali appointment cancel ho gayi hai.`,
        );
      if (p.action === "book")
        return pick(
          `Booked. Your appointment with ${p.doctorName} is on ${newSlot}.`,
          `Book ho gayi. ${p.doctorName} ke saath aap ki appointment ${newSlot} hai.`,
        );
      return pick(
        `Done. Your appointment with ${p.doctorName} has moved from ${oldSlot} to ${newSlot}.`,
        `Ho gaya. ${p.doctorName} ke saath aap ki appointment ${oldSlot} se ${newSlot} ho gayi hai.`,
      );
    },
    unavailable: (d: Doctor, date: string, time: string | null, why: string) =>
      pick(
        `I can't offer ${d.name} on ${time ? slot({ date, time }) : day(date)}. ${why}`,
        `${time ? slot({ date, time }) : day(date)}, ${d.name}: yeh waqt nahi mil sakta. ${why}`,
      ),
    nearest: pick("These are the nearest free times:", "Qareeb tareen khaali waqt yeh hain:"),
    pick: pick(
      "Please choose one of the times above first.",
      "Pehle upar diye gaye waqt mein se ek chun lein.",
    ),
    yours: pick("Your appointments:", "Aap ki appointments:"),
  };
}
