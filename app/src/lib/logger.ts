type LogLevel = 'INFO' | 'WARN' | 'ERROR';

export function logToElk(
  level: LogLevel,
  message: string,
  meta: Record<string, unknown> = {}
) {
  const payload = {
    service: 'web',
    level,
    message,
    ...meta,
    timestamp: new Date().toISOString(),
  };

  console.log(JSON.stringify(payload));

  fetch('http://logstash:8080', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }).catch(() => {
  });
}