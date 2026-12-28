from django.urls import path

from .views import DocumentDeleteView, DocumentListView, DocumentUploadView

urlpatterns = [
    path("upload/", DocumentUploadView.as_view(), name="document-upload"),
    path("", DocumentListView.as_view(), name="document-list"),
    path("<int:pk>/", DocumentDeleteView.as_view(), name="document-delete"),
]
