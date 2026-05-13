package gatekeeper

import rego.v1

# Input shape:
# {
#   "identity": { "email": "...", "groups": [...], "sub": "..." },
#   "records":  [{ "path": "engineering/arch.md", "tags": ["technical"] }, ...]
# }
#
# Output:
# { "allowed": ["engineering/arch.md", ...] }

default allowed := []

allowed := [r.path |
    r := input.records[_]
    record_allowed(r)
]

# A record is allowed if any matching role grants it AND no matching role denies it.
# Deny is global — a deny rule from any role the identity matches overrides any allow.
record_allowed(r) if {
    some role in data.roles
    identity_matches(role)
    grant_matches(role, r)
    not globally_denied(r)
}

globally_denied(r) if {
    some role in data.roles
    identity_matches(role)
    deny_matches(role, r)
}

# Identity matching — single pattern glob
identity_matches(role) if {
    role.match.type == "pattern"
    glob.match(role.match.pattern, [], input.identity[role.match.claim])
}

# Identity matching — multi-member: array of patterns (used by setup wizard)
identity_matches(role) if {
    role.match.type == "patterns"
    some p in role.match.patterns
    glob.match(p, [], input.identity[role.match.claim])
}

# Identity matching — array claim (contains any)
identity_matches(role) if {
    role.match.type == "contains"
    some v in role.match.contains
    some g in input.identity[role.match.claim]
    v == g
}

# Grant: path glob match (OR semantics — either path or tag grants access)
grant_matches(role, r) if {
    some p in role.allow.paths
    glob.match(p, ["/"], r.path)
}

# Grant: tag match (OR semantics)
grant_matches(role, r) if {
    some t in role.allow.tags
    some rt in r.tags
    t == rt
}

# Deny: tag match — deny overrides all allows, no exceptions
deny_matches(role, r) if {
    some dt in role.deny.tags
    some rt in r.tags
    dt == rt
}
