/**
 * Rendering an inbox entry (ADR-044). The entry holds everything that can differ from one delivery to
 * the next: which copy was sent and the numbers it quotes, both frozen by the sim. This turns those
 * into words and reads nothing about the present, so an old letter opened years later says what it
 * said. The one renderer: the inbox, the tests and the review document all go through it.
 */
import type { ReceivedEmail } from '@panvitium/sim';
import { civilLongDate, civilWhen } from './civil-date.js';
import { strings } from './strings.js';
import type { MailCopy } from './strings.mail.js';
import { mailArchive, type ArchivedCopy } from './strings.mail.archive.js';

/** A preset reply. `effect` is the developer-facing spec of what it does and is never shown. */
export interface MailReply {
  readonly text: string;
  readonly effect: string;
}

/** A catalog entry: a story letter has its text on the entry, world mail only in `copies`. */
export interface MailCatalogEntry {
  readonly from: string;
  readonly addr: string;
  readonly subject?: string;
  readonly body?: string;
  readonly copies?: Readonly<Record<string, MailCopy>>;
  readonly replies?: readonly MailReply[];
}

/** An email as it reads. */
export interface RenderedMail extends MailCopy {
  readonly from: string;
  readonly addr: string;
  readonly replies: readonly MailReply[];
}

/** What rendering needs of an inbox entry. */
export type MailEntryRef = Pick<ReceivedEmail, 'id' | 'variant' | 'vars'>;

export const mailCatalog: Readonly<Record<string, MailCatalogEntry | undefined>> =
  strings.emails.catalog;

/** Fill `{name}`, `{name|date}` and `{name|when}` from the entry's frozen numbers. */
function fill(text: string, vars: Readonly<Record<string, number>> | undefined): string {
  return text.replace(/\{(\w+)(?:\|(\w+))?\}/g, (whole, name: string, format?: string) => {
    const value = vars?.[name];
    if (value === undefined) return whole;
    if (format === 'date') return civilLongDate(value);
    if (format === 'when') return civilWhen(value);
    return String(value);
  });
}

/** The text an entry was delivered with, before its numbers are filled in. */
function copyOf(meta: MailCatalogEntry, { id, variant }: MailEntryRef): ArchivedCopy | undefined {
  const superseded = variant === undefined ? undefined : mailArchive[variant]?.[id];
  if (superseded !== undefined) return superseded;
  const own = variant === undefined ? undefined : meta.copies?.[variant];
  if (own !== undefined) return own;
  if (meta.subject !== undefined && meta.body !== undefined) {
    return { subject: meta.subject, body: meta.body };
  }
  return Object.values(meta.copies ?? {})[0];
}

/** Render one entry. An id no longer in the catalog degrades to its id as the subject. */
export function renderMail(entry: MailEntryRef): RenderedMail {
  const meta = mailCatalog[entry.id];
  const copy = meta === undefined ? undefined : copyOf(meta, entry);
  if (meta === undefined || copy === undefined) {
    return { from: strings.emails.from, addr: '', subject: entry.id, body: '', replies: [] };
  }
  return {
    from: copy.from ?? meta.from,
    addr: copy.addr ?? meta.addr,
    subject: fill(copy.subject, entry.vars),
    body: fill(copy.body, entry.vars),
    replies: copy.replies ?? meta.replies ?? [],
  };
}
