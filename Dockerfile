FROM oven/bun:1.3-alpine AS base
WORKDIR /app

# Install OPA
RUN apk add --no-cache curl && \
    ARCH=$(uname -m | sed 's/x86_64/amd64/;s/aarch64/arm64/') && \
    curl -fsSL "https://github.com/open-policy-agent/opa/releases/download/v0.66.0/opa_linux_${ARCH}_static" \
      -o /usr/local/bin/opa && \
    chmod +x /usr/local/bin/opa

# Install dependencies
COPY package.json bun.lockb* ./
RUN bun install --frozen-lockfile

# Copy source
COPY src/ ./src/
COPY policies/ ./policies/
COPY scripts/ ./scripts/

# Default: start gatekeeper (override CMD for librarian)
EXPOSE 3000
CMD ["bun", "run", "src/cli.ts"]
