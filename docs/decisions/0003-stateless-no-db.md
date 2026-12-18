# ADR 0003: Stateless Backend (No Database)

- **Context**: The brief requires planning and comparing routes on demand with no user accounts or saved trip history.
- **Decision**: Keep the backend stateless with no Django models/DB; store short-lived heatmap corridor contexts and weather grid cells in Django's cache (Redis in prod, LocMem in dev).
- **Consequence**: Zero schema migrations or DB ops overhead; heatmap contexts expire after 2 hours.
