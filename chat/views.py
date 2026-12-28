from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from documents.models import Document
from .serializers import QuerySerializer
from .services.rag_service import answer_question


class QueryView(APIView):
    """
    POST /api/chat/query/

    Accepts a natural-language question and runs the full RAG pipeline
    against the authenticated user's uploaded documents.

    Guards:
      • User must have at least one document with status='ready'.
        If not, we skip the Pinecone call entirely and return a clear message.

    Request body:
        { "question": "What does the contract say about termination?" }

    Response (200):
        {
            "answer": "The contract states that...",
            "sources": [
                {
                    "file_name": "contract.pdf",
                    "page": 3,          // 1-indexed; null for non-PDF files
                    "excerpt": "...relevant text excerpt..."
                }
            ]
        }
    """

    permission_classes = [IsAuthenticated]

    def post(self, request):
        # ── Validate request body ──────────────────────────────────────────────
        serializer = QuerySerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        question = serializer.validated_data["question"]

        # ── Guard: ensure user has at least one ready document ────────────────
        # Avoids a pointless (and slow) Pinecone round-trip when the user has
        # no indexed content yet.
        has_ready_docs = Document.objects.filter(
            user=request.user,
            status=Document.STATUS_READY,
        ).exists()

        if not has_ready_docs:
            return Response(
                {
                    "answer": (
                        "You haven't uploaded any documents yet, or your documents "
                        "are still being processed. Please upload a file first."
                    ),
                    "sources": [],
                },
                status=status.HTTP_200_OK,
            )

        # ── Run RAG pipeline ───────────────────────────────────────────────────
        try:
            result = answer_question(
                user_id=request.user.id,
                question=question,
            )
        except Exception as exc:
            return Response(
                {"detail": f"Query failed: {exc}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        return Response(result, status=status.HTTP_200_OK)
