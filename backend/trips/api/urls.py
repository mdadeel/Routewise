"""URL routing for /api/* endpoints."""
from django.urls import path

from .views import geocode_view, health_view, heatmap_view, plan_view

urlpatterns = [
    path("health", health_view, name="api-health"),
    path("geocode", geocode_view, name="api-geocode"),
    path("plan", plan_view, name="api-plan"),
    path("heatmap", heatmap_view, name="api-heatmap"),
]
