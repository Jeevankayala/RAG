from rest_framework import serializers

from .models import Document

ALLOWED_EXTENSIONS = {"pdf", "txt", "docx", "md"}


class DocumentUploadSerializer(serializers.Serializer):
    """Validates an incoming file upload before we touch the DB."""

    file = serializers.FileField()

    def validate_file(self, file):
        ext = file.name.rsplit(".", 1)[-1].lower() if "." in file.name else ""
        if ext not in ALLOWED_EXTENSIONS:
            raise serializers.ValidationError(
                f"Unsupported file type '.{ext}'. "
                f"Allowed types: {', '.join(sorted(ALLOWED_EXTENSIONS))}."
            )
        return file


class DocumentSerializer(serializers.ModelSerializer):
    """Read serializer used for list and detail responses."""

    class Meta:
        model = Document
        fields = ["id", "original_filename", "file_type", "status", "uploaded_at"]
