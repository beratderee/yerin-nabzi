import { Verdict } from 'bu-normal-mi-panel/src/lib/verdict';
import { Quake } from 'yerin-nabzi-datasource/src/types';
import { formatMagnitude, SERIOUS_MESSAGE } from 'yerin-nabzi-shared/src/format';
import { PLACES, waveSeconds } from 'yerin-nabzi-shared/src/geo';
import { distanceTo } from './quakes';
import { formatTime } from './time';
import { Subscription, Wishes } from './types';

export interface Letter {
  subject: string;
  html: string;
  text: string;
  /** From magnitude 5 on, the picture has no cat. */
  calm: boolean;
}

export const PICTURE_ID = 'sahne@yerin-nabzi';
const SERIOUS_FROM = 5;
const INK = '#2A0F3A';
const FONT = "font-family:Sora,'Trebuchet MS',Verdana,sans-serif";
const NOTE = 'Bu bir öğrenci projesidir, resmi uyarı değildir.';
const CREDIT = 'Geliştiren: Berat Dere, Güz 2026';

/** Names come from the sign-up form, so they are never trusted as HTML. */
const escape = (text: string) => text.replace(/[&<>"']/g, (sign) => `&#${sign.charCodeAt(0)};`);

const paragraph = (text: string, style = '') =>
  `<p style="margin:0 0 14px;font-size:17px;line-height:1.5;${style}">${escape(text)}</p>`;

export function describeWishes({ place, minMagnitude, withinKm }: Wishes): string {
  const where = withinKm === null ? 'Türkiye ve çevresinde' : `${PLACES[place].label} çevresinde ${withinKm} km içinde`;
  return `${where} ${formatMagnitude(minMagnitude)} ve üzeri`;
}

interface Layout {
  title: string;
  top: string;
  body: string;
  button: string;
  footer: string[];
  panelUrl: string;
}

/** Tables and inline styles, because that is what mail programs understand. */
function layout({ title, top, body, button, footer, panelUrl }: Layout): string {
  return `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escape(title)}</title></head>
<body style="margin:0;background-color:#0E0620">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#0E0620"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;color:${INK};${FONT}">
<tr><td align="center" bgcolor="#FF8762" style="padding:28px 0 0;line-height:0">
<div style="padding:0 28px;line-height:1.2">${top}</div>
<img src="cid:${PICTURE_ID}" width="600" alt="" style="display:block;width:100%;height:auto;margin-top:-1px"></td></tr>
<tr><td bgcolor="#FFF3D6" style="padding:28px 28px 30px">${body}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:22px"><tr><td bgcolor="#B8321C" style="border-radius:8px">
<a href="${escape(panelUrl)}" style="display:inline-block;padding:14px 24px;color:#FFFFFF;font-size:16px;font-weight:bold;text-decoration:none">${escape(button)}</a>
</td></tr></table></td></tr>
<tr><td bgcolor="#0E0620" style="padding:20px 28px 28px;color:#E9C9CF;font-size:13px;line-height:1.55">
<strong style="color:#FFF3D6">${CREDIT}</strong><br>${footer.map(escape).join('<br>')}</td></tr>
</table></td></tr></table></body></html>`;
}

/** Sent once, right after someone subscribes. */
export function welcomeLetter(person: Subscription, panelUrl: string): Letter {
  const lines = [
    `Merhaba ${person.name}, bundan sonra ${describeWishes(person)} bir deprem olursa sana yazacağım.`,
    'EMSC bir depremi genelde birkaç dakika sonra yayımlar, mailin de o kadar gecikir.',
  ];
  const footer = [NOTE, 'Ayarını değiştirmek veya çıkmak için paneldeki “Bana haber ver” bölümünü kullan.'];
  const subject = 'Yerin Nabzı: kaydın tamam';
  return {
    subject,
    calm: false,
    text: [...lines, panelUrl, CREDIT, ...footer].join('\n\n'),
    html: layout({
      title: subject,
      top: `<div style="padding-bottom:26px;font-size:40px;font-weight:bold;line-height:1.1;letter-spacing:-1px">Kaydın tamam.</div>`,
      body: lines.map((line) => paragraph(line)).join(''),
      button: 'Paneli aç',
      footer,
      panelUrl,
    }),
  };
}

export function quakeLetter(
  quake: Quake,
  person: Subscription,
  verdict: Verdict | undefined,
  panelUrl: string,
  isTrial = false
): Letter {
  const magnitude = formatMagnitude(quake.magnitude);
  const time = formatTime(quake.time);
  const serious = quake.magnitude >= SERIOUS_FROM;
  const distance = Math.round(distanceTo(quake, person)).toLocaleString('tr-TR');
  const wave = `${PLACES[person.place].label} ${distance} km uzakta. Dalganın ${PLACES[person.place].toward} varması yaklaşık ${waveSeconds(quake, person.place)} saniye sürer.`;
  const trial = 'Bu bir deneme maili. Deprem gerçek ama yeni değil.';
  const footer = [
    `${describeWishes(person)} depremleri istediğin için yazdım.`,
    'Ayarını değiştirmek veya çıkmak için paneldeki “Bana haber ver” bölümünü kullan.',
    `${NOTE} Veri: EMSC (CC BY 4.0).`,
  ];

  const answer = verdict
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:6px"><tr><td bgcolor="#4A1A52" style="padding:18px 20px;border-radius:10px;color:#FFF3D6;font-size:15px;line-height:1.5">
Bu normal mi?<br><strong style="color:#FFE7A6;font-size:22px;line-height:1.35">${escape(verdict.headline)}</strong><br>${verdict.reasons.map(escape).join('<br>')}<br><span style="color:#E9C9CF;font-size:13px">Yapay zekâ tahminidir, yanılabilir.</span></td></tr></table>`
    : '';

  const subject = `${isTrial ? 'Deneme: ' : ''}${quake.region}, ${magnitude} büyüklüğünde deprem`;
  return {
    subject,
    calm: serious,
    text: [
      ...(isTrial ? [trial] : []),
      `${quake.region}, ${magnitude}\n${time}`,
      ...(serious ? [SERIOUS_MESSAGE] : []),
      wave,
      ...(verdict ? [`Bu normal mi? ${verdict.headline}\n${verdict.reasons.join('\n')}`] : []),
      panelUrl,
      CREDIT,
      ...footer,
    ].join('\n\n'),
    html: layout({
      title: subject,
      top: `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td align="center" valign="middle" width="170" height="170" bgcolor="#FFE7A6" style="width:170px;height:170px;border-radius:85px;font-size:76px;font-weight:bold;letter-spacing:-3px;line-height:1">${magnitude}</td></tr></table>
<div style="padding:16px 0 22px;font-size:26px;font-weight:bold;line-height:1.25">${escape(quake.region)}<br><span style="font-size:16px">${time}</span></div>`,
      body: [
        isTrial ? paragraph(trial, 'font-weight:bold') : '',
        serious ? paragraph(SERIOUS_MESSAGE, 'font-weight:bold') : '',
        paragraph(wave),
        answer,
      ].join(''),
      button: 'Panelde gör',
      footer,
      panelUrl,
    }),
  };
}
