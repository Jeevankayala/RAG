from rest_framework import serializers

from .models import Document

ALLOWED_EXTENSIONS = {"pdf", "txt", "docx", "md"}
MAX_FILE_SIZE_MB = 10
MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024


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
        if file.size > MAX_FILE_SIZE_BYTES:
            raise serializers.ValidationError(
                f"File size exceeds the {MAX_FILE_SIZE_MB} MB limit."
            )
        return file


class DocumentSerializer(serializers.ModelSerializer):
    """Read serializer used for list and detail responses."""

    class Meta:
        model = Document
        fields = ["id", "original_filename", "file_type", "status", "uploaded_at"]
