import random
import string

from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.db import transaction
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status
from rest_framework.authtoken.models import Token

from .models import Booking, FundiProfile, UserProfile


@api_view(['GET'])
def api_root(request):
    return Response({'message': 'JuaFundi API is running!'})


@api_view(['POST'])
def register(request):
    data = request.data
    email = (data.get('email') or '').strip().lower()
    password = data.get('password')
    full_name = (data.get('full_name') or '').strip()

    if not email or not password or not full_name:
        return Response({'error': 'Full name, email and password are required.'}, status=400)
    if User.objects.filter(username=email).exists():
        return Response({'error': 'Email already registered.'}, status=400)

    role = data.get('role') or 'CLIENT'
    if role not in ('CLIENT', 'FUNDI'):
        role = 'CLIENT'

    with transaction.atomic():
        user = User.objects.create_user(
            username=email,
            email=email,
            password=password,
            first_name=full_name,
        )
        profile = UserProfile.objects.create(
            user=user,
            full_name=full_name,
            phone=data.get('phone') or '',
            role=role,
            estate=data.get('estate') or '',
        )
        if role == 'FUNDI':
            FundiProfile.objects.create(
                user_profile=profile,
                category=data.get('category') or 'Plumbing',
                bio=data.get('bio') or 'Skilled local fundi',
                inspection_fee=data.get('inspection_fee') or 500,
                service_rate=data.get('service_rate') or 'KES 1,500 / job',
            )

    return Response(
        {'message': 'Registration successful! You can now log in.'},
        status=status.HTTP_201_CREATED,
    )


@api_view(['POST'])
def login(request):
    email = (request.data.get('email') or '').strip().lower()
    password = request.data.get('password') or ''
    user = authenticate(username=email, password=password)
    if not user:
        return Response({'error': 'Account not found or incorrect password.'}, status=400)

    profile = getattr(user, 'profile', None)
    if not profile:
        return Response({'error': 'Account profile is missing.'}, status=400)

    token, _ = Token.objects.get_or_create(user=user)
    return Response({
        'token': token.key,
        'user': {
            'id': user.id,
            'full_name': profile.full_name,
            'email': user.email,
            'phone': profile.phone,
            'role': profile.role,
            'estate': profile.estate,
        },
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def current_profile(request):
    profile = getattr(request.user, 'profile', None)
    if not profile:
        return Response({'error': 'Account profile is missing.'}, status=400)
    return Response({
        'id': request.user.id,
        'full_name': profile.full_name,
        'email': request.user.email,
        'phone': profile.phone,
        'role': profile.role,
        'estate': profile.estate,
    })


@api_view(['GET'])
def fundis(request):
    estate = request.query_params.get('estate')
    category = request.query_params.get('category')
    queryset = FundiProfile.objects.select_related('user_profile', 'user_profile__user').all()
    if estate:
        queryset = queryset.filter(user_profile__estate=estate)
    if category:
        queryset = queryset.filter(category=category)

    return Response([{
        'id': item.id,
        'user_id': item.user_profile.user_id,
        'full_name': item.user_profile.full_name,
        'phone': item.user_profile.phone,
        'estate': item.user_profile.estate,
        'category': item.category,
        'bio': item.bio,
        'inspection_fee': str(item.inspection_fee).replace('.00', ''),
        'service_rate': item.service_rate,
        'is_verified': item.is_verified,
        'is_available': item.is_available,
    } for item in queryset])


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def create_booking(request):
    if request.method == 'GET':
        return get_bookings(request)

    fundi_id = request.data.get('fundi_id')
    issue_description = request.data.get('issue_description')
    amount = request.data.get('amount')
    try:
        fundi = FundiProfile.objects.select_related('user_profile').get(id=fundi_id)
    except FundiProfile.DoesNotExist:
        return Response({'error': 'Fundi not found.'}, status=404)
    if not issue_description:
        return Response({'error': 'Please describe the issue.'}, status=400)

    mpesa_code = 'SBL' + ''.join(random.choices(string.ascii_uppercase + string.digits, k=7))
    profile = getattr(request.user, 'profile', None)
    if not profile:
        return Response({'error': 'Account profile is missing.'}, status=400)

    Booking.objects.create(
        client=profile,
        fundi=fundi,
        issue_description=issue_description,
        amount=amount or fundi.inspection_fee,
        mpesa_code=mpesa_code,
    )
    return Response({
        'message': 'M-Pesa payment received & booking confirmed!',
        'mpesa_code': mpesa_code,
    }, status=201)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def bookings(request):
    return get_bookings(request)


def get_bookings(request):
    profile = getattr(request.user, 'profile', None)
    if not profile:
        return Response({'error': 'Account profile is missing.'}, status=400)

    queryset = Booking.objects.select_related(
        'client', 'fundi', 'fundi__user_profile',
    ).order_by('-created_at')
    if profile.role == 'CLIENT':
        queryset = queryset.filter(client=profile)
    elif profile.role == 'FUNDI':
        queryset = queryset.filter(fundi__user_profile=profile)

    return Response([{
        'id': booking.id,
        'client_name': booking.client.full_name,
        'client_phone': booking.client.phone,
        'client_estate': booking.client.estate,
        'fundi_name': booking.fundi.user_profile.full_name,
        'category': booking.fundi.category,
        'issue_description': booking.issue_description,
        'amount': str(booking.amount).replace('.00', ''),
        'mpesa_code': booking.mpesa_code,
        'created_at': booking.created_at.isoformat(),
    } for booking in queryset])


@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def verify_fundi(request, fundi_id):
    profile = getattr(request.user, 'profile', None)
    if not profile or profile.role != 'ADMIN':
        return Response({'error': 'Admins only.'}, status=403)
    try:
        fundi = FundiProfile.objects.get(id=fundi_id)
    except FundiProfile.DoesNotExist:
        return Response({'error': 'Fundi not found.'}, status=404)
    fundi.is_verified = True
    fundi.save(update_fields=['is_verified'])
    return Response({'message': 'Fundi verified!'})


@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def toggle_availability(request):
    profile = getattr(request.user, 'profile', None)
    if not profile or profile.role != 'FUNDI':
        return Response({'error': 'Fundis only.'}, status=403)
    try:
        fundi = profile.fundi_profile
    except FundiProfile.DoesNotExist:
        return Response({'error': 'Fundi profile not found.'}, status=404)
    fundi.is_available = not fundi.is_available
    fundi.save(update_fields=['is_available'])
    return Response({
        'message': 'Availability updated!',
        'is_available': fundi.is_available,
    })


@api_view(['POST'])
def ask_fundi(request):
    category = request.data.get('category')
    question = (request.data.get('question') or '').lower()
    if not question:
        return Response({'error': 'Please enter a question.'}, status=400)

    if category == 'Plumbing':
        if 'drip' in question or 'tap' in question or 'leak' in question:
            advice = '1. DIY Check: A dripping tap is usually a worn washer. Shut off the main valve, remove the tap head, and replace the washer.\n2. Hardware Shopping List: Rubber tap washers (KES 50), PTFE tape (KES 80), adjustable spanner (KES 450).\n3. Next Step: If a pipe joint behind the wall leaks, book a verified JuaFundi plumber.'
        elif 'block' in question or 'drain' in question or 'clog' in question:
            advice = '1. DIY Check: Pour a kettle of hot water mixed with baking soda and vinegar down the drain, then use a plunger.\n2. Hardware Shopping List: Heavy-duty plunger (KES 350), drain cleaner granules (KES 250), PVC trap washer (KES 100).\n3. Next Step: If wastewater backs up into the floor trap, book a JuaFundi plumber.'
        else:
            advice = '1. DIY Check: Check that the rooftop tank valve is open and inspect visible PPR joints for moisture. Do not force rusted pipes.\n2. Hardware Shopping List: PPR fittings (KES 120), PTFE tape (KES 80), PVC solvent cement (KES 250).\n3. Next Step: Book a verified JuaFundi plumber for pressure testing.'
    elif category == 'Electrical':
        advice = '1. DIY Check: SAFETY FIRST - Never touch exposed live wires. Check the consumer unit and confirm the meter has units.\n2. Hardware Shopping List: 13A socket or switch (KES 350-500), insulation tape (KES 100), phase tester (KES 150).\n3. Next Step: Electrical faults carry fire and shock risks - book a verified JuaFundi electrician.'
    elif category == 'Painting':
        advice = '1. DIY Check: Wipe small scuffs with damp soapy water. Scrape and fill hairline cracks before repainting.\n2. Hardware Shopping List: 4L vinyl paint (KES 2,200), sandpaper P120 (KES 60), masking tape (KES 150), roller or brush (KES 400).\n3. Next Step: For damp walls or peeling ceilings, book a verified JuaFundi painter.'
    elif category == 'Welding':
        advice = '1. DIY Check: Lubricate stiff hinges or padlocks with penetrating oil. Structural cracks require welding.\n2. Hardware Shopping List: Heavy-duty hinges (KES 600), anti-rust primer (KES 450), welding rods (KES 300).\n3. Next Step: Book a verified JuaFundi welder for on-site reinforcement.'
    else:
        advice = '1. DIY Check: Tighten loose cabinet screws or apply wood glue to small splinters.\n2. Hardware Shopping List: Cabinet hinges (KES 250/pair), wood glue (KES 200), wood screws (KES 100).\n3. Next Step: For misaligned doors or locks, book a verified JuaFundi carpenter.'

    return Response({'advice': advice})
