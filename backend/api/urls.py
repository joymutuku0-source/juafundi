from django.urls import path

from . import views

urlpatterns = [
    path('', views.api_root),
    path('api/auth/register', views.register),
    path('api/auth/login', views.login),
    path('api/auth/me', views.current_profile),
    path('api/fundis', views.fundis),
    path('api/bookings', views.create_booking),
    path('api/admin/verify/<int:fundi_id>', views.verify_fundi),
    path('api/fundis/availability', views.toggle_availability),
    path('api/ai/ask-fundi', views.ask_fundi),
]
