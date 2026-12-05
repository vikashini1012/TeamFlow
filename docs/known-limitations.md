# Known limitations and remaining integration work

The current application includes account registration/login, JWT-protected profiles, teams and roles, projects, task management, task due dates/status/priority, dashboard analytics, and password-reset token creation/verification.

## Not ready to claim as complete

### Production password-reset email delivery
The reset-token lifecycle exists, including hashed token storage, expiry, atomic one-time consumption, and a development-only token response. Production mode currently returns the generic response but does not deliver a reset email. To complete this feature, configure and verify an SMTP or transactional email provider, sender domain, secrets, and a real delivery test. Do not expose reset tokens in production responses.

### Production deployment
The repository includes application/database source and local development configuration. A production deployment still needs a managed PostgreSQL instance, secret management, HTTPS/reverse proxy, backups, migrations during release, monitoring, and a deployment target.

### Security verification
The public unauthenticated user-list route was removed because it exposed user records and password hashes. Team-scoped membership responses select safe user fields. A basic in-process authentication throttle is enabled for registration, login and reset endpoints; it is not shared across multiple API instances. Production deployments should use a shared limiter such as Redis and complete an external security review and penetration test.
