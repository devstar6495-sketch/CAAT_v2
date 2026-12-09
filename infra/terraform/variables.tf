variable "project_id" {
  description = "GCP Project ID hosting Aegis CAAT (OFFICIAL-SENSITIVE)"
  type        = string
}

variable "region" {
  description = "UK Sovereign GCP region (strictly europe-west2 London)"
  type        = string
  default     = "europe-west2"

  validation {
    condition     = var.region == "europe-west2"
    error_message = "UK MOD data residency mandates deployment strictly in europe-west2 (London)."
  }
}

variable "environment" {
  description = "Deployment environment label (dev, staging, prod)"
  type        = string
  default     = "prod"
}

variable "container_image" {
  description = "Artifact Registry container URI for the Aegis CAAT Cloud Run service"
  type        = string
  default     = "europe-west2-docker.pkg.dev/PROJECT_ID/aegis-caat/aegis-caat:latest"
}

variable "vertex_model" {
  description = "Vertex AI Gemini model served in europe-west2"
  type        = string
  default     = "gemini-3.5-flash"
}
