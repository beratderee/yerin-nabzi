import { join } from 'node:path';
import { createTransport } from 'nodemailer';
import { Letter, PICTURE_ID } from './letters';
import { Person } from './types';

export type Send = (to: Person, letter: Letter) => Promise<void>;

export function createMailer(smtpUrl: string, from: string, assets: string): Send {
  // Someone may be waiting in front of the panel, and the defaults would keep them there for minutes.
  const transport = createTransport({
    url: smtpUrl,
    dnsTimeout: 4000,
    connectionTimeout: 4000,
    greetingTimeout: 4000,
    socketTimeout: 10_000,
  });
  return async (to, { subject, html, text, calm }) => {
    await transport.sendMail({
      from,
      to: { name: to.name, address: to.email },
      subject,
      html,
      text,
      attachments: [
        { filename: 'sahne.png', path: join(assets, calm ? 'sahne-sakin.png' : 'sahne.png'), cid: PICTURE_ID },
      ],
    });
  };
}
