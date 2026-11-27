# API endpoints

All paths use the frontend origin. Protected requests require an active-session HS256 JWT in the Authorization Bearer header. Every protected request checks the current database role and status. Errors contain code/message and optional field messages. Unexpected failures return generic 500. Malformed/oversized JSON returns 400. Unknown API paths return JSON 404.

## Auth

| Method | Path | Authentication | Role | Purpose | Success and expected errors |
| --- | --- | --- | --- | --- | --- |
| POST | /api/auth/login | Public | Any | Verify credentials and issue JWT/session | 200; 400, 401, 403 inactive, 429 |
| GET | /api/auth/me | JWT | Active user | Return id/name/role/shopId | 200; 401 |
| POST | /api/auth/logout | JWT | Active user | Revoke current session | 200; 401 |

## Module 1 shop registration approval and directory

| Method | Path | Authentication | Role | Purpose | Success and expected errors |
| --- | --- | --- | --- | --- | --- |
| POST | /api/shops/register | Public | Any | Atomic Pending owner/shop creation | 201; 400, 409 duplicate, 429 |
| GET | /api/shops/public | Public | Any | Active directory with q/category/city | 200; 400 |
| GET | /api/shops/mine | JWT | Owner | Own shop profile/status | 200; 401, 403, 404 |
| GET | /api/admin/shops | JWT | Admin | Queue with status filter and masked phones | 200; 400, 401, 403 |
| PATCH | /api/admin/shops/:id/status | JWT | Admin | Approve/reject/suspend and revoke sessions | 200; 400, 401, 403, 404 |

## Module 2 Digital Khata

| Method | Path | Authentication | Role | Purpose | Success and expected errors |
| --- | --- | --- | --- | --- | --- |
| GET | /api/khata/customers | JWT | Owner | Masked customers/balances or view=summary | 200; 400, 401, 403, 404 |
| POST | /api/khata/customers | JWT | Owner | Insert own customer | 201; 400, 401, 403, 404 |
| GET | /api/khata/customers/:id/entries | JWT | Owner | Timeline and running balance | 200; 401, 403, 404 |
| POST | /api/khata/entries | JWT | Owner | Append validated credit/payment plus audit | 201; 400, 401, 403, 404 |
| GET | /api/khata/customers/:id/phone | JWT | Owner | Audited phone reveal | 200; 401, 403, 404 |
| GET | /api/khata/activity | JWT | Owner | Own recent actor activity | 200; 401, 403, 404 |
| GET | /api/khata/collections | JWT | Owner | Seven-day payment totals | 200; 401, 403, 404 |

## Catalog inventory orders and reports

| Method | Path | Authentication | Role | Purpose | Success and expected errors |
| --- | --- | --- | --- | --- | --- |
| GET | /api/inventory/products | JWT | Owner | Own inventory and versions | 200; 401, 403 |
| POST | /api/inventory/products | JWT | Owner | Create own product | 201; 400, 401, 403 |
| PATCH | /api/inventory/products/:id | JWT | Owner | Full product edit plus version | 200; 400, 401, 403, 404, 409 stale/stock limit |
| DELETE | /api/inventory/products/:id | JWT | Owner | Archive own product, preserve history | 200; 401, 403, 404 |
| GET | /api/shops/:id/catalog | Public | Any | Active shop and available unexpired products | 200; 404 |
| POST | /api/shops/:id/orders | Public | Any | COD checkout, unique requestId and server prices | 201; 400, 404, 409 unavailable/conflict, 429 |
| POST | /api/orders/track | Private receipt | Receipt holder | Status/items/total without contact data | 200; 400, 404, 429 |
| GET | /api/orders | JWT | Owner | Own orders and allowed next states | 200; 401, 403 |
| PATCH | /api/orders/:id/status | JWT | Owner | Controlled transition or cancellation | 200; 400, 401, 403, 404, 409 |
| GET | /api/reports | JWT | Owner | Own report for days=7/30/90 | 200; 400, 401, 403 |

## Administration and support

| Method | Path | Authentication | Role | Purpose | Success and expected errors |
| --- | --- | --- | --- | --- | --- |
| GET | /api/admin/summary | JWT | Admin | Actual shop/case counts and signup series | 200; 401, 403 |
| GET | /api/admin/audit | JWT | Admin | Filtered metadata plus server integrity | 200; 401, 403 |
| GET | /api/admin/audit/verify | JWT | Admin | Verify actual stored chain | 200 valid/invalid; 401, 403 |
| GET | /api/admin/plans | JWT | Admin | Plans and actual active assignments | 200; 401, 403 |
| GET | /api/admin/plan-assignments | JWT | Admin | Shop-to-plan map | 200; 401, 403 |
| PATCH | /api/admin/plans/:id | JWT | Admin | Validate price/staffLimit settings | 200; 400, 401, 403, 404 |
| PATCH | /api/admin/shops/:id/plan | JWT | Admin | Assign an existing plan | 200; 400, 401, 403, 404 |
| GET | /api/disputes | JWT | Owner | Own support cases | 200; 401, 403 |
| POST | /api/disputes | JWT | Owner | Create type/description case | 201; 400, 401, 403 |
| GET | /api/admin/disputes | JWT | Admin | Queue with shop names and case text | 200; 401, 403 |
| PATCH | /api/admin/disputes/:id | JWT | Admin | Review/resolve with mandatory resolution | 200; 400, 401, 403, 404, 409 |
