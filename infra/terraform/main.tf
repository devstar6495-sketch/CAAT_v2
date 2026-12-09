terraform {
  required_version = ">= 1.6.0"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 6.0"
    }
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
}

data "google_project" "current" {}

# -----------------------------------------------------------------------------
# 1. Sovereign UK KMS KeyRing & CMEK / Audit Signing Keys (90-day rotation)
# -----------------------------------------------------------------------------
resource "google_kms_key_ring" "aegis" {
  name     = "aegis-caat-${var.environment}-kr"
  location = var.region
}

resource "google_kms_crypto_key" "cmek" {
  name            = "aegis-cmek-key"
  key_ring        = google_kms_key_ring.aegis.id
  rotation_period = "7776000s" # 90 days
  purpose         = "ENCRYPT_DECRYPT"
}

resource "google_kms_crypto_key" "audit_signer" {
  name     = "aegis-audit-ed25519-signer"
  key_ring = google_kms_key_ring.aegis.id
  purpose  = "ASYMMETRIC_SIGN"

  version_template {
    algorithm        = "EC_SIGN_P256_SHA256"
    protection_level = "HSM"
  }
}

resource "google_kms_crypto_key_iam_member" "gcs_cmek" {
  crypto_key_id = google_kms_crypto_key.cmek.id
  role          = "roles/cloudkms.cryptoKeyEncrypterDecrypter"
  member        = "serviceAccount:service-${data.google_project.current.number}@gs-project-accounts.iam.gserviceaccount.com"
}

# -----------------------------------------------------------------------------
# 2. Private VPC Network & Artifact Registry (europe-west2)
# -----------------------------------------------------------------------------
resource "google_compute_network" "aegis_vpc" {
  name                    = "aegis-caat-${var.environment}-vpc"
  auto_create_subnetworks = false
}

resource "google_compute_subnetwork" "aegis_subnet" {
  name                     = "aegis-caat-${var.environment}-london"
  ip_cidr_range            = "10.42.0.0/20"
  region                   = var.region
  network                  = google_compute_network.aegis_vpc.id
  private_ip_google_access = true
}

resource "google_artifact_registry_repository" "aegis" {
  location      = var.region
  repository_id = "aegis-caat"
  description   = "Aegis CAAT sovereign container images"
  format        = "DOCKER"
}

# -----------------------------------------------------------------------------
# 3. CMEK-Encrypted Cloud Storage Evidence Vault (Versioned + Retention)
# -----------------------------------------------------------------------------
resource "google_storage_bucket" "evidence_vault" {
  name                        = "${var.project_id}-aegis-evidence-vault-${var.environment}"
  location                    = var.region
  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"

  versioning {
    enabled = true
  }

  encryption {
    default_kms_key_name = google_kms_crypto_key.cmek.id
  }

  depends_on = [google_kms_crypto_key_iam_member.gcs_cmek]
}

# -----------------------------------------------------------------------------
# 4. Cloud SQL PostgreSQL 16 (Regional HA, Private IP, pgvector-ready)
# -----------------------------------------------------------------------------
resource "google_sql_database_instance" "aegis_pg" {
  name                = "aegis-caat-pg-${var.environment}"
  database_version    = "POSTGRES_16"
  region              = var.region
  deletion_protection = true

  settings {
    tier              = "db-custom-2-7680"
    availability_type = "REGIONAL"

    ip_configuration {
      ipv4_enabled = false
      ssl_mode     = "ENCRYPTED_ONLY"
    }

    backup_configuration {
      enabled                        = true
      point_in_time_recovery_enabled = true
      location                       = var.region
    }

    database_flags {
      name  = "log_connections"
      value = "on"
    }
  }
}

resource "google_sql_database" "aegis_db" {
  name     = "aegis_caat"
  instance = google_sql_database_instance.aegis_pg.name
}

# -----------------------------------------------------------------------------
# 5. Event-Driven Pub/Sub Backbone (Docs, Pre-Audit, Telemetry, Dispatch)
# -----------------------------------------------------------------------------
locals {
  pubsub_topics = [
    "aegis-doc-uploaded",
    "aegis-submission-created",
    "aegis-telemetry-ingested",
    "aegis-report-dispatch",
  ]
}

resource "google_pubsub_topic" "events" {
  for_each = toset(local.pubsub_topics)
  name     = "${each.value}-${var.environment}"
}

# -----------------------------------------------------------------------------
# 6. Secret Manager (Zero Secrets in Git or .env)
# -----------------------------------------------------------------------------
resource "google_secret_manager_secret" "teams_webhook" {
  secret_id = "aegis-teams-dispatch-webhook-${var.environment}"

  replication {
    user_managed {
      replicas {
        location = var.region
      }
    }
  }
}

# -----------------------------------------------------------------------------
# 7. Cloud Run v2 Service (FastAPI + React SPA + Google ADK Agents)
# -----------------------------------------------------------------------------
resource "google_cloud_run_v2_service" "aegis_app" {
  name     = "aegis-caat-${var.environment}"
  location = var.region
  ingress  = "INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER"

  template {
    service_account = google_service_account.aegis_api.email

    scaling {
      min_instance_count = 1
      max_instance_count = 10
    }

    containers {
      image = var.container_image

      ports {
        container_port = 8080
      }

      env {
        name  = "GOOGLE_CLOUD_PROJECT"
        value = var.project_id
      }
      env {
        name  = "GOOGLE_CLOUD_LOCATION"
        value = var.region
      }
      env {
        name  = "GOOGLE_GENAI_USE_VERTEXAI"
        value = "true"
      }
      env {
        name  = "AEGIS_FLASH_MODEL"
        value = var.vertex_model
      }
      env {
        name  = "AEGIS_PRO_MODEL"
        value = var.vertex_model
      }

      resources {
        limits = {
          cpu    = "2"
          memory = "2Gi"
        }
      }
    }
  }
}
