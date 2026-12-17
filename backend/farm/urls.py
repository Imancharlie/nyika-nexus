from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views
from .places import PlaceSearchView
from .advisor import (
    AdvisorMessageView,
    AdvisorResetView,
    AdvisorSessionListView,
    AdvisorSessionOpenView,
    AdvisorSessionView,
)

router = DefaultRouter(trailing_slash=True)
router.register("packages", views.ServicePackageViewSet, basename="package")
router.register("service-requests", views.ServiceRequestViewSet, basename="service-request")
router.register("farms", views.FarmViewSet, basename="farm")
router.register("reports", views.ReportViewSet, basename="report")
router.register("spray-products", views.SprayProductViewSet, basename="spray-product")
router.register("campaigns", views.CampaignViewSet, basename="campaign")
router.register("trip-interests", views.TripInterestViewSet, basename="trip-interest")
router.register("experts", views.ExpertViewSet, basename="expert")
router.register("consultations", views.ConsultationViewSet, basename="consultation")
router.register("learning/categories", views.LearningCategoryViewSet, basename="learning-category")
router.register("learning/articles", views.ArticleViewSet, basename="article")
router.register("loans", views.LoanViewSet, basename="loan")
router.register("notifications", views.NotificationViewSet, basename="notification")

urlpatterns = [
    path("places/", PlaceSearchView.as_view()),
    path("advisor/", AdvisorSessionView.as_view()),
    path("advisor/messages/", AdvisorMessageView.as_view()),
    path("advisor/reset/", AdvisorResetView.as_view()),
    path("advisor/sessions/", AdvisorSessionListView.as_view()),
    path("advisor/sessions/<int:pk>/", AdvisorSessionOpenView.as_view()),
] + router.urls
