# Compliance & Data Quality Framework

## KYC / AML
- **Onboarding** – custodians and treasury operators must pass enhanced KYC/KYB checks maintained by the compliance team. Store evidence in the secure vault (GCP Secret Manager / AWS Secrets Manager) with version history.
- **Transaction screening** – before mint/redeem execution, screen beneficiary addresses against OFAC/UK/EU sanction lists. Integrate Chainalysis/Scorechain lookups into the operations dashboard and store responses for 5 years.
- **Actor segregation** – enforce least-privilege access; treasury multisig signers may not operate oracle feeds. Rotate keys at least every 180 days and on personnel changes.

## Proof & NAV Audit Trail
- **Proof retention** – archive every uploaded proof (PDF, signed statement) in immutably versioned storage (e.g. S3 with object lock). Reference the storage URI in `scripts/ops/manage-proofs.ts` batches.
- **NAV history** – export NAV snapshots after each automation run using `npm run ops:nav:export`. Store JSON/CSV artefacts under `reports/nav/` and replicate to the compliance bucket daily.
- **Change management** – for every role transfer or allocation change, log the Git commit, playbook YAML, and transaction hash inside the operations runbook.

## Data Quality Monitoring
- **Oracle feeds** – use `npm run ops:oracle:chainlink` to ingest Chainlink/ECB rates. Configure heartbeat thresholds in `config/oracle/aggregators.<network>.json` and alert when exceeded.
- **Playbook execution** – orchestrate mint/redeem flows via YAML playbooks (`npm run ops:playbook -- ./playbooks/production.yaml`); export the rendered output and attach to ticketing system (Jira/Linear).
- **Address sync** – after deployment, run `npm run ops:deployments:export` followed by `npm run ops:env:sync` to synchronise `.env` with verified on-chain addresses.

## Regulatory Logging
- Maintain immutable copies of:
  - Deployment snapshots (`deployments/<network>.json`).
  - NAV reports (`reports/nav/`).
  - Proof batches (`reports/proofs/`).
- Back up logs to cold storage monthly. Validate checksums quarterly.
- Document exceptions (failed oracle pushes, NAV discrepancies) within 24h and keep remediation artefacts alongside audit logs.
