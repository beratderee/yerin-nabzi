import { join } from 'node:path';
import { Explainer } from './explain';
import { Identity } from './identity';
import { createMailer } from './mailer';
import { createHaberci } from './server';
import { Store } from './store';
import { checkOnce } from './watcher';

const CHECK_MS = 60_000;
const {
  PORT = '4000',
  GRAFANA_URL = 'http://grafana:3000',
  PANEL_URL = 'http://localhost:3000/d/yerin-nabzi',
  SMTP_URL = 'smtp://posta:1025',
  MAIL_FROM = 'Yerin Nabzı <haberci@yerin-nabzi.test>',
  INBOX_URL,
  DATA_FILE = '/data/abonelikler.json',
} = process.env;

const parts = {
  store: new Store(DATA_FILE),
  send: createMailer(SMTP_URL, MAIL_FROM, join(__dirname, 'assets')),
  explainer: new Explainer(),
  panelUrl: PANEL_URL,
};
const server = createHaberci({ ...parts, identity: new Identity(GRAFANA_URL), inboxUrl: INBOX_URL || undefined });

async function watch() {
  try {
    await checkOnce(parts);
  } catch (error) {
    console.error('Depremlere bakılamadı, bir dakika sonra yeniden denenecek:', error);
  }
  setTimeout(watch, CHECK_MS);
}

server.listen(Number(PORT), () => console.log(`Haberci ${PORT} kapısında, depremlere dakikada bir bakıyor.`));
void watch();

process.on('SIGTERM', () => process.exit(0));
