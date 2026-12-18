from django.urls import path

from .views import analyze_route, get_facilities, health

urlpatterns = [
    path('health/', health, name='health'),
    path('routes/analyze/', analyze_route, name='route-analysis'),
    path('facilities/', get_facilities, name='facilities'),
]
