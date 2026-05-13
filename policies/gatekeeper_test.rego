package gatekeeper_test

import rego.v1

# Test data: two roles, no deny
mock_roles := [
    {
        "name": "engineering",
        "match": {"type": "pattern", "claim": "email", "pattern": "*@eng.company.com"},
        "allow": {"paths": ["engineering/**"], "tags": []},
        "deny": {"tags": []},
    },
    {
        "name": "sales",
        "match": {"type": "pattern", "claim": "email", "pattern": "*@sales.company.com"},
        "allow": {"paths": ["sales/**"], "tags": []},
        "deny": {"tags": []},
    },
]

mock_records := [
    {"path": "engineering/arch.md", "tags": ["technical", "internal"]},
    {"path": "sales/forecast.md", "tags": ["sales"]},
    {"path": "onboarding/welcome.md", "tags": ["onboarding"]},
]

# Engineering identity sees only engineering/ files
test_engineering_identity_sees_only_eng_files if {
    r := data.gatekeeper.allowed with input as {
        "identity": {"email": "alice@eng.company.com", "groups": []},
        "records": mock_records,
    } with data.roles as mock_roles
    r == ["engineering/arch.md"]
}

# Sales identity sees only sales/ files
test_sales_identity_sees_only_sales_files if {
    r := data.gatekeeper.allowed with input as {
        "identity": {"email": "bob@sales.company.com", "groups": []},
        "records": mock_records,
    } with data.roles as mock_roles
    r == ["sales/forecast.md"]
}

# No matching role → empty results
test_no_matching_role_returns_empty if {
    r := data.gatekeeper.allowed with input as {
        "identity": {"email": "unknown@other.com", "groups": []},
        "records": mock_records,
    } with data.roles as mock_roles
    r == []
}

# Deny overrides allow
test_deny_overrides_allow if {
    roles_with_deny := array.concat(mock_roles, [{
        "name": "mnpi-blocker",
        "match": {"type": "pattern", "claim": "email", "pattern": "*@eng.company.com"},
        "allow": {"paths": [], "tags": []},
        "deny": {"tags": ["mnpi"]},
    }])
    records_with_mnpi := array.concat(mock_records, [
        {"path": "engineering/secret.md", "tags": ["technical", "internal", "mnpi"]},
    ])
    r := data.gatekeeper.allowed with input as {
        "identity": {"email": "alice@eng.company.com", "groups": []},
        "records": records_with_mnpi,
    } with data.roles as roles_with_deny
    not "engineering/secret.md" in r
    "engineering/arch.md" in r
}

# Array claim (groups) matching
test_groups_claim_matching if {
    roles_with_groups := [{
        "name": "infra",
        "match": {"type": "contains", "claim": "groups", "contains": ["infra@company.com"]},
        "allow": {"paths": ["engineering/**"], "tags": []},
        "deny": {"tags": []},
    }]
    r := data.gatekeeper.allowed with input as {
        "identity": {"email": "charlie@company.com", "groups": ["infra@company.com", "eng@company.com"]},
        "records": mock_records,
    } with data.roles as roles_with_groups
    r == ["engineering/arch.md"]
}
