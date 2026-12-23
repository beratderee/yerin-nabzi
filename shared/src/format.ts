/** Wording shared by the panels and the mail service. Nothing here may depend on Grafana. */
export function formatMagnitude(value: number): string {
  return value.toFixed(1).replace('.', ',');
}

export const SERIOUS_MESSAGE = 'Doğru bilgi için AFAD ve Kandilli duyurularını izle.';
