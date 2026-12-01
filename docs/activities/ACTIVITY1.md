# Activity 1 prototype and navigation

Project Dukaan Saathi. Team Ahmad Abdullah 23F-3027 and Muhammad Mubeen 23F-3055. Primary role Shop Owner.

The connected entry points are index.html, login.html, app-dashboard.html and app-khata.html. Public directory, registration, storefront, inventory, orders, reports and administration extend that prototype in the same theme.

The implementation includes live form validation, password visibility controls, customer search, directory/category filtering, transaction confirmation, light/dark mode, and file-selection feedback. The final owner and admin pages load data through the local backend.

The supplied public prototype URL is https://dukaan-sathi-rust.vercel.app/. On 27 November 2026 its home page returned HTTP 200 with the Dukaan Saathi title. Its /api/auth/me returned 404. It is the historical static prototype, and does not provide the final Express backend. The integrated final demonstration runs at http://localhost:3000.

An issue in the earlier prototype was that browser sample records could appear as real persisted shop data. The final local version uses actual API data for the displayed owner/admin workflows. Real browser evidence was subsequently captured. The public prototype still uses the earlier frontend; the local final version does not imply a public backend deployment. The manual's unguided teammate test remains unrecorded. See FINAL_PROJECT.md and the evidence folder for recorded results and browser-capture scope.
