export function formatDate(value: string | null | undefined, includeTime = false): string {
  if (!value) return '—';

  const dateValue = value.includes('T')
    ? value
    : `${value.slice(0, 10)}T${includeTime ? value.slice(11, 19) || '00:00:00' : '00:00:00'}`;
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    ...(includeTime ? { hour: 'numeric', minute: '2-digit' } : {})
  }).format(date);
}
