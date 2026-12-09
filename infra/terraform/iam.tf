# =============================================================================
# Least-Privilege IAM Service Accounts (Zero roles/owner or roles/editor)
# =============================================================================

resource "google_service_account" "aegis_api" {
  account_id   = "sa-aegis-api"
  display_name = "Aegis CAAT Core API & ADK Runtime"
}

resource "google_service_account" "aegis_doc_worker" {
  account_id   = "sa-aegis-doc-worker"
  display_name = "Aegis CAAT Document AI & Staleness Worker"
}

resource "google_service_account" "aegis_telemetry" {
  account_id   = "sa-aegis-telemetry"
  display_name = "Aegis CAAT CySOC/Tenable Telemetry Worker"
}

resource "google_service_account" "aegis_notifier" {
  account_id   = "sa-aegis-notifier"
  display_name = "Aegis CAAT Email/Teams Notification Dispatcher"
}

# Granular Project-Level Roles for Core API + ADK Runtime
locals {
  api_roles = [
    "roles/aiplatform.user",
    "roles/cloudsql.client",
    "roles/pubsub.publisher",
    "roles/cloudtrace.agent",
    "roles/logging.logWriter",
  ]
  doc_worker_roles = [
    "roles/documentai.apiUser",
    "roles/aiplatform.user",
    "roles/cloudsql.client",
    "roles/pubsub.subscriber",
    "roles/pubsub.publisher",
    "roles/logging.logWriter",
  ]
  telemetry_roles = [
    "roles/cloudsql.client",
    "roles/pubsub.subscriber",
    "roles/pubsub.publisher",
    "roles/logging.logWriter",
  ]
  notifier_roles = [
    "roles/pubsub.subscriber",
    "roles/logging.logWriter",
  ]
}

resource "google_project_iam_member" "api_roles" {
  for_each = toset(local.api_roles)
  project  = var.project_id
  role     = each.value
  member   = "serviceAccount:${google_service_account.aegis_api.email}"
}

resource "google_project_iam_member" "doc_worker_roles" {
  for_each = toset(local.doc_worker_roles)
  project  = var.project_id
  role     = each.value
  member   = "serviceAccount:${google_service_account.aegis_doc_worker.email}"
}

resource "google_project_iam_member" "telemetry_roles" {
  for_each = toset(local.telemetry_roles)
  project  = var.project_id
  role     = each.value
  member   = "serviceAccount:${google_service_account.aegis_telemetry.email}"
}

resource "google_project_iam_member" "notifier_roles" {
  for_each = toset(local.notifier_roles)
  project  = var.project_id
  role     = each.value
  member   = "serviceAccount:${google_service_account.aegis_notifier.email}"
}

# Resource-Scoped Vault Bucket & KMS Signing Permissions
resource "google_storage_bucket_iam_member" "api_vault_rw" {
  bucket = google_storage_bucket.evidence_vault.name
  role   = "roles/storage.objectUser"
  member = "serviceAccount:${google_service_account.aegis_api.email}"
}

resource "google_storage_bucket_iam_member" "doc_worker_vault_ro" {
  bucket = google_storage_bucket.evidence_vault.name
  role   = "roles/storage.objectViewer"
  member = "serviceAccount:${google_service_account.aegis_doc_worker.email}"
}

resource "google_kms_crypto_key_iam_member" "api_audit_signer" {
  crypto_key_id = google_kms_crypto_key.audit_signer.id
  role          = "roles/cloudkms.signerVerifier"
  member        = "serviceAccount:${google_service_account.aegis_api.email}"
}

resource "google_secret_manager_secret_iam_member" "notifier_webhook_secret" {
  secret_id = google_secret_manager_secret.teams_webhook.id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.aegis_notifier.email}"
}
