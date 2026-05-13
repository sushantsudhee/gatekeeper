---
tags: [technical, internal]
---
# Architecture Overview

The platform is built on a microservices architecture with three core layers:
event ingestion (Kafka), real-time bidding (Go services), and reporting (Spark + BigQuery).
Each service owns its data store and communicates via protobuf over gRPC.
