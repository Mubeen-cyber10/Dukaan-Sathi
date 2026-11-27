# Activity 2 roles and access

Two roles have distinct responsibilities. Owners manage their own customers, ledger, inventory and orders. Admins manage merchant approvals, plan settings, support cases and audit verification.

Use shopowner@dukaansaathi.pk / Shop@12345 and admin@dukaansaathi.pk / Admin@12345 after a fresh setup. The server identifies the role and the frontend opens the matching dashboard. Both roles have at least three working operations.

The restricted function is shop approval. An owner's attempt calls the real admin API and returns 403 with an Access Denied toast. An admin's call to a Khata endpoint returns 403. Customer list responses mask phone numbers, and a separate owner-only reveal is audited.

Logout revokes the current server session, clears browser session state and transient forms, closes sensitive panels and returns to login. A saved copy of that JWT receives 401 after logout. Other separately signed-in sessions are independent.

Least privilege, separation of duties, fail-safe access and data minimization are enforced in the backend. Page guards provide an additional user-interface layer. The API and final integration test suites verify both roles and tenant boundaries.
