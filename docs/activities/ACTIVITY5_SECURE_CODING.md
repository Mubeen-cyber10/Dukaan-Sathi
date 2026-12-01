# Secure coding activity

The provided file Project Activity 5.pdf describes secure coding. The final manual labels that subject Development Activity 6. Both refer to the same work in this project.

Registration and Khata validate required fields, lengths, expected formats, normalized text and integer amounts. Login validates email and password fields before contacting the server. Password contents are preserved for authentication rather than normalized as ordinary text.

User-controlled names, descriptions and notes use DOM creation and textContent in the directory, registration status, ledger, support cases and admin lists. Test inputs include <script>alert(1)</script>, <img src=x onerror=alert(1)>, "><svg onload=alert(1)>, <b>bold</b>, javascript:alert(1), and ' OR '1'='1. Angle-bracket submissions are rejected. Legacy stored markup is displayed as literal text.

The optional document selector allows JPG, JPEG, PNG and PDF with a 2 MB limit, nonzero size, matching MIME type, filename length bounds and executable double-extension rejection. No file content is read or uploaded. It is browser screening.

The instructor's password_strength_helper.js implementation is used unchanged. The registration form displays its Weak, Moderate and Strong feedback, checks confirmation, and clears both password fields after submission and on page exit.

Only the JWT and minimal name/role profile are retained in sessionStorage. The theme is the only application data retained in localStorage. Legacy browser data is removed on load. Server session revocation and UI cleanup are tested separately.

The two selected forms are shop registration and Add Customer in Digital Khata. Customer creation now explicitly validates normalized names (2-50 characters, no angle brackets/control characters) and Pakistani phone formats before sending a request, with inline messages and aria-invalid feedback. A regression test verifies that six invalid submissions make zero POST requests and a valid padded name is normalized and persisted.

Logout also removes the customer options retained in the hidden entry selector. A regression test verifies zero sessionStorage entries, zero populated input fields, zero open sensitive panels, zero retained customer options/name/phone, only the theme retained in localStorage, and server rejection of the revoked token.

Automated DOM tests record actual results for whitespace rejection, normalized storage, strength feedback, executable double extensions, oversized/empty/mismatched files, accepted PNG, cleared passwords and safe stored-markup display. The complete suite passes 39/39 tests in evidence/tests-output.txt. The detailed state check is recorded by ACTIVITY5_LOGOUT_CHECK in that output.

Thirteen real browser screenshots are in DukaanSaathi_Activity_PDFs/Activity5_Screenshots/. They show invalid/valid registration and customer submission, Weak/Moderate/Strong feedback, unsupported/oversized/permitted files, literal stored XSS text, and private-panel/logout states. The browser XSS check observed zero injected img/script nodes and no alert dialog. These are representative malicious-input fixtures; the supplied manual does not enumerate separate instructor XSS strings.

The submission PDF is DukaanSaathi_Activity_PDFs/DukaanSaathiActivity5.pdf. It includes test inputs/actions, expected and actual results, screenshots, and weaknesses/solutions. evidence/activity5-security-checks.json records screenshot hashes and the checked logout result. Run node scripts/verify-activity5-evidence.js after a full npm test to verify these evidence files. To reproduce screenshots against disposable data using the same project source, run node scripts/activity5-evidence-server.js and open http://localhost:3001. Optional file fixtures are created under tmp/activity5/fixtures/; normal application data is not used.
