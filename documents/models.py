from django.contrib.auth.models import User
from django.db import models


class Document(models.Model):
    STATUS_PENDING = "pending"
    STATUS_PROCESSING = "processing"
    STATUS_READY = "ready"
    STATUS_FAILED = "failed"

    STATUS_CHOICES = [
        (STATUS_PENDING, "Pending"),
        (STATUS_PROCESSING, "Processing"),
        (STATUS_READY, "Ready"),
        (STATUS_FAILED, "Failed"),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="documents")
    original_filename = models.CharField(max_length=255)
    file_type = models.CharField(max_length=10)  # pdf, txt, docx, md
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_PENDING)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        # A user cannot upload two files with the same name
        unique_together = ("user", "original_filename")
        ordering = ["-uploaded_at"]

    def __str__(self):
        return f"{self.user.username} — {self.original_filename} [{self.status}]"
