from django.db import models
from django.contrib.auth.models import User


class UserProfile(models.Model):
    ROLE_CLIENT = 'CLIENT'
    ROLE_FUNDI = 'FUNDI'
    ROLE_ADMIN = 'ADMIN'
    ROLE_CHOICES = [
        (ROLE_CLIENT, 'Client'),
        (ROLE_FUNDI, 'Fundi'),
        (ROLE_ADMIN, 'Admin'),
    ]

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    full_name = models.CharField(max_length=150)
    phone = models.CharField(max_length=30, blank=True)
    role = models.CharField(max_length=10, choices=ROLE_CHOICES, default=ROLE_CLIENT)
    estate = models.CharField(max_length=100, blank=True)

    def __str__(self):
        return self.full_name


class FundiProfile(models.Model):
    user_profile = models.OneToOneField(
        UserProfile,
        on_delete=models.CASCADE,
        related_name='fundi_profile',
    )
    category = models.CharField(max_length=100, default='Plumbing')
    bio = models.TextField(blank=True)
    inspection_fee = models.DecimalField(max_digits=10, decimal_places=2, default=500)
    service_rate = models.CharField(max_length=150, default='KES 1,500 / job')
    is_verified = models.BooleanField(default=False)
    is_available = models.BooleanField(default=True)

    def __str__(self):
        return f"{self.user_profile.full_name} - {self.category}"


class Booking(models.Model):
    client = models.ForeignKey(UserProfile, on_delete=models.CASCADE, related_name='bookings')
    fundi = models.ForeignKey(FundiProfile, on_delete=models.CASCADE, related_name='bookings')
    issue_description = models.TextField()
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    mpesa_code = models.CharField(max_length=30)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.mpesa_code} - {self.fundi}"
