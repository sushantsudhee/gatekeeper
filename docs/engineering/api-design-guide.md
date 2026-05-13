---
tags: [technical, internal]
---
# API Design Guide

All public APIs use REST + JSON. Versioning via URL prefix: /v1/, /v2/.
Breaking changes require a deprecation period of 90 days minimum.
Auth: OAuth 2.1 bearer tokens. Rate limits: 1000 req/min per token.
