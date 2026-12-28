from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Document
from .serializers import DocumentSerializer, DocumentUploadSerializer
from .services.pipeline import process_document
from .services.pinecone_service import delete_document_vectors


class DocumentUploadView(APIView):
    """
    POST /api/documents/upload/

    Accepts a multipart/form-data file upload. Validates the file type and
    checks that the user hasn't uploaded a file with the same name before.

    In Piece 2 the LangChain processing pipeline (load → chunk → embed →
    Pinecone) will be invoked here before returning the response.
    """

    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = DocumentUploadSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        file = serializer.validated_data["file"]
        original_filename = file.name
        file_type = original_filename.rsplit(".", 1)[-1].lower()

        # ── Duplicate check ────────────────────────────────────────────────────
        if Document.objects.filter(
            user=request.user, original_filename=original_filename
        ).exists():
            return Response(
                {
                    "detail": f"'{original_filename}' has already been uploaded. "
                              "Please delete the existing file before re-uploading."
                },
                status=status.HTTP_409_CONFLICT,
            )

        # ── Create DB record (status=pending until processing completes) ───────
        document = Document.objects.create(
            user=request.user,
            original_filename=original_filename,
            file_type=file_type,
            status=Document.STATUS_PENDING,
        )

        # ── LangChain pipeline: load → chunk → embed → Pinecone ───────────────
        try:
            process_document(file, document)
        except Exception as exc:
            # DB record already deleted by pipeline on failure
            return Response(
                {"detail": f"File processing failed: {exc}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        return Response(
            {
                "message": "File uploaded successfully.",
                "document": DocumentSerializer(document).data,
            },
            status=status.HTTP_201_CREATED,
        )


class DocumentListView(APIView):
    """
    GET /api/documents/

    Returns all documents belonging to the authenticated user.
    """

    permission_classes = [IsAuthenticated]

    def get(self, request):
        documents = Document.objects.filter(user=request.user)
        return Response(
            DocumentSerializer(documents, many=True).data,
            status=status.HTTP_200_OK,
        )


class DocumentDeleteView(APIView):
    """
    DELETE /api/documents/<id>/

    Deletes the document's Pinecone vectors first, then removes the DB record.
    Pinecone is always deleted before the DB row so we never end up with a
    DB record pointing to non-existent vectors (or vice-versa).
    The caller must own the document — returns 404 otherwise.
    """

    permission_classes = [IsAuthenticated]

    def delete(self, request, pk):
        try:
            document = Document.objects.get(pk=pk, user=request.user)
        except Document.DoesNotExist:
            return Response(
                {"detail": "Document not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        filename = document.original_filename

        # ── Step 1: Delete vectors from Pinecone ───────────────────────────────
        # We do this BEFORE touching the DB. If Pinecone fails we abort and
        # return 500 — the DB record stays intact so the user can retry.
        try:
            delete_document_vectors(
                user_id=request.user.id,
                document_id=pk,
            )
        except Exception as exc:
            return Response(
                {"detail": f"Failed to delete vectors from Pinecone: {exc}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        # ── Step 2: Delete the DB record ───────────────────────────────────────
        document.delete()

        return Response(
            {"message": f"'{filename}' and all its vectors have been deleted successfully."},
            status=status.HTTP_200_OK,
        )
