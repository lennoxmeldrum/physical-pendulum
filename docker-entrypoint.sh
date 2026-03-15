#!/bin/sh
set -e

# Generate runtime-config.js from environment variables.
# This runs at container startup so Cloud Run secrets are injected at runtime,
# not baked into the image at build time.
cat > /usr/share/nginx/html/runtime-config.js <<EOF
window.RUNTIME_CONFIG = {
  GEMINI_API_KEY: "${GEMINI_API_KEY:-${API_KEY:-}}",
  API_KEY: "${API_KEY:-}",
  APP_URL: "${APP_URL:-}"
};
EOF

exec "$@"
