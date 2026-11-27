# Weighted Security Exposure Score assessment

Dukaan Saathi uses the instructor table on pages 5 and 14 of Weighted Security Exposure Score.pdf. Accessibility, data sensitivity, past incidents, and complexity take values 1, 3, or 5. The weights are 2, 3, 2, and 1 respectively.

Score = accessibility × 2 + data sensitivity × 3 + past incidents × 2 + complexity × 1.

The minimum is 8 and the maximum is 40. The separate telemedicine exercise on page 24 defines a different set of scores and weights for that exercise. The project assessment follows the primary table.

## Scoring definitions

| Factor | Low 1 | Medium 3 | High 5 | Weight |
| --- | --- | --- | --- | ---: |
| Accessibility | Internal only | Authenticated access | Public access | 2 |
| Data sensitivity | Non-sensitive | Moderately sensitive | Highly sensitive | 3 |
| Past incidents | No recorded incidents | Few minor incidents | Multiple major incidents | 2 |
| Complexity | Simple | Moderate | Complex | 1 |

## Assumptions

Scores are analyst judgments about the implemented local application. No deployed security incident history was provided. Every initial past-incidents score is therefore 1, meaning no recorded incidents in the available evidence. This is an explicit assumption rather than a claim of a clean penetration test or proof that no incident occurred. Development defects are recorded separately in the final review. Authenticated admin APIs receive accessibility 3 because a privileged role check still uses the reachable web API. The local SQLite file receives accessibility 1 because the static server does not serve it.

## Component calculations and ranking

| Rank | Component | Accessibility | Sensitivity | Incidents | Complexity | Weighted calculation | Total |
| ---: | --- | ---: | ---: | ---: | ---: | --- | ---: |
| 1 | Authentication API | 5 | 5 | 1 | 3 | (5 × 2) + (5 × 3) + (1 × 2) + (3 × 1) | 30 |
| 1 | Shop registration and approval | 5 | 5 | 1 | 3 | (5 × 2) + (5 × 3) + (1 × 2) + (3 × 1) | 30 |
| 3 | Platform audit API | 3 | 5 | 1 | 3 | (3 × 2) + (5 × 3) + (1 × 2) + (3 × 1) | 26 |
| 3 | Digital Khata API | 3 | 5 | 1 | 3 | (3 × 2) + (5 × 3) + (1 × 2) + (3 × 1) | 26 |
| 3 | Order processing | 5 | 3 | 1 | 5 | (5 × 2) + (3 × 3) + (1 × 2) + (5 × 1) | 26 |
| 6 | SQLite database | 1 | 5 | 1 | 3 | (1 × 2) + (5 × 3) + (1 × 2) + (3 × 1) | 22 |
| 7 | Inventory management | 3 | 3 | 1 | 3 | (3 × 2) + (3 × 3) + (1 × 2) + (3 × 1) | 20 |
| 8 | Public shop directory | 5 | 1 | 1 | 1 | (5 × 2) + (1 × 3) + (1 × 2) + (1 × 1) | 16 |

## Reasons for the initial scores

- Authentication API. Public sign-in handles passwords and signed sessions with validation, lockout, and role checks.
- Shop registration and approval. Public registration accepts owner contact details and passwords. Approval joins account and shop state in a transaction.
- Public shop directory. Public readers receive active shop descriptions and addresses intended for publication.
- Digital Khata API. Authenticated owners handle private customer balances, immutable entries and audited phone reveals.
- Inventory management. Owner access handles business stock and prices with validated updates.
- Order processing. Public checkout and private owner fulfillment combine customer details, stock reservation and a controlled lifecycle.
- Platform audit API. Authenticated administrators inspect protected event records and verify the SHA-256 chain.
- SQLite database. Only the local backend opens the database. It contains password hashes, contact details and financial records.

## Interpretation and interactive dashboard

Authentication and registration share the highest initial score of 30. They deserve early review because unauthenticated callers submit sensitive credentials and account data. Equal totals share a rank using competition ranking, so the sequence can be 1, 1, 3. The score is a comparison aid within this model. It does not establish measured attack likelihood, compliance, or a universal severity threshold.

Sign in as an admin and open admin-assessment.html. Each component has four editable factor selectors. Changing one selection recalculates the weighted terms, score and descending ranking immediately. Reset restores the documented assessment. Edits live in memory for the page session. The browser stores no passwords, personal records, or assessment inputs for this dashboard. Dependency analysis is available for each assigned module on the same page.

## Verification

tests/assessment.test.js verifies the instructor examples 40, 24 and 8, rejects invalid factor inputs, checks weighted terms and tied ranking, and verifies that edits to a score change rankings. It also verifies the dependency matrix, arrows and cascading failure calculations. Run node --test tests/assessment.test.js for this targeted suite.

The targeted suite ran on 27 November 2026 with 10 tests passed and 0 failed. Browser rendering and the protected-page navigation are verified separately during the integrated application smoke test.
