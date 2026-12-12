from django.contrib.auth.models import User
from django.core.management.base import BaseCommand
from rest_framework.authtoken.models import Token

from api.models import FundiProfile, UserProfile


class Command(BaseCommand):
    help = 'Seeds demo JuaFundi accounts and artisan profiles'

    def handle(self, *args, **options):
        demo_accounts = [
            ('wanjiku@gmail.com', 'Wanjiku Mwangi', '0711223344', 'CLIENT', 'Makadara'),
            ('david@juafundi.co.ke', 'David Mwangi', '0722123456', 'FUNDI', 'Makadara'),
            ('grace@juafundi.co.ke', 'Grace Njeri', '0733987654', 'FUNDI', 'Westlands'),
            ('john@juafundi.co.ke', 'John Otieno', '0744112233', 'FUNDI', 'Kasarani'),
            ('admin@juafundi.co.ke', 'JuaFundi Admin', '0700000000', 'ADMIN', 'Starehe'),
        ]

        fundi_data = {
            'david@juafundi.co.ke': ('Plumbing', 'PPR pipe repair, pressure testing and tap replacement.', 500, 'KES 1,500 / job'),
            'grace@juafundi.co.ke': ('Electrical', 'Residential electrical repairs and safe consumer-unit checks.', 650, 'KES 2,000 / job'),
            'john@juafundi.co.ke': ('Welding', 'Gate repairs, hinges and small metal fabrication.', 700, 'KES 2,500 / job'),
        }

        for email, full_name, phone, role, estate in demo_accounts:
            user, created = User.objects.get_or_create(
                username=email,
                defaults={'email': email, 'first_name': full_name},
            )
            user.email = email
            user.first_name = full_name
            user.set_password('password123')
            user.save()

            profile, _ = UserProfile.objects.get_or_create(
                user=user,
                defaults={
                    'full_name': full_name,
                    'phone': phone,
                    'role': role,
                    'estate': estate,
                },
            )
            profile.full_name = full_name
            profile.phone = phone
            profile.role = role
            profile.estate = estate
            profile.save()

            if role == 'FUNDI':
                category, bio, fee, rate = fundi_data[email]
                FundiProfile.objects.update_or_create(
                    user_profile=profile,
                    defaults={
                        'category': category,
                        'bio': bio,
                        'inspection_fee': fee,
                        'service_rate': rate,
                        'is_verified': True,
                        'is_available': True,
                    },
                )

            Token.objects.get_or_create(user=user)

        self.stdout.write(self.style.SUCCESS('Seeded JuaFundi demo accounts.'))
