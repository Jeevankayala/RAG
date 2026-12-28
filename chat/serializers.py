from rest_framework import serializers


class QuerySerializer(serializers.Serializer):
    """Validates the incoming question from the user."""

    question = serializers.CharField(
        min_length=3,
        max_length=2000,
        error_messages={
            "min_length": "Question must be at least 3 characters.",
            "max_length": "Question cannot exceed 2000 characters.",
            "blank": "Question cannot be blank.",
        },
    )
