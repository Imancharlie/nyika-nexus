from django.urls import path

from farm.site import SiteView

from . import views

urlpatterns = [
    path("config/", views.PublicConfigView.as_view()),
    path("site/", SiteView.as_view()),
    path("payments/webhook/", views.SnippeWebhookView.as_view()),
    path("push/subscribe/", views.PushSubscribeView.as_view()),
    path("push/test/", views.PushTestView.as_view()),
]
