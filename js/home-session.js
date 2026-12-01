(function () {
  'use strict';

  const links = [...document.querySelectorAll('[data-home-session-link]')];
  let revision = 0;

  async function refreshSessionLink() {
    const currentRevision = ++revision;
    for (const link of links) {
      link.textContent = 'Log in';
      link.setAttribute('href', 'login.html');
    }

    try {
      const token = sessionStorage.getItem('ds-token');
      if (!token) return;

      // Verify the current tab's session without redirecting a public-page visitor.
      const response = await fetch('/api/auth/me', {
        headers: { Accept: 'application/json', Authorization: 'Bearer ' + token },
        cache: 'no-store'
      });
      if (currentRevision !== revision || sessionStorage.getItem('ds-token') !== token) return;
      if (response.status === 401) {
        sessionStorage.removeItem('ds-token');
        sessionStorage.removeItem('ds_session_user');
        return;
      }
      if (!response.ok) return;

      const user = await response.json();
      if (currentRevision !== revision || sessionStorage.getItem('ds-token') !== token) return;
      const dashboard = user.role === 'owner' ? 'app-dashboard.html'
        : user.role === 'admin' ? 'admin-dashboard.html' : null;
      if (!dashboard) return;
      for (const link of links) {
        link.textContent = 'Go to Dashboard';
        link.setAttribute('href', dashboard);
      }
    } catch {
      // The public homepage and login link remain usable if verification is unavailable.
    }
  }

  refreshSessionLink();
  window.addEventListener('pageshow', event => {
    if (event.persisted) refreshSessionLink();
  });
  window.addEventListener('focus', refreshSessionLink);
})();
