from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views
from .contact import ContactView

router = DefaultRouter()
router.register("support/tickets", views.TicketViewSet, basename="ticket")

urlpatterns = [path("contact/", ContactView.as_view())] + router.urls
