# Security policy

This is the front end of a platform that runs customer workloads, so security reports are taken seriously.

## Reporting a vulnerability

Please do not open a public issue. Use GitHub's private vulnerability reporting on this
repository (Security tab, "Report a vulnerability").

Include what you found, how to reproduce it and what you think the impact is. We aim to
acknowledge a report within three working days.

## Scope notes

- Authentication and authorisation are enforced by the API. Hiding a page or a button here is not a
  security boundary.
- The access token is kept in memory only and the refresh token is an HttpOnly cookie.
- `VITE_*` variables are written into the browser bundle. Never put a secret in them.
- `DEV_API_PROXY_TARGET` points the dev server at a real API; every action then changes real data.
