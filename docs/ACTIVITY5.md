# Secure coding activity

The provided file Project Activity 5.pdf describes secure coding. The final manual labels that subject Development Activity 6. Both refer to the same work in this project.

Registration and Khata validate required fields, lengths, expected formats, normalized text and integer amounts. Login validates email and password fields before contacting the server. Password contents are preserved for authentication rather than normalized as ordinary text.

User-controlled names, descriptions and notes use DOM creation and textContent in the directory, registration status, ledger, support cases and admin lists. Test inputs include <script>alert(1)</script>, <img src=x onerror=alert(1)>, "><svg onload=alert(1)>, <b>bold</b>, javascript:alert(1), and ' OR '1'='1. Angle-bracket submissions are rejected. Legacy stored markup is displayed as literal text.

The optional document selector allows JPG, JPEG, PNG and PDF with a 2 MB limit, nonzero size, matching MIME type, filename length bounds and executable double-extension rejection. No file content is read or uploaded. It is browser screening.

The instructor's password_strength_helper.js implementation is used unchanged. The registration form displays its Weak, Moderate and Strong feedback, checks confirmation, and clears both password fields after submission and on page exit.

Only the JWT and minimal name/role profile are retained in sessionStorage. The theme is the only application data retained in localStorage. Legacy browser data is removed on load. Server session revocation and UI cleanup are tested separately.

The selected forms are shop registration and Add Customer in Digital Khata. Add Customer now explicitly validates normalized names and Pakistani mobile formats before any request, with inline messages. Logout also clears hidden customer selector options. Regression tests verify invalid inputs send no POST, valid values normalize and persist, and logout clears storage and temporary UI state.

The full suite passes 39/39 tests in evidence/tests-output.txt. Thirteen actual browser screenshots are in DukaanSaathi_Activity_PDFs/Activity5_Screenshots/ and the submission report is DukaanSaathi_Activity_PDFs/DukaanSaathiActivity5.pdf. See docs/activities/ACTIVITY5_SECURE_CODING.md for reproduction steps and evidence/activity5-security-checks.json for checked state and screenshot hashes. The browser stored-XSS fixture displayed literal markup, with zero injected img/script nodes and no alert dialog.
