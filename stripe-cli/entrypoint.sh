#!/bin/sh
set -eu

secret_file=/stripe/whsec
log=/tmp/stripe-listen.log
rm -f "$secret_file"
: > "$log"

/bin/stripe listen \
  --api-key "$STRIPE_SECRET_KEY" \
  --events account.updated,checkout.session.completed,invoice.paid,customer.subscription.updated,customer.subscription.deleted \
  --events-from @accounts \
  --forward-connect-to http://web:3000/api/stripe/webhook \
  > "$log" 2>&1 &
pid=$!

trap 'kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; exit 0' TERM INT

i=0
while [ "$i" -lt 40 ]; do
  secret=$(sed -n 's/.*\(whsec_[A-Za-z0-9_]*\).*/\1/p' "$log" | head -n 1)
  if [ -n "$secret" ]; then
    printf '%s\n' "$secret" > "$secret_file"
    break
  fi
  if ! kill -0 "$pid" 2>/dev/null; then
    echo "stripe listen stopped before printing a secret" >&2
    cat "$log" >&2
    exit 1
  fi
  i=$((i + 1))
  sleep 1
done

if [ ! -s "$secret_file" ]; then
  echo "webhook secret not found" >&2
  cat "$log" >&2
  exit 1
fi

tail -f "$log" &
tail_pid=$!
wait "$pid"
status=$?
kill "$tail_pid" 2>/dev/null || true
exit "$status"
