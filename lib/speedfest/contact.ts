/** Contact form rules, shared by the form and the server action. */

export type ContactValues = { name: string; email: string; subject: string; message: string }
export type ContactErrors = Partial<Record<keyof ContactValues, string>>

export const CONTACT_MAX = { name: 80, email: 254, subject: 100, message: 500 } as const

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const oneLine = (s: string) => s.replace(/\s+/g, " ").trim()

export function checkContact(raw: ContactValues): { values: ContactValues; errors: ContactErrors } {
  const values: ContactValues = {
    name: oneLine(raw.name).slice(0, CONTACT_MAX.name),
    email: raw.email.trim().toLowerCase(),
    subject: oneLine(raw.subject).slice(0, CONTACT_MAX.subject),
    message: raw.message.trim().slice(0, CONTACT_MAX.message),
  }
  const errors: ContactErrors = {}
  if (values.name.length < 2) errors.name = "Enter your name."
  if (!EMAIL.test(values.email) || values.email.length > CONTACT_MAX.email) errors.email = "Enter a valid email address."
  if (!values.subject) errors.subject = "Enter a subject."
  if (!values.message) errors.message = "Enter your message."
  return { values, errors }
}
