# Security and privacy notes

QuitKind is a portfolio MVP. Publishing its source is not a production-readiness certification.

## Source release review

The publishing copy was checked with Gitleaks, Bandit, npm audit, pip-audit and local functional tests. The review also covered session handling, object-level authorization, CORS, frontend token storage, dangerous rendering patterns and deployment configuration. Automated checks cannot guarantee the absence of vulnerabilities or sensitive data.

Local databases, environment files, logs, build output, dependency directories, deployment state, archives and internal operational documents are excluded. Example configuration uses placeholders. Demo accounts use synthetic `.test` addresses, and the demo seeder is restricted to local environments.

## Known limitations

- **Mobile dependency advisories:** after compatible lockfile updates, npm audit reported 16 affected package entries: five high and eleven moderate, with no critical entries. These include Expo/build tooling and the SVG dependency tree. A coordinated Expo/React Native dependency upgrade and device testing are required before distribution. Do not treat this mobile snapshot as ready for production.
- **Rate limiting:** state is process-local, and forwarded client-IP headers require trusted-proxy configuration. Use shared rate limiting and configure the edge before opening public registration.
- **Web sessions:** bearer tokens are kept in `sessionStorage`. This remains accessible to JavaScript; maintain the restrictive CSP and consider an httpOnly-cookie session architecture with the corresponding CSRF controls.
- **Privacy operations:** self-service data export/deletion and revoke-all-sessions need further work before handling a broad public audience. Plan retention and backup deletion as well.
- **Backend reproducibility:** requirements currently use version ranges rather than a complete runtime lockfile. Re-audit the exact versions selected for a deployment.

The web lockfile audit reported no known vulnerabilities after compatible updates. pip-audit reported no known vulnerabilities in the 25 backend packages it resolved. These are point-in-time results, not guarantees about every deployment or future advisory.

## Development and deployment

Use synthetic data locally. Keep `.env` files private. Set your own database credentials and secrets; examples are not deployment credentials. Release clients must use HTTPS, except the explicitly supported localhost Docker rehearsal. Set `APP_ENV=production` on deployed APIs, explicit allowed CORS origins and a PostgreSQL database. Never run the demo seeder against a shared database.

## Reporting

For a vulnerability, use GitHub's private vulnerability reporting when enabled, or contact the maintainer through the profile's LinkedIn link to arrange a private channel. Do not post credentials, personal records or reproducible sensitive data in a public issue.
