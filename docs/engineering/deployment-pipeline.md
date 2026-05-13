---
tags: [technical, internal]
---
# Deployment Pipeline

Merge to main triggers CI. Green CI auto-deploys to staging.
Production deploy: manual approval required from team lead.
Rollback: `kubectl rollout undo deployment/<name>`. Takes ~90 seconds.
