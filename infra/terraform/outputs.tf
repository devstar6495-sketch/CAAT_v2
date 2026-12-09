output "cloud_run_service_uri" {
  description = "Internal HTTPS URI for Aegis CAAT on Cloud Run (front with Cloud Armor + IAP)"
  value       = google_cloud_run_v2_service.aegis_app.uri
}

output "evidence_vault_bucket" {
  description = "CMEK-encrypted Cloud Storage Evidence Vault"
  value       = google_storage_bucket.evidence_vault.name
}

output "cloud_sql_connection_name" {
  description = "Cloud SQL PostgreSQL 16 connection name"
  value       = google_sql_database_instance.aegis_pg.connection_name
}

output "kms_audit_signing_key" {
  description = "HSM-backed Cloud KMS asymmetric signing key for audit ledger & OSCAL bundles"
  value       = google_kms_crypto_key.audit_signer.id
}
