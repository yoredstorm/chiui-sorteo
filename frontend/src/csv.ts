import type {HistoryEntry} from './types';

export function csvCell(value: string): string {
  const safe = /^[\s]*[=+\-@\t\r]/.test(value) ? "'" + value : value;
  return '"' + safe.replace(/"/g, '""') + '"';
}

// Newest round first, matching the history panel. The prize column is appended
// so consumers that read the first three columns keep working.
export function buildHistoryCsv(entries: HistoryEntry[]): string {
  const rows = entries.map((entry, index) => ({...entry, round: index + 1})).reverse();
  return [
    'Ronda,Ganador,Fecha UTC,Premio',
    ...rows.map(entry => [
      entry.round,
      csvCell(entry.winner.name),
      new Date(entry.finish_at).toISOString(),
      csvCell(entry.prize ?? '')
    ].join(','))
  ].join('\r\n');
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadHistoryCsv(entries: HistoryEntry[]) {
  downloadBlob(new Blob(['\ufeff', buildHistoryCsv(entries)], {type: 'text/csv;charset=utf-8'}), 'chihui-historial.csv');
}
