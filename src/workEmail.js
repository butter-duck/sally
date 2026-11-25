// The survey takes work emails only. The form (src/App.jsx) and the server
// function that saves responses (api/submit.js) both import this file, so a
// submission that skips the form is held to the same rule.

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PERSONAL_EMAIL_DOMAINS = [
  "gmail.com","googlemail.com","yahoo.com","yahoo.ca","yahoo.co.uk","ymail.com","rocketmail.com",
  "outlook.com","hotmail.com","hotmail.ca","hotmail.co.uk","live.com","live.ca","msn.com",
  "icloud.com","me.com","mac.com","aol.com","gmx.com","gmx.net","mail.com",
  "proton.me","protonmail.com","pm.me","zohomail.com","yandex.com","yandex.ru",
  "comcast.net","att.net","sbcglobal.net","verizon.net","cox.net","charter.net",
  "earthlink.net","bellsouth.net","shaw.ca","rogers.com","sympatico.ca",
];

// Null when the email is acceptable, otherwise the message to show.
export function emailProblem(email) {
  const e = email.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(e)) return "Enter a full email address, like you@youragency.com.";
  if (PERSONAL_EMAIL_DOMAINS.includes(e.split("@")[1]))
    return "Please use your agency's work email. Personal addresses like Gmail or Outlook can't be accepted.";
  return null;
}
