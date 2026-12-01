import json
import stripe
import secrets
import string
import os
import re
from django.utils import timezone
from rest_framework.response import Response
from rest_framework import status
from core.models import StripeTransaction
from core.models import Merchant
from django.conf import settings
from django.utils import timezone
from datetime import datetime, timedelta
from django.shortcuts import get_object_or_404
from django.http import JsonResponse, HttpResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from django.contrib.auth import authenticate, login, logout, update_session_auth_hash
from django.contrib.auth.decorators import login_required
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.mail import send_mail
from django.db.models import Q
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.authtoken.models import Token
from rest_framework.response import Response
from rest_framework import status
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.platypus import Table, TableStyle
from io import BytesIO
from datetime import timedelta
from core.models import (
    User, Schedule, Ticket, 
    Payment, RefundRequest,
    Bus, Route,Notification,IDVerification,FraudAttempt,
)
# At the top of views.py, add:
from .ocr_utils import extract_text_from_image, find_fan_fin_numbers_in_text, detect_document_type, extract_personal_info, validate_ethiopian_national_id_with_ocr, extract_ethiopian_id_info
# Initialize Stripe
stripe.api_key = settings.STRIPE_SECRET_KEY

# ==================== AUTHENTICATION VIEWS ====================

@csrf_exempt
@require_http_methods(["POST"])
def customer_register(request):
    """Customer registration"""
    try:
        # STEP 1: Parse the incoming JSON data
        data = json.loads(request.body)
        
        # STEP 2: Extract all form fields including username
        email = data.get('email')
        password = data.get('password')
        full_name = data.get('fullName', '')
        phone = data.get('phone', '')
        username = data.get('username', '')  # ADDED: Get username from form
        
        # STEP 3: Validation 1 - Check required fields
        if not email or not password or not username:  # ADDED: Check username
            return JsonResponse({
                'success': False,
                'message': 'Email, username and password are required'
            }, status=400)
        
        # STEP 4: Validation 2 - Email format
        import re
        email_regex = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
        if not re.match(email_regex, email):
            return JsonResponse({
                'success': False,
                'message': 'Invalid email format'
            }, status=400)
        
        # STEP 5: Validation 3 - Check if email already exists
        existing_user = User.objects.filter(email=email).first()
        
        if existing_user:
            print(f"🔍 DEBUG: Existing user - Email: {existing_user.email}, User Type: {existing_user.user_type}")
            
            if existing_user.user_type in ['staff', 'admin']:
                return JsonResponse({
                    'success': False,
                    'message': 'This email belongs to a staff/admin account. Staff members already have accounts.'
                }, status=400)
            else:
                print(f"🔍 DEBUG: Customer account - Email already registered")
                return JsonResponse({
                    'success': False,
                    'message': 'Email already registered.'
                }, status=400)
        
        # STEP 6: Validation 4 - Check if username already exists
        if User.objects.filter(username=username).exists():
            return JsonResponse({
                'success': False,
                'message': 'Username already taken. Please choose another.'
            }, status=400)
        
        # STEP 7: Validation 5 - Username format (match frontend rules)
        # Frontend says: 3-9 characters, letters and numbers, must start with letter
        if len(username) < 3 or len(username) > 9:
            return JsonResponse({
                'success': False,
                'message': 'Username must be between 3 and 9 characters'
            }, status=400)
        
        # Check if username starts with a letter
        if not re.match(r'^[a-zA-Z]', username):
            return JsonResponse({
                'success': False,
                'message': 'Username must start with a letter'
            }, status=400)
        
        # Check if username contains only letters and numbers
        if not re.match(r'^[a-zA-Z0-9]+$', username):
            return JsonResponse({
                'success': False,
                'message': 'Username can only contain letters and numbers'
            }, status=400)
        
        # STEP 8: Validation 6 - Full name validation
        if full_name:
            # Check if contains only letters and spaces
            if not re.match(r'^[A-Za-z\s\'\-\/ሀ-ፚ]+$', full_name):
                return JsonResponse({
                    'success': False,
                    'message': 'Full name can only contain letters, spaces, apostrophes, and hyphens'
                }, status=400)

            # Check length (max 16 characters)
            if len(full_name) > 16:
                return JsonResponse({
                    'success': False,
                    'message': 'Full name cannot exceed 16 characters'
                }, status=400)
        
        # STEP 9: Validation 7 - Strong password
        if len(password) < 8:
            return JsonResponse({
                'success': False,
                'message': 'Password must be at least 8 characters long'
            }, status=400)
        
        if not re.search(r'[A-Z]', password):  # At least one uppercase
            return JsonResponse({
                'success': False,
                'message': 'Password must contain at least one uppercase letter'
            }, status=400)
        
        if not re.search(r'[a-z]', password):  # At least one lowercase
            return JsonResponse({
                'success': False,
                'message': 'Password must contain at least one lowercase letter'
            }, status=400)
        
        if not re.search(r'\d', password):  # At least one number
            return JsonResponse({
                'success': False,
                'message': 'Password must contain at least one number'
            }, status=400)
        
        # STEP 10: Validation 8 - Special character (optional but matches frontend)
        if not re.search(r'[!@#$%^&*(),.?":{}|<>]', password):
            return JsonResponse({
                'success': False,
                'message': 'Password must contain at least one special character'
            }, status=400)
        
        # STEP 11: Split full_name into first and last names
        name_parts = full_name.split(' ', 1)
        first_name = name_parts[0] if len(name_parts) > 0 else ''
        last_name = name_parts[1] if len(name_parts) > 1 else ''
        
        # STEP 12: Create user with the provided username
        user = User.objects.create_user(
            username=username,  # Use the username from form data
            email=email,
            password=password,
            first_name=first_name,
            last_name=last_name,
            phone=phone,
            user_type='customer'
        )
        
        # STEP 13: Generate OTP
        import secrets
        import string
        from django.utils import timezone
        
        otp = ''.join(secrets.choice(string.digits) for _ in range(6))
        user.otp = otp
        user.otp_created_at = timezone.now()
        user.save()
        
        # STEP 14: Send OTP email
        try:
            from django.core.mail import send_mail
            from django.conf import settings
            
            send_mail(
                'GoldenBus - Verify Your Email',
                f'Your verification code is: {otp}\nThis code will expire in 10 minutes.',
                settings.DEFAULT_FROM_EMAIL,
                [email],
                fail_silently=False,
            )
        except Exception as e:
            print(f"Email sending failed: {e}")
        
        # STEP 15: Return success response
        return JsonResponse({
            'success': True,
            'message': 'Registration successful. Please verify your email.',
            'user_id': user.id,
            'email': user.email,
            'username': username  # Return the actual username
        })
        
    except Exception as e:
        import traceback
        print(f"Registration error: {str(e)}")
        print(traceback.format_exc())
        return JsonResponse({
            'success': False,
            'message': 'An error occurred during registration. Please try again.'
        }, status=500)

def _serialize_auth_user(user):
    """Serialize user profile with role and permission flags."""
    is_admin = bool(user.is_superuser or getattr(user, 'user_type', None) == 'admin')
    is_staff_role = bool(is_admin or getattr(user, 'user_type', None) == 'staff' or user.is_staff)
    full_name = f"{user.first_name} {user.last_name}".strip() or user.username
    return {
        'id': user.id,
        'email': user.email,
        'first_name': user.first_name,
        'last_name': user.last_name,
        'fullName': full_name,
        'phone': user.phone,
        'address': user.address,
        'username': user.username,
        'user_type': user.user_type,
        'is_active': user.is_active,
        'is_staff': user.is_staff,
        'is_superuser': user.is_superuser,
        'permissions': {
            'can_access_staff_dashboard': bool(user.is_active and is_staff_role),
            'can_access_admin_panel': bool(user.is_active and is_admin),
            'can_manage_staff': bool(user.is_active and is_admin),
            'can_manage_superusers': bool(user.is_active and user.is_superuser),
            'can_review_appeals': bool(user.is_active and is_admin),
        },
    }


def _is_admin_user(user):
    return bool(
        user
        and user.is_authenticated
        and user.is_active
        and (user.is_superuser or getattr(user, 'user_type', None) == 'admin')
    )


def _is_staff_user(user):
    return bool(
        user
        and user.is_authenticated
        and user.is_active
        and (
            user.is_superuser
            or getattr(user, 'user_type', None) in ('staff', 'admin')
            or user.is_staff
        )
    )


@csrf_exempt
@require_http_methods(["POST"])
def customer_login(request):
    """Authenticate customer, staff, or admin user via email/username and password."""
    try:
        data = json.loads(request.body or "{}")
        email = (data.get('email') or '').strip()
        username_input = (data.get('username') or '').strip()
        password = data.get('password') or ''

        if (not email and not username_input) or not password:
            return JsonResponse({
                'success': False,
                'message': 'Email and password are required'
            }, status=400)

        user_record = None
        if email:
            user_record = User.objects.filter(email__iexact=email).order_by('id').first()
        if user_record is None and username_input:
            user_record = User.objects.filter(
                Q(username__iexact=username_input) | Q(email__iexact=username_input)
            ).order_by('id').first()

        if user_record is None:
            return JsonResponse({
                'success': False,
                'message': 'Email not found'
            }, status=401)

        if not user_record.check_password(password):
            return JsonResponse({
                'success': False,
                'message': 'Invalid password'
            }, status=401)

        if not user_record.is_active:
            return JsonResponse({
                'success': False,
                'message': 'Account is deactivated. Please contact an administrator.'
            }, status=403)

        user = authenticate(request, username=user_record.username, password=password)
        if user is None:
            return JsonResponse({
                'success': False,
                'message': 'Authentication failed'
            }, status=401)

        login(request, user)
        token, _ = Token.objects.get_or_create(user=user)
        return JsonResponse({
            'success': True,
            'message': 'Login successful',
            'token': token.key,
            'user': _serialize_auth_user(user),
        })

    except json.JSONDecodeError:
        return JsonResponse({
            'success': False,
            'message': 'Invalid JSON payload'
        }, status=400)
    except Exception as e:
        return JsonResponse({
            'success': False,
            'message': str(e)
        }, status=500)

@csrf_exempt
@require_http_methods(["POST"])
def send_otp(request):
    """Send OTP and store it in database"""
    try:
        data = json.loads(request.body or "{}")
        email = (data.get('email') or '').strip()

        if not email:
            return JsonResponse({
                'success': False,
                'message': 'Email is required'
            }, status=400)

        user = User.objects.filter(email__iexact=email).order_by('id').first()
        if user is None:
            return JsonResponse({
                'success': False,
                'message': 'User not found'
            }, status=404)

        # Check daily limit (2 per day)
        today = timezone.now().date()
        if user.otp_last_request_date != today:
            user.otp_attempts_today = 0
            user.otp_last_request_date = today
            user.save()

        if user.otp_attempts_today >= 2:
            return JsonResponse({
                'success': False,
                'message': 'Maximum OTP requests (2) reached for today. Try again tomorrow.'
            }, status=400)

        otp = ''.join(secrets.choice(string.digits) for _ in range(6))

        user.otp = otp
        user.otp_created_at = timezone.now()
        user.otp_attempts_today += 1
        user.save()

        try:
            send_mail(
                'GoldenBus - Password Reset OTP',
                f'Your password reset OTP is: {otp}\nThis code will expire in 5 minutes.',
                settings.DEFAULT_FROM_EMAIL,
                [user.email],
                fail_silently=False,
            )
        except Exception as e:
            return JsonResponse({
                'success': False,
                'message': f'Failed to send email: {str(e)}'
            }, status=500)

        return JsonResponse({
            'success': True,
            'message': 'OTP sent to your email!',
            'attempts_used': user.otp_attempts_today,
            'attempts_left': 2 - user.otp_attempts_today
        })

    except Exception as e:
        return JsonResponse({
            'success': False,
            'message': str(e)
        }, status=500)
                 
@csrf_exempt
@require_http_methods(["POST"])
def reset_password(request):
    """Reset password with OTP from database"""
    try:
        data = json.loads(request.body or "{}")
        email = (data.get('email') or '').strip()
        otp = (data.get('otp') or '').strip()
        new_password = data.get('new_password') or ''

        if not email or not otp or not new_password:
            return JsonResponse({
                'success': False,
                'message': 'Email, OTP and new password are required'
            }, status=400)

        user = User.objects.filter(email__iexact=email).order_by('id').first()
        if user is None:
            return JsonResponse({
                'success': False,
                'message': 'User not found'
            }, status=404)

        if not user.otp:
            return JsonResponse({
                'success': False,
                'message': 'No OTP requested or OTP expired. Please request a new OTP.'
            }, status=400)

        if user.otp != otp:
            return JsonResponse({
                'success': False,
                'message': 'Invalid OTP'
            }, status=400)

        if user.otp_created_at:
            expiry_time = user.otp_created_at + timedelta(minutes=5)
            if timezone.now() > expiry_time:
                user.otp = None
                user.otp_created_at = None
                user.save()
                return JsonResponse({
                    'success': False,
                    'message': 'OTP has expired. Please request a new one.'
                }, status=400)

        try:
            validate_password(new_password, user=user)
        except ValidationError as exc:
            return JsonResponse({
                'success': False,
                'message': ' '.join(exc.messages)
            }, status=400)

        user.set_password(new_password)
        user.otp = None
        user.otp_created_at = None
        user.save()
        Token.objects.filter(user=user).delete()

        return JsonResponse({
            'success': True,
            'message': 'Password reset successful! You can now login with your new password.'
        })

    except Exception as e:
        return JsonResponse({
            'success': False,
            'message': f'Server error: {str(e)}'
        }, status=500)


@csrf_exempt
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def auth_me(request):
    """Verify current token/session and return authenticated user + permissions."""
    if not request.user.is_active:
        return Response({
            'success': False,
            'message': 'Account is deactivated'
        }, status=status.HTTP_403_FORBIDDEN)
    return Response({
        'success': True,
        'user': _serialize_auth_user(request.user),
    })


@csrf_exempt
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def change_password(request):
    """Change password for authenticated user and rotate auth token."""
    user = request.user
    current_password = request.data.get('current_password') or ''
    new_password = request.data.get('new_password') or ''

    if not current_password or not new_password:
        return Response({
            'success': False,
            'message': 'Current password and new password are required'
        }, status=status.HTTP_400_BAD_REQUEST)

    if not user.check_password(current_password):
        return Response({
            'success': False,
            'message': 'Current password is incorrect'
        }, status=status.HTTP_400_BAD_REQUEST)

    try:
        validate_password(new_password, user=user)
    except ValidationError as exc:
        return Response({
            'success': False,
            'message': ' '.join(exc.messages)
        }, status=status.HTTP_400_BAD_REQUEST)

    user.set_password(new_password)
    user.save()
    update_session_auth_hash(request, user)

    Token.objects.filter(user=user).delete()
    new_token = Token.objects.create(user=user)

    return Response({
        'success': True,
        'message': 'Password updated successfully',
        'token': new_token.key,
    })


@csrf_exempt
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def update_name(request):
    """Update user's name"""
    try:
        user = request.user
        data = request.data

        full_name = (data.get('fullName') or data.get('full_name') or '').strip()
        first_name = data.get('first_name')
        last_name = data.get('last_name')

        if full_name:
            parts = full_name.split(' ', 1)
            user.first_name = parts[0]
            user.last_name = parts[1] if len(parts) > 1 else ''
        else:
            if first_name is not None:
                user.first_name = str(first_name).strip()
            if last_name is not None:
                user.last_name = str(last_name).strip()

        user.save()

        return Response({
            'success': True,
            'message': 'Name updated successfully',
            'user': _serialize_auth_user(user)
        })

    except Exception as e:
        return Response({
            'success': False,
            'message': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

# ==================== SCHEDULE VIEWS ====================
@csrf_exempt
@require_http_methods(["GET"])
def schedule_list(request):
    """Get list of published schedules with filtering"""
    try:
        # Get query parameters
        published = request.GET.get('published')
        departure = request.GET.get('departure')
        destination = request.GET.get('destination')
        show_past = request.GET.get('show_past', 'false')  # NEW: control past schedules
        
        print(f"🔍 API CALL: published={published}, departure={departure}, destination={destination}, show_past={show_past}")
        
        # Start with all schedules
        schedules = Schedule.objects.all()
        
        # Filter by published status
        if published == 'true':
            schedules = schedules.filter(is_published=True)
            print(f"🔍 Filtered by published: {schedules.count()} schedules")
        
        # Filter by departure city
        if departure:
            schedules = schedules.filter(route__departure__icontains=departure)
            print(f"🔍 Filtered by departure '{departure}': {schedules.count()} schedules")
        
        # Filter by destination city
        if destination:
            schedules = schedules.filter(route__destination__icontains=destination)
            print(f"🔍 Filtered by destination '{destination}': {schedules.count()} schedules")
        
        # Only filter out past schedules if show_past is false
        if show_past != 'true':
            schedules = schedules.filter(departure_time__gte=timezone.now())
            print(f"🔍 Filtered out past schedules: {schedules.count()} remain")
        
        print(f"🔍 Final query count: {schedules.count()}")
        
        # Serialize the data
        schedule_data = []
        for schedule in schedules:
            try:
                schedule_data.append({
                    'id': schedule.id,
                    'bus': {
                        'id': schedule.bus.id,
                        'plate_number': schedule.bus.plate_number,
                        'bus_type': schedule.bus.bus_type,
                        'capacity': schedule.bus.capacity
                    },
                    'route': {
                        'id': schedule.route.id if schedule.route else None,
                        'departure': schedule.route.departure if schedule.route else '',
                        'destination': schedule.route.destination if schedule.route else '',
                        'distance_km': schedule.route.distance_km if schedule.route else 0
                    },
                    'departure_time': schedule.departure_time.isoformat() if schedule.departure_time else None,
                    'arrival_time': schedule.arrival_time.isoformat() if schedule.arrival_time else None,
                    'price': float(schedule.price) if schedule.price else 0.0,
                    'available_seats': schedule.available_seats,
                    'is_published': schedule.is_published,
                    'published_at': schedule.published_at.isoformat() if schedule.published_at else None,
                    'is_holiday_period': schedule.is_holiday_period
                })
            except Exception as e:
                print(f"🔍 Error serializing schedule {schedule.id}: {str(e)}")
                continue
        
        print(f"🔍 Returning {len(schedule_data)} schedules")
        
        return JsonResponse({
            'success': True,
            'schedules': schedule_data,
            'count': len(schedule_data)
        })
        
    except Exception as e:
        print(f"🔍 ERROR in schedule_list: {str(e)}")
        import traceback
        traceback.print_exc()
        
        return JsonResponse({
            'success': False,
            'message': str(e),
            'error_details': traceback.format_exc() if settings.DEBUG else None
        }, status=500)
# ==================== SCHEDULE DETAIL VIEW ====================
@csrf_exempt
@require_http_methods(["GET"])
def schedule_detail(request, pk):
    """Get schedule details for booking page"""
    try:
        print(f"🔍 SCHEDULE_DETAIL: Request for schedule ID: {pk}")
        print(f"🔍 SCHEDULE_DETAIL: Request method: {request.method}")
        print(f"🔍 SCHEDULE_DETAIL: Request headers: {dict(request.headers)}")
        
        schedule = get_object_or_404(Schedule, pk=pk)
        print(f"🔍 SCHEDULE_DETAIL: Found schedule: {schedule}")
        print(f"🔍 SCHEDULE_DETAIL: Route: {schedule.route}")
        print(f"🔍 SCHEDULE_DETAIL: Bus: {schedule.bus}")
        
        # Get booked seats
        booked_seats = Ticket.objects.filter(
            schedule=schedule,
            is_seat_available=False 
        ).values_list('seat_number', flat=True)
        
        print(f"🔍 SCHEDULE_DETAIL: Booked seats count: {len(booked_seats)}")
        
        # Correct data structure
        schedule_data = {
            'id': schedule.id,
            'route': {
                'from': schedule.route.departure,
                'to': schedule.route.destination,
                'distance_km': schedule.route.distance_km,
            },
            'departure_time': schedule.departure_time.isoformat() if schedule.departure_time else None,
            'arrival_time': schedule.arrival_time.isoformat() if schedule.arrival_time else None,
            'bus': {
                'id': schedule.bus.id,
                'plate_number': schedule.bus.plate_number,
                'bus_type': schedule.bus.bus_type,
                'capacity': schedule.bus.capacity,
            },
            'price': float(schedule.price) if schedule.price else 0.0,
            'available_seats': schedule.available_seats,
            'booked_seats': list(booked_seats),
            'is_published': schedule.is_published,
            'is_holiday_period': schedule.is_holiday_period
        }
        
        print(f"🔍 SCHEDULE_DETAIL: Sending response for schedule {pk}")
        
        return JsonResponse({
            'success': True,
            'schedule': schedule_data
        })
        
    except Exception as e:
        print(f"🔍 SCHEDULE_DETAIL ERROR: {str(e)}")
        import traceback
        traceback.print_exc()
        
        return JsonResponse({
            'success': False,
            'message': str(e),
            'traceback': traceback.format_exc()
        }, status=500)

@csrf_exempt
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_user_ticket_count(request, schedule_id):
    """Get how many tickets the user has for a specific schedule"""
    try:
        schedule = get_object_or_404(Schedule, pk=schedule_id)
        
        # Count tickets for this user on this schedule
        ticket_count = Ticket.objects.filter(
            customer=request.user,
            schedule=schedule,
            is_seat_available=False  # Active tickets
        ).count()
        
        return Response({
            'success': True,
            'user_tickets_count': ticket_count,
            'schedule_id': schedule_id,
            'message': f'User has {ticket_count} ticket(s) for this schedule'
        })
        
    except Exception as e:
        return Response({
            'success': False,
            'message': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)     

# ==================== SEAT VIEWS ====================
@csrf_exempt
@require_http_methods(["GET"])
def occupied_seats(request, schedule_id):
    """Get occupied seats for a schedule"""
    try:
        schedule = get_object_or_404(Schedule, pk=schedule_id)
        
        occupied_seats = Ticket.objects.filter(
            booking__schedule=schedule,
            booking__status__in=['confirmed', 'pending']
        ).values('seat_number', 'seat_display')
        
        seats_list = list(occupied_seats)
        
        return JsonResponse({
            'success': True,
            'occupied_seats': seats_list,
            'count': len(seats_list)
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'message': str(e)
        }, status=500)

@csrf_exempt
@require_http_methods(["GET"])
def schedule_seats(request, schedule_id):
    """Get all seats for a schedule with booking status (without Seat model)"""
    try:
        schedule = get_object_or_404(Schedule, pk=schedule_id)
        
        # Get bus capacity
        bus_capacity = schedule.bus.capacity
        
        # Get booked seats from tickets
        booked_seats = Ticket.objects.filter(
            schedule=schedule,
            is_seat_available=False   # Only count active tickets
        ).values_list('seat_number', flat=True)
        
        # Generate seat data dynamically based on bus capacity
        seats_data = []
        for seat_num in range(1, bus_capacity + 1):
            # Convert seat number to display format (e.g., 1 -> "1A", 2 -> "1B", etc.)
            row = (seat_num - 1) // 4 + 1
            letter = chr(65 + ((seat_num - 1) % 4))  # A, B, C, D
            seat_display = f"{row}{letter}"
            
            is_booked = str(seat_num) in [str(s) for s in booked_seats]
            
            # Determine seat type based on position
            if (seat_num - 1) % 4 == 0 or (seat_num - 1) % 4 == 3:
                seat_type = 'window'
            elif (seat_num - 1) % 4 == 1 or (seat_num - 1) % 4 == 2:
                seat_type = 'aisle'
            else:
                seat_type = 'regular'
            
            seats_data.append({
                'seat_number': seat_num,
                'seat_display': seat_display,
                'type': seat_type,
                'price': float(schedule.price),  # Use schedule price
                'is_booked': is_booked,
                'is_premium': seat_type in ['premium', 'business']
            })
        
        # Calculate available seats
        available_seats = bus_capacity - len(booked_seats)
        
        return JsonResponse({
            'success': True,
            'seats': seats_data,
            'bus_capacity': bus_capacity,
            'available_seats': available_seats
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'message': str(e)
        }, status=500)

# ==================== BOOKING VIEWS ====================
@csrf_exempt
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_booking(request):
    """Create a new booking"""
    try:
        data = request.data
        schedule_id = data.get('schedule_id')
        seats = data.get('seats', [])
        passenger_details = data.get('passenger_details', [])
        
        if not schedule_id or not seats:
            return Response({
                'success': False,
                'message': 'Schedule ID and seats are required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Get schedule
        schedule = get_object_or_404(Schedule, pk=schedule_id)
        
        # Check seat availability
        for seat_num in seats:
            if Ticket.objects.filter(
                schedule=schedule,
                seat_number=seat_num,
                is_seat_available=False  # Check for active tickets
            ).exists():
                return Response({
                    'success': False,
                    'message': f'Seat {seat_num} is already booked'
                }, status=status.HTTP_400_BAD_REQUEST)
        
        # Generate booking code
        import random
        booking_code = 'GB' + ''.join(random.choices(string.ascii_uppercase + string.digits, k=8))
        
        # Calculate total amount (simplified - schedule price per seat)
        total_amount = float(schedule.price) * len(seats)
        
        # Create tickets directly (since you don't have Booking model)
        tickets = []
        for i, seat_num in enumerate(seats):
            passenger_info = passenger_details[i] if i < len(passenger_details) else {}
            
            # Convert seat number to display format
            seat_num_int = int(seat_num)
            row = (seat_num_int - 1) // 4 + 1
            letter = chr(65 + ((seat_num_int - 1) % 4))
            seat_display = f"{row}{letter}"
            
            ticket = Ticket.objects.create(
                customer=request.user,
                schedule=schedule,
                seat_number=seat_num,
                booking_date=timezone.now(),
                ticket_type=data.get('ticket_type', 'non_refundable'),
                price=float(schedule.price),
                passenger_name=passenger_info.get('name', f'Passenger {i+1}')
            )
            tickets.append({
                'id': ticket.id,
                'seat_number': ticket.seat_number,
                'seat_display': seat_display,
                'passenger_name': ticket.passenger_name
            })
        
        return Response({
            'success': True,
            'message': 'Booking created successfully',
            'booking': {
                'id': schedule.id,
                'booking_code': booking_code,
                'total_amount': total_amount,
                'status': 'confirmed',
                'tickets': tickets
            }
        }, status=status.HTTP_201_CREATED)
        
    except Exception as e:
        return Response({
            'success': False,
            'message': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

# ==================== AVAILABILITY CHECK VIEW ====================
@csrf_exempt
@require_http_methods(["POST"])
def check_booking_availability(request):
    """Check if seats are available for booking"""
    try:
        data = json.loads(request.body)
        schedule_id = data.get('schedule_id')
        seats = data.get('seats', [])
        
        print(f"🔍 CHECK_AVAILABILITY: schedule_id={schedule_id}, seats={seats}")
        
        if not schedule_id:
            return JsonResponse({
                'success': False,
                'message': 'Schedule ID is required'
            }, status=400)
        
        # If seats array is empty, we just check the schedule exists
        # and return basic info without seat validation
        schedule = get_object_or_404(Schedule, pk=schedule_id)
        
        # Count user's existing tickets for this schedule
        user_tickets_count = 0
        if request.user.is_authenticated:
            user_tickets_count = Ticket.objects.filter(
                customer=request.user,
                schedule=schedule,
                is_seat_available=False 
            ).count()
        
        # If seats array is provided, check availability
        if seats:
            unavailable_seats = []
            for seat_num in seats:
                if Ticket.objects.filter(
                    schedule=schedule,
                    seat_number=seat_num,
                    is_seat_available=False
                ).exists():
                    unavailable_seats.append(seat_num)
            
            if unavailable_seats:
                return JsonResponse({
                    'success': False,
                    'message': f'Seats {unavailable_seats} are not available',
                    'unavailable_seats': unavailable_seats,
                    'user_tickets_count': user_tickets_count
                }, status=400)
            
            # Calculate total price if seats provided
            total_price = float(schedule.price) * len(seats)
            
            return JsonResponse({
                'success': True,
                'message': 'Seats are available',
                'total_price': total_price,
                'available_seats': seats,
                'user_tickets_count': user_tickets_count
            })
        else:
            # No seats provided, just return schedule info and user ticket count
            return JsonResponse({
                'success': True,
                'message': 'Schedule information',
                'schedule_price': float(schedule.price),
                'available_seats_count': schedule.available_seats,
                'user_tickets_count': user_tickets_count
            })
        
    except Exception as e:
        print(f"🔍 CHECK_AVAILABILITY ERROR: {str(e)}")
        return JsonResponse({
            'success': False,
            'message': str(e)
        }, status=500)

# ==================== STRIPE PAYMENT VIEWS ====================

@csrf_exempt
@require_http_methods(["GET"])
def test_stripe_config(request):
    """Test Stripe configuration"""
    try:
        # Test Stripe connection
        balance = stripe.Balance.retrieve()
        
        return JsonResponse({
            'success': True,
            'message': 'Stripe is configured correctly',
            'stripe_mode': 'test' if settings.STRIPE_SECRET_KEY.startswith('sk_test') else 'live',
            'balance': {
                'available': [{'amount': b.amount, 'currency': b.currency} for b in balance.available],
                'pending': [{'amount': b.amount, 'currency': b.currency} for b in balance.pending]
            } if balance else None
        })
        
    except stripe.error.StripeError as e:
        return JsonResponse({
            'success': False,
            'message': f'Stripe error: {str(e)}'
        }, status=500)
    except Exception as e:
        return JsonResponse({
            'success': False,
            'message': str(e)
        }, status=500)
@csrf_exempt
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_booking_payment(request):
    """Create booking and payment in one step - FINAL WORKING VERSION"""
    try:
        data = request.data
        schedule_id = data.get('schedule_id')
        seat_numbers = data.get('seat_numbers', data.get('seats', []))
        ticket_type = data.get('ticket_type', 'non_refundable')
        total_amount = data.get('total_amount')
        passenger_name = data.get('passenger_name')
        passenger_email = data.get('passenger_email')
        passenger_phone = data.get('passenger_phone')
        
        print(f"💰 CREATE_BOOKING_PAYMENT: schedule_id={schedule_id}, seats={seat_numbers}")
        
        # Validate
        if not schedule_id or not seat_numbers or not total_amount:
            return Response({
                'success': False,
                'message': 'Missing required fields'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Get schedule
        schedule = get_object_or_404(Schedule, pk=schedule_id)
        
        # Check seat availability
        unavailable_seats = []
        for seat_num in seat_numbers:
            if Ticket.objects.filter(
                schedule=schedule,
                seat_number=seat_num,
                is_seat_available=False 
            ).exists():
                unavailable_seats.append(seat_num)
        
        if unavailable_seats:
            return Response({
                'success': False,
                'message': f'Seats {unavailable_seats} already booked'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Check user limit
        user_tickets = Ticket.objects.filter(
            customer=request.user,
            schedule=schedule,
            is_seat_available=False
        ).count()
        
        if user_tickets + len(seat_numbers) > 6:
            return Response({
                'success': False,
                'message': f'Max 6 tickets per schedule. You have {user_tickets}'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Create Stripe Payment Intent
        amount_cents = int(float(total_amount) * 100)
        import random
        booking_ref = 'GB' + ''.join(random.choices(string.ascii_uppercase + string.digits, k=8))
        
        try:
            intent = stripe.PaymentIntent.create(
                amount=amount_cents,
                currency='usd',
                metadata={
                    'schedule_id': str(schedule_id),
                    'user_id': str(request.user.id),
                    'seat_numbers': ','.join(map(str, seat_numbers)),
                    'ticket_type': ticket_type,
                    'booking_reference': booking_ref,
                    'passenger_name': passenger_name or '',
                    'passenger_email': passenger_email or request.user.email,
                    'total_amount': str(total_amount)
                },
                description=f'Bus Booking - {booking_ref}',
                receipt_email=passenger_email or request.user.email
            )
            
            print(f"💰 Stripe Intent created: {intent.id}")
            
            # Create StripeTransaction (NOT Payment)
            try:
                merchant = Merchant.objects.first()
                if not merchant:
                    # Create default merchant
                    merchant = Merchant.objects.create(
                        name='GoldenBus Default',
                        stripe_account_id='acct_default',
                        user=request.user
                    )
            except:
                # If Merchant model doesn't exist or has issues, create minimal record
                merchant = None
                print("⚠️ Merchant model issue - continuing without merchant")
            usd_amount = float(total_amount) * 0.0065
            stripe_transaction = StripeTransaction.objects.create(
                merchant=merchant,
                user=request.user,
                stripe_payment_intent_id=intent.id,
                amount=usd_amount,
                currency='usd',  # Correct
                status='pending',
                local_amount=total_amount,  # ETB amount
                local_currency='ETB',
                usd_amount=usd_amount  # Same as amount
            )
            
            return Response({
                'status': 'success',
                'client_secret': intent.client_secret,
                'payment_intent_id': intent.id,
                'booking_reference': booking_ref,
                'message': 'Payment intent created'
            })
            
        except stripe.error.StripeError as e:
            print(f"💰 Stripe error: {str(e)}")
            return Response({
                'success': False,
                'message': f'Payment error: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
    except Exception as e:
        print(f"💰 Error: {str(e)}")
        return Response({
            'success': False,
            'message': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
     
@csrf_exempt
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def confirm_payment(request):
    """Confirm payment and create tickets - WITH PDF ATTACHMENT"""
    try:
        data = request.data
        payment_intent_id = data.get('payment_intent_id')
        
        if not payment_intent_id:
            return Response({
                'success': False,
                'message': 'Payment intent ID required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Get Stripe intent
        try:
            intent = stripe.PaymentIntent.retrieve(payment_intent_id)
            if intent.status != 'succeeded':
                return Response({
                    'success': False,
                    'message': f'Payment not successful: {intent.status}'
                }, status=status.HTTP_400_BAD_REQUEST)
        except stripe.error.StripeError as e:
            return Response({
                'success': False,
                'message': f'Stripe error: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
        # Get metadata
        metadata = intent.metadata
        schedule_id = metadata.get('schedule_id')
        seat_numbers_str = metadata.get('seat_numbers', '')
        ticket_type = metadata.get('ticket_type', 'non_refundable')
        booking_ref = metadata.get('booking_reference', '')
        passenger_email = metadata.get('passenger_email', '')
        
        if not schedule_id or not seat_numbers_str:
            return Response({
                'success': False,
                'message': 'Missing booking data'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        seat_numbers = [int(s.strip()) for s in seat_numbers_str.split(',') if s.strip()]
        schedule = get_object_or_404(Schedule, pk=schedule_id)
        
        # Get total_paid and amount_per_seat from metadata
        total_paid = float(metadata.get('total_amount', schedule.price * len(seat_numbers)))
        amount_per_seat = total_paid / len(seat_numbers) if seat_numbers else total_paid
        
        # Final seat check
        unavailable_seats = []
        for seat_num in seat_numbers:
            if Ticket.objects.filter(
                schedule=schedule,
                seat_number=seat_num,
                is_seat_available=False
            ).exists():
                unavailable_seats.append(seat_num)
        
        if unavailable_seats:
            # Try refund
            try:
                stripe.Refund.create(payment_intent=payment_intent_id)
            except:
                pass
            return Response({
                'success': False,
                'message': f'Seats {unavailable_seats} no longer available'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Get StripeTransaction
        stripe_transaction = get_object_or_404(
            StripeTransaction, 
            stripe_payment_intent_id=payment_intent_id
        )
        
        # Create tickets and payments
        tickets = []
        for i, seat_num in enumerate(seat_numbers):
            row = (seat_num - 1) // 4 + 1
            letter_seat = chr(65 + ((seat_num - 1) % 4))
            seat_display = f"{row}{letter_seat}"
            
            # Create ticket
            ticket = Ticket.objects.create(
                customer=request.user,
                schedule=schedule,
                seat_number=seat_num,
                booking_date=timezone.now(),
                ticket_type=ticket_type,
                refund_status='none',
                is_seat_available=False
            )
            
            # Create payment for this ticket
            Payment.objects.create(
                ticket=ticket,
                amount=amount_per_seat, 
                currency='ETB',
                payment_method='stripe',
                status='completed',
                seats_in_transaction=len(seat_numbers),
                stripe_transaction=stripe_transaction
            )
            
            tickets.append({
                'seat_display': seat_display,
                'seat_number': ticket.seat_number, 
                'ticket_type': ticket.ticket_type,
                'ticket_id': ticket.id 
            })
        
        # Update transaction
        stripe_transaction.status = 'success'
        stripe_transaction.save()
        
        # Update schedule
        schedule.available_seats = max(0, schedule.available_seats - len(seat_numbers))
        schedule.save()
        
        # Check what happens when we add 3 hours
        time_plus_3 = schedule.departure_time + timedelta(hours=3)
        
        # ========== SEND EMAIL WITH PDF ATTACHMENT ==========
        try:
            from django.template.loader import render_to_string
            from django.core.mail import EmailMultiAlternatives
            
            # Get total amount from metadata (actual paid amount)
            total_amount = metadata.get('total_amount', str(float(schedule.price) * len(seat_numbers)))
            
            # Prepare seats list for template
            seats_list = [t['seat_display'] for t in tickets]
            
            # Prepare context for HTML template
            context = {
                'user_name': request.user.get_full_name() or request.user.email,
                'booking_id': f'GB{tickets[0]["ticket_id"]:06d}',  
                'route': f'{schedule.route.departure} → {schedule.route.destination}',
                'travel_date': schedule.departure_time.strftime("%Y-%m-%d"),
                'departure_time': f"{time_plus_3.strftime('%H:%M')}",
                'bus_number': schedule.bus.plate_number,
                'bus_type': schedule.bus.bus_type,
                'seats': ", ".join(seats_list),
                'seats_list': seats_list,
                'total_amount_etb': total_amount,
                'support_email': settings.DEFAULT_FROM_EMAIL
            }
            
            # Render HTML email
            html_message = render_to_string('email/booking_confirmation.html', context)
            plain_message = f"""Golden Bus - Booking Confirmed

Booking ID: {context['booking_id']}
Route: {context['route']}
Date: {context['travel_date']}
Time: {context['departure_time']}
Bus: {context['bus_number']} ({context['bus_type']})
Seats: {context['seats']}
Total: {context['total_amount_etb']} ETB

Please find your ticket PDF attached.

Thank you for choosing Golden Bus!
"""
            
            # ========== CREATE PDF ==========
            pdf_buffer = BytesIO()
            
            # Import letter from reportlab
            from reportlab.lib.pagesizes import letter as letter_size
            
            p = canvas.Canvas(pdf_buffer, pagesize=letter_size)
            width, height = letter_size
            
            # Golden Bus Header
            p.setFillColorRGB(212/255, 175/255, 55/255)  # Gold color
            p.rect(0, height-80, width, 80, fill=1, stroke=0)
            
            p.setFillColorRGB(1, 1, 1)  # White text
            p.setFont("Helvetica-Bold", 28)
            p.drawString(100, height-55, "GOLDEN BUS")
            p.setFont("Helvetica", 12)
            p.drawString(100, height-75, "Luxury Travel & Premium Experience")
            
            # Booking Details
            p.setFillColorRGB(0, 0, 0)  # Black text
            p.setFont("Helvetica-Bold", 18)
            p.drawString(100, height-120, "E-TICKET & BOOKING CONFIRMATION")
            
            p.setFont("Helvetica-Bold", 12)
            p.drawString(100, height-150, f"Booking ID: {context['booking_id']}")
            p.drawString(100, height-170, f"Passenger: {context['user_name']}")
            p.drawString(100, height-190, f"Route: {context['route']}")
            p.drawString(100, height-210, f"Date: {context['travel_date']}")
            p.drawString(100, height-230, f"Time: {context['departure_time']}")
            p.drawString(100, height-250, f"Bus: {context['bus_number']} ({context['bus_type']})")
            
            # Seats - FIXED: Clear seat display with proper layout
            p.setFont("Helvetica-Bold", 12)
            p.drawString(100, height-280, "Seats:")
            
            y = height-300
            x_position = 100
            
            for i, seat in enumerate(seats_list):
                # Draw gold rectangle background
                p.setFillColorRGB(212/255, 175/255, 55/255)  # Gold color
                p.roundRect(x_position, y, 35, 30, 8, fill=1, stroke=0)
                
                # Draw seat number in white (centered)
                p.setFillColorRGB(1, 1, 1)  # White text
                p.setFont("Helvetica-Bold", 14)
                
                # Center the text in the rectangle
                text_width = p.stringWidth(seat, "Helvetica-Bold", 14)
                text_x = x_position + (35 - text_width) / 2
                text_y = y + 9  # Vertically center
                
                p.drawString(text_x, text_y, seat)
                
                # Move to next position (horizontal layout)
                x_position += 45  # Space between seat badges
                
                # If we're at the 4th seat or end of line, move to next row
                if (i + 1) % 4 == 0 or i == len(seats_list) - 1:
                    y -= 45  # Move down for next row
                    x_position = 100  # Reset to left
            
            # Move y down a bit more after seats
            y -= 20
            
            # Total Amount
            p.setFillColorRGB(0, 0, 0)
            p.setFont("Helvetica-Bold", 16)
            p.drawString(100, y-40, f"Total Amount: {context['total_amount_etb']} ETB")
            
            # Footer
            p.setFont("Helvetica", 10)
            footer_y = 120
            p.drawString(100, footer_y, "Important Instructions:")
            p.drawString(100, footer_y-15, "• Arrive 45 minutes before departure")
            p.drawString(100, footer_y-30, "• Bring valid ID and this ticket")
            p.drawString(100, footer_y-45, "• Check-in opens 1 hour before departure")
            p.drawString(100, footer_y-60, f"Support: {context['support_email']}")
            
            p.showPage()
            p.save()
            pdf_buffer.seek(0)
            
            # ========== SEND EMAIL WITH ATTACHMENT ==========
            subject = 'Golden Bus - Booking Confirmed & E-Ticket Attached'
            from_email = settings.DEFAULT_FROM_EMAIL
            to_email = [passenger_email or request.user.email]
            
            # Create email with HTML alternative
            email = EmailMultiAlternatives(
                subject=subject,
                body=plain_message,  # Plain text version
                from_email=from_email,
                to=to_email
            )
            
            # Attach HTML version
            email.attach_alternative(html_message, "text/html")
            
            # Attach PDF
            email.attach(
                filename=f"GoldenBus_Ticket_{context['booking_id']}.pdf",
                content=pdf_buffer.getvalue(),
                mimetype='application/pdf'
            )
            
            # Send email
            email.send(fail_silently=False)
            print(f"✅ Email with PDF sent to {to_email[0]}")
            
        except Exception as email_error:
            print(f"💰 Email error: {email_error}")
        
        # Get actual paid amount from metadata for response
        total_paid_amount = metadata.get('total_amount', float(schedule.price) * len(seat_numbers))
        
        return Response({
            'status': 'success',
            'message': 'Booking confirmed',
            'booking': {
                'booking_reference': f'GB{tickets[0]["ticket_id"]:06d}',
                'route': f'{schedule.route.departure} → {schedule.route.destination}',
                'departure_time': schedule.departure_time.strftime("%Y-%m-%d %H:%M"),
                'seats': [t['seat_display'] for t in tickets],
                'total_amount': float(total_paid_amount)
            }
        })
        
    except Exception as e:
        print(f"💰 Confirm error: {str(e)}")
        return Response({
            'success': False,
            'message': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
# ==================== PDF DOWNLOAD VIEWS ====================

@csrf_exempt
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def download_ticket_pdf(request, ticket_id):
    """Download ticket as PDF"""
    try:
        ticket = get_object_or_404(Ticket, pk=ticket_id)
        
        # Check if user owns this ticket
        if ticket.customer != request.user:
            return Response({
                'success': False,
                'message': 'You do not have permission to download this ticket'
            }, status=status.HTTP_403_FORBIDDEN)
        
        # Create PDF
        buffer = BytesIO()
        p = canvas.Canvas(buffer, pagesize=letter)
        width, height = letter
        
        # Title
        p.setFont("Helvetica-Bold", 20)
        p.drawString(100, height - 100, "GOLDENBUS TICKET")
        
        # Ticket details
        p.setFont("Helvetica", 12)
        y = height - 150
        
        details = [
            ("Ticket ID:", str(ticket.id)),
            ("Passenger:", ticket.passenger_name),
            ("Seat:", ticket.seat_display),
            ("Route:", f"{ticket.schedule.route.departure} → {ticket.schedule.route.destination}"),
            ("Departure:", ticket.schedule.departure_time.strftime("%Y-%m-%d %H:%M")),
            ("Bus:", ticket.schedule.bus.bus_type),
            ("Bus Number:", ticket.schedule.bus.plate_number),
            ("Price:", f"{ticket.price} ETB"),
            ("Ticket Type:", ticket.ticket_type),
            ("Booking Date:", ticket.booking_date.strftime("%Y-%m-%d %H:%M"))
        ]
        
        for label, value in details:
            p.drawString(100, y, f"{label}")
            p.drawString(250, y, f"{value}")
            y -= 25
        
        # QR Code area (placeholder)
        p.setFont("Helvetica", 10)
        p.drawString(100, y - 50, "Scan QR code at boarding")
        
        p.showPage()
        p.save()
        
        buffer.seek(0)
        
        # Create response
        response = HttpResponse(buffer, content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="ticket_{ticket.seat_display}_{ticket.id}.pdf"'
        
        return response
        
    except Exception as e:
        return Response({
            'success': False,
            'message': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

# ==================== LOGOUT VIEW ====================

@csrf_exempt
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def logout_view(request):
    """Logout user"""
    try:
        # Delete token
        from rest_framework.authtoken.models import Token
        Token.objects.filter(user=request.user).delete()
        
        # Django logout
        logout(request)
        
        return Response({
            'success': True,
            'message': 'Logged out successfully'
        })
        
    except Exception as e:
        return Response({
            'success': False,
            'message': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
# ==================== USER BOOKINGS VIEW ====================  
@csrf_exempt
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def my_bookings(request):
    """Alias for get_user_bookings to match frontend URL"""
    return get_user_bookings(request)
      
# ==================== MISSING FUNCTIONS ====================

@csrf_exempt
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_user_bookings(request):
    """Get all bookings for the current user"""
    try:
        # Get tickets for the user
        last_24_hours = timezone.now() - timedelta(hours=24)
        tickets = Ticket.objects.filter(
            customer=request.user,
            booking_date__gte=last_24_hours,
            is_seat_available=False
        ).select_related('schedule', 'schedule__route', 'schedule__bus').order_by('-booking_date')
        print(f"📋 get_user_bookings: Found {tickets.count()} tickets")
        
        bookings_data = []
        for ticket in tickets:
            # Convert seat number to display format
            seat_num = int(ticket.seat_number) if ticket.seat_number else 0
            row = (seat_num - 1) // 4 + 1
            letter = chr(65 + ((seat_num - 1) % 4))
            seat_display = f"{row}{letter}" if seat_num > 0 else "N/A"
            
            # Get actual paid amount from Payment model
            try:
                # Get the payment for this ticket
                payment = Payment.objects.filter(ticket=ticket).first()
                if payment:
                    paid_amount = float(payment.amount)
                    print(f"  Ticket ID: {ticket.id}, Paid amount: {paid_amount} ETB (from Payment model)")
                else:
                    paid_amount = float(ticket.schedule.price)
                    print(f"  Ticket ID: {ticket.id}, Using schedule price: {paid_amount} ETB (no payment found)")
            except Exception as e:
                paid_amount = float(ticket.schedule.price)
                print(f"  Ticket ID: {ticket.id}, Error getting payment: {e}, Using schedule price: {paid_amount} ETB")
            
            # Check if there's a refund request for this ticket
            refund_request = RefundRequest.objects.filter(ticket=ticket).first()
            refund_data = None
            if refund_request:
                # FIX: Handle None or invalid requested_amount
                try:
                    requested_amount = float(refund_request.requested_amount) if refund_request.requested_amount else 0.0
                except:
                    requested_amount = 0.0
                
                # FIX: Handle None or invalid approved_amount
                try:
                    approved_amount = float(refund_request.approved_amount) if refund_request.approved_amount else None
                except:
                    approved_amount = None
                
                refund_data = {
                    'refund_request_id': refund_request.id,
                    'refund_status': refund_request.status,
                    'refund_amount': requested_amount,
                    'refund_percentage': refund_request.refund_percentage,
                    'refund_reason': refund_request.reason,
                    'approved_amount': approved_amount,
                    'notes': refund_request.notes
                }
                print(f"  Ticket ID: {ticket.id}, Refund data: Status={refund_request.status}, Amount={requested_amount}, Percentage={refund_request.refund_percentage}%")
            
            bookings_data.append({
                'ticket_id': ticket.id,
                'booking_reference': f'GB{ticket.id:06d}',
                'schedule_id': ticket.schedule.id,
                'route': {
                    'from': ticket.schedule.route.departure,
                    'to': ticket.schedule.route.destination
                },
                'departure_time': ticket.schedule.departure_time.isoformat(),
                'bus': {
                    'bus_type': ticket.schedule.bus.bus_type,
                    'plate_number': ticket.schedule.bus.plate_number
                },
                'seat_display': seat_display,
                'seat_number': ticket.seat_number,
                'bus_name': ticket.schedule.bus.bus_type,
                'bus_number': ticket.schedule.bus.plate_number,
                'passenger_name': f"{ticket.customer.first_name} {ticket.customer.last_name}".strip() or ticket.customer.username,
                'price': paid_amount,
                'ticket_type': ticket.ticket_type,
                'booking_date': ticket.booking_date.isoformat(),
                'status': ticket.status,
                'refund_status': ticket.refund_status,
                'refund_request': refund_data,
                'tickets': [{
                    'id': ticket.id,
                    'seat_number': ticket.seat_number,
                    'seat_display': seat_display,
                    'price': paid_amount,
                    'ticket_type': ticket.ticket_type,
                    'refund_status': ticket.refund_status
                }]
            })
        
        return Response({
            'success': True,
            'bookings': bookings_data,
            'count': len(bookings_data)
        })
        
    except Exception as e:
        print(f"📋 GET_USER_BOOKINGS ERROR: {str(e)}")
        return Response({
            'success': False,
            'message': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@csrf_exempt
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_merchant_account(request):
    """Create Stripe Connect account for companies (ADMIN ONLY)"""
    if not _is_admin_user(request.user):
        return Response({
            'success': False,
            'message': 'Access denied. Admin permissions required.'
        }, status=status.HTTP_403_FORBIDDEN)
    try:
        return Response({
            'success': True,
            'message': 'Merchant account creation is not implemented yet',
            'note': 'This endpoint is for future Stripe Connect integration'
        })
        
    except Exception as e:
        return Response({
            'success': False,
            'message': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@csrf_exempt
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_payment_intent(request):
    """Create Stripe Payment Intent (SIMPLIFIED VERSION)"""
    try:
        # This function is replaced by create_booking_payment
        # Keeping it for compatibility but redirecting to the new function
        return Response({
            'success': False,
            'message': 'Use /api/create-booking-payment/ instead',
            'alternative_endpoint': '/api/create-booking-payment/'
        }, status=status.HTTP_400_BAD_REQUEST)
        
    except Exception as e:
        return Response({
            'success': False,
            'message': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@csrf_exempt
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_refund_options(request, ticket_id):
    """Get refund options for a ticket - FIXED PERCENTAGES with ACTUAL PAID AMOUNT"""
    try:
        ticket = get_object_or_404(Ticket, pk=ticket_id)
        
        # Check if user owns this ticket
        if ticket.customer != request.user:
            return Response({
                'status': 'error',
                'message': 'You do not have permission to access this ticket'
            }, status=status.HTTP_403_FORBIDDEN)
        
        # Check if departure time has already passed
        schedule = ticket.schedule
        departure_time = schedule.departure_time
        
        if departure_time <= timezone.now():
            return Response({
                'status': 'error',
                'message': 'Departure time has already passed. Refunds are only available before departure.',
                'eligible': False
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Check if refund already requested for this ticket
        if RefundRequest.objects.filter(ticket=ticket).exists():
            existing_refund = RefundRequest.objects.filter(ticket=ticket).first()
            return Response({
                'status': 'error',
                'message': f'A refund request is already {existing_refund.status} for this ticket',
                'eligible': False
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Calculate seat display
        try:
            seat_num = int(ticket.seat_number) if ticket.seat_number else 0
            row = (seat_num - 1) // 4 + 1
            letter = chr(65 + ((seat_num - 1) % 4))
            seat_display = f"{row}{letter}" if seat_num > 0 else "N/A"
        except:
            seat_display = "N/A"
        
        # Get ACTUAL PAID AMOUNT from Payment model (not schedule price)
        try:
            payment = Payment.objects.filter(ticket=ticket).first()
            if payment:
                ticket_price = float(payment.amount)
                print(f"💰 Refund options using ACTUAL paid amount: {ticket_price} ETB")
            else:
                ticket_price = float(schedule.price)
                print(f"💰 Refund options using schedule price: {ticket_price} ETB (no payment found)")
        except:
            ticket_price = float(schedule.price)
            print(f"💰 Refund options error, using schedule price: {ticket_price} ETB")
        
        # Fixed percentage refund options (regardless of time)
        # Medical: 90% refund, requires proof
        # Change of Plans: 70% refund, no proof required
        
        refund_options = [
            {
                'reason_code': 'medical',
                'reason_display': 'Medical Emergency',
                'message': 'I have a medical emergency',
                'percentage': 90,
                'requires_proof': True,
                'amount': round(ticket_price * 0.9, 2)
            },
            {
                'reason_code': 'change_of_plans',
                'reason_display': 'Change of Plans',
                'message': 'My travel plans have changed',
                'percentage': 70,
                'requires_proof': False,
                'amount': round(ticket_price * 0.7, 2)
            }
        ]
        
        return Response({
            'status': 'success',
            'eligible': True,
            'ticket_id': ticket.id,
            'seat_display': seat_display,
            'departure_time': departure_time.isoformat(),
            'ticket_price': ticket_price,
            'options': refund_options
        }, status=status.HTTP_200_OK)
        
    except Exception as e:
        return Response({
            'status': 'error',
            'message': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        

@csrf_exempt
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def request_refund(request):
    """Submit a refund request - COMPLETE WORKING VERSION"""
    try:
        print(f"🔍 [REFUND] Starting refund request for user: {request.user.email}")
        
        # Handle both JSON and FormData
        if 'multipart/form-data' in request.content_type or 'form-data' in request.content_type:
            data = request.POST
            files = request.FILES
            print(f"🔍 [REFUND] FormData mode - Files: {list(files.keys())}")
        else:
            # Handle JSON
            try:
                data = json.loads(request.body)
                files = {}
                print(f"🔍 [REFUND] JSON mode")
            except:
                return Response({
                    'success': False,
                    'message': 'Invalid JSON data'
                }, status=status.HTTP_400_BAD_REQUEST)
        
        ticket_id = data.get('ticket_id')
        reason = data.get('reason', 'change_of_plans')
        notes = data.get('notes', '')
        
        print(f"🔍 [REFUND] Ticket ID: {ticket_id}, Reason: {reason}")
        
        # 1. Validate required fields
        if not ticket_id:
            return Response({
                'success': False,
                'message': 'Ticket ID is required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # 2. Get ticket
        try:
            ticket = Ticket.objects.get(pk=ticket_id)
            schedule = ticket.schedule
            print(f"🔍 [REFUND] Found ticket {ticket.id} for schedule {schedule.id}")
        except Ticket.DoesNotExist:
            return Response({
                'success': False,
                'message': 'Ticket not found'
            }, status=status.HTTP_404_NOT_FOUND)
        
        # 3. Check ownership
        if ticket.customer != request.user:
            return Response({
                'success': False,
                'message': 'You do not have permission to request refund for this ticket'
            }, status=status.HTTP_403_FORBIDDEN)
        
        # 4. Check eligibility
        if schedule.departure_time <= timezone.now():
            return Response({
                'success': False,
                'message': 'Departure time has passed. Refunds are only available before departure.'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        if ticket.ticket_type == 'non_refundable':
            return Response({
                'success': False,
                'message': 'Non-refundable tickets cannot be refunded'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # 5. Check ticket refund_status
        if ticket.refund_status in ['processed', 'approved']:
            # Make sure seat is available if processed
            if ticket.refund_status == 'processed':
                ticket.is_seat_available = True
                ticket.save()
            return Response({
                'success': False,
                'message': 'Refund already processed for this ticket'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # 6. Check if active refund request exists
        existing_refunds = RefundRequest.objects.filter(ticket=ticket)
        active_refund = existing_refunds.filter(status__in=['pending', 'approved']).first()
        
        if active_refund:
            return Response({
                'success': False,
                'message': f'A refund request is already {active_refund.status} for this ticket'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # 7. MEDICAL DOCUMENT VALIDATION
        if reason == 'medical':
            medical_certificate = files.get('medical_certificate')
            id_proof_front = files.get('id_proof_front')
            id_proof_back = files.get('id_proof_back')
            id_proof_type = data.get('id_proof_type')
            
            # Validate medical certificate
            if not medical_certificate:
                return Response({
                    'success': False,
                    'message': 'Medical certificate is required'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            # Validate ID proof
            if not id_proof_type:
                return Response({
                    'success': False,
                    'message': 'Please select ID type'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            if not id_proof_front:
                return Response({
                    'success': False,
                    'message': f'{id_proof_type.replace("_", " ").title()} is required'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            # National ID requires both sides
            if id_proof_type == 'national_id' and not id_proof_back:
                return Response({
                    'success': False,
                    'message': 'National ID requires both front and back'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            # Validate file types
            allowed_extensions = ['.pdf', '.jpg', '.jpeg', '.png', '.gif', '.doc', '.docx']
            
            for file_name, file_obj in [('Medical Certificate', medical_certificate), 
                                       ('ID Front', id_proof_front), 
                                       ('ID Back', id_proof_back)]:
                if file_obj:
                    file_ext = os.path.splitext(file_obj.name)[1].lower()
                    if file_ext not in allowed_extensions:
                        return Response({
                            'success': False,
                            'message': f'{file_name} file type not allowed'
                        }, status=status.HTTP_400_BAD_REQUEST)
                    
                    if file_obj.size > 5 * 1024 * 1024:
                        return Response({
                            'success': False,
                            'message': f'{file_name} too large (max 5MB)'
                        }, status=status.HTTP_400_BAD_REQUEST)
        
        # 8. Calculate refund amount
        try:
            payment = Payment.objects.filter(ticket=ticket).first()
            if payment:
                ticket_price = float(payment.amount)
                print(f"🔍 [REFUND] Using paid amount: {ticket_price} ETB")
            else:
                ticket_price = float(schedule.price)
                print(f"🔍 [REFUND] Using schedule price: {ticket_price} ETB")
        except:
            ticket_price = float(schedule.price)
        
        # Calculate time until departure
        hours_until_departure = (schedule.departure_time - timezone.now()).total_seconds() / 3600
        
        # Apply refund rules
        if reason == 'medical':
            refund_percentage = 90
            status_val = 'pending'
            final_status = 'pending'
            print(f"🔍 [REFUND] Medical refund: 90% (needs review)")
            
        elif reason == 'company_cancelled':
            refund_percentage = 100
            status_val = 'approved'
            final_status = 'processed'
            print(f"🔍 [REFUND] Company cancelled: 100%")
            
        elif schedule.is_holiday_period:
            refund_percentage = 100
            status_val = 'approved'
            final_status = 'processed'
            print(f"🔍 [REFUND] Holiday period: 100%")
            
        elif reason in ['change_of_plans', 'schedule_conflict', 'other']:
            if hours_until_departure > 6:
                refund_percentage = 70
                print(f"🔍 [REFUND] Change of plans (>6h): 70%")
            else:
                refund_percentage = 50
                print(f"🔍 [REFUND] Change of plans (<6h): 50%")
            status_val = 'approved'
            final_status = 'processed'
            
        else:
            refund_percentage = 0
            status_val = 'pending'
            final_status = 'pending'
        
        refund_amount = round(ticket_price * (refund_percentage / 100), 2)
        
        print(f"🔍 [REFUND] Calculated refund: {refund_amount} ETB ({refund_percentage}%)")
        
        # 9. Create refund request
        refund_request = RefundRequest.objects.create(
            ticket=ticket,
            user=request.user,
            reason=reason,
            notes=notes,
            status=status_val,
            requested_amount=refund_amount,
            approved_amount=refund_amount,
            created_at=timezone.now(),
            refund_percentage=refund_percentage,
            hours_until_departure=hours_until_departure,
            id_proof_type=data.get('id_proof_type') if reason == 'medical' else None,
        )
        
        # 10. Save medical files
        if reason == 'medical':
            import uuid
            
            if medical_certificate:
                filename = f"medical_cert_{uuid.uuid4().hex[:8]}_{medical_certificate.name}"
                refund_request.medical_certificate.save(filename, medical_certificate)
            
            if id_proof_front:
                filename = f"id_front_{uuid.uuid4().hex[:8]}_{id_proof_front.name}"
                refund_request.id_proof_front.save(filename, id_proof_front)
            
            if id_proof_back and id_proof_type == 'national_id':
                filename = f"id_back_{uuid.uuid4().hex[:8]}_{id_proof_back.name}"
                refund_request.id_proof_back.save(filename, id_proof_back)
            
            refund_request.save()
        
        # 11. AUTO-PROCESS approved refunds
        stripe_refund_id = None
        if final_status == 'processed':
            try:
                payment = Payment.objects.filter(ticket=ticket).first()
                if payment and payment.stripe_transaction:
                    payment_intent_id = payment.stripe_transaction.stripe_payment_intent_id
                    amount_cents = int(refund_amount * 100)
                    
                    print(f"🔍 [REFUND] Creating Stripe refund for {amount_cents} cents")
                    
                    stripe_refund = stripe.Refund.create(
                        payment_intent=payment_intent_id,
                        amount=amount_cents,
                        reason='requested_by_customer',
                        metadata={
                            'refund_request_id': str(refund_request.id),
                            'ticket_id': str(ticket.id),
                            'reason': reason,
                        }
                    )
                    stripe_refund_id = stripe_refund.id
                    
                    refund_request.status = 'processed'
                    refund_request.stripe_refund_id = stripe_refund_id
                    refund_request.processed_at = timezone.now()
                    refund_request.save()
                    
                    print(f"✅ Stripe refund created: {stripe_refund_id}")
            except stripe.error.StripeError as e:
                print(f"⚠️ Stripe error: {e}")
                final_status = 'approved'
            except Exception as e:
                print(f"⚠️ Auto-process error: {e}")
                final_status = 'approved'
        
        # 12. Update ticket
        if final_status == 'processed':
            ticket.refund_status = 'processed'
            ticket.refund_processed_at = timezone.now()
            ticket.is_seat_available = True
            ticket.save()
            print(f"✅ Ticket marked as processed")
        else:
            ticket.refund_status = final_status
            ticket.refund_requested_at = timezone.now()
            ticket.save()
            print(f"✅ Ticket status updated to: {final_status}")
        
        # 13. SEND EMAIL TO CUSTOMER
        try:
            from django.template.loader import render_to_string
            
            # Prepare email context
            context = {
                'customer_name': f"{request.user.first_name} {request.user.last_name}".strip() or request.user.username,
                'customer_email': request.user.email,
                'ticket_id': ticket.id,
                'seat_number': ticket.seat_number,
                'route': f"{schedule.route.departure} → {schedule.route.destination}",
                'departure_time': schedule.departure_time.strftime("%Y-%m-%d %H:%M"),
                'refund_amount': refund_amount,
                'refund_percentage': refund_percentage,
                'status': final_status,
                'reason': reason.replace('_', ' ').title(),
                'refund_request_id': refund_request.id,
                'date': timezone.now().strftime("%B %d, %Y"),
                'support_email': settings.DEFAULT_FROM_EMAIL,
            }
            
            # Choose template based on status
            if final_status == 'pending':
                email_subject = 'GoldenBus - Medical Refund Under Review'
                email_template = 'email/refund_pending.html'
                plain_message = f"""Your medical refund request for Ticket #{ticket.id} is under review.

Details:
- Ticket: #{ticket.id}, Seat {ticket.seat_number}
- Route: {schedule.route.departure} → {schedule.route.destination}
- Requested Refund: {refund_amount} ETB ({refund_percentage}%)
- Status: Under Review (requires document verification)

We will review your medical documents and notify you within 24 hours.

Thank you,
GoldenBus Team"""
                
            elif final_status == 'processed':
                email_subject = 'GoldenBus - Refund Processed Successfully'
                email_template = 'email/refund_processed.html'
                plain_message = f"""✅ Your refund has been processed successfully!

Details:
- Ticket: #{ticket.id}, Seat {ticket.seat_number}
- Route: {schedule.route.departure} → {schedule.route.destination}
- Refund Amount: {refund_amount} ETB ({refund_percentage}%)
- Refund ID: {stripe_refund_id or 'Auto-processed'}
- Processed Date: {timezone.now().strftime("%B %d, %Y")}

The refund will appear in your original payment method within 5-10 business days.

Thank you for choosing GoldenBus!"""
                
            else:  # approved but not processed
                email_subject = 'GoldenBus - Refund Request Approved'
                email_template = 'email/refund_approved.html'
                plain_message = f"""✅ Your refund request has been approved!

Details:
- Ticket: #{ticket.id}, Seat {ticket.seat_number}
- Route: {schedule.route.departure} → {schedule.route.destination}
- Approved Refund: {refund_amount} ETB ({refund_percentage}%)
- Status: Approved - Will be processed shortly

We will process your refund within 24 hours and notify you once completed.

Thank you,
GoldenBus Team"""
            
            # Render HTML template
            html_message = render_to_string(email_template, context)
            
            # Send email
            send_mail(
                subject=email_subject,
                message=plain_message,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[request.user.email],
                html_message=html_message,
                fail_silently=False,
            )
            
            print(f"📧 Email sent to {request.user.email}")
            
        except Exception as e:
            print(f"⚠️ Email error: {e}")
        
        # 14. Create staff notification for medical refunds
        if final_status == 'pending':
            try:
                staff_users = User.objects.filter(user_type='staff')
                for staff_user in staff_users:
                    Notification.objects.create(
                        user=staff_user,
                        notification_type='refund_request',
                        title='Medical Refund Needs Review',
                        message=f'Medical refund with documents uploaded for Ticket #{ticket.id}.',
                        related_refund=refund_request,
                        is_read=False
                    )
                print(f"📢 Notifications created for staff")
            except Exception as e:
                print(f"⚠️ Notification error: {e}")
        
        # 15. Return success response
        return Response({
            'success': True,
            'message': f'✅ Refund request submitted successfully!',
            'refund_request_id': refund_request.id,
            'status': final_status,
            'refund_amount': refund_amount,
            'refund_percentage': refund_percentage,
            'ticket_id': ticket.id,
            'seat': ticket.seat_number,
            'email_sent': True,
            'stripe_refund_id': stripe_refund_id,
        }, status=status.HTTP_201_CREATED)
        
    except Exception as e:
        print(f"❌❌❌ REFUND ERROR: {str(e)}")
        import traceback
        traceback.print_exc()
        
        return Response({
            'success': False,
            'message': f'Error submitting refund: {str(e)[:100]}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
       
# ==================== CANCEL BOOKING VIEW ====================
@csrf_exempt
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def cancel_booking(request, booking_id):
    """Cancel a booking (SIMPLIFIED VERSION)"""
    try:
        # Since you don't have a Booking model, we'll work with tickets
        # For now, return a placeholder
        return Response({
            'success': True,
            'message': 'Booking cancellation endpoint',
            'note': 'This needs to be implemented based on your Booking/Ticket model'
        })
        
    except Exception as e:
        return Response({
            'success': False,
            'message': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
@csrf_exempt
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def download_booking_pdf(request, schedule_id):
    """Download booking details as PDF"""
    try:
        # Get all tickets for this user on this schedule
        tickets = Ticket.objects.filter(
            customer=request.user,
            schedule_id=schedule_id,
            is_seat_available=False
        ).select_related('schedule', 'schedule__route', 'schedule__bus')
        
        if not tickets.exists():
            return Response({
                'success': False,
                'message': 'No bookings found for this schedule'
            }, status=status.HTTP_404_NOT_FOUND)
        
        # Use the first ticket to get schedule info
        ticket = tickets.first()
        schedule = ticket.schedule
        
        # Create PDF
        buffer = BytesIO()
        p = canvas.Canvas(buffer, pagesize=letter)
        width, height = letter
        
        # Title
        p.setFont("Helvetica-Bold", 20)
        p.drawString(100, height - 100, "GOLDENBUS BOOKING RECEIPT")
        
        # Booking details
        p.setFont("Helvetica", 12)
        y = height - 150
        
        # Generate booking reference from payment or tickets
        booking_ref = ticket.payment.booking_reference if ticket.payment else f'TICKET-{ticket.id}'
        
        details = [
            ("Booking Reference:", booking_ref),
            ("Route:", f"{schedule.route.departure} → {schedule.route.destination}"),
            ("Departure:", schedule.departure_time.strftime("%Y-%m-%d %H:%M")),
            ("Bus:", f"{schedule.bus.bus_type} ({schedule.bus.plate_number})"),
            ("Total Tickets:", str(tickets.count())),
            ("Total Amount:", f"{sum(t.price for t in tickets)} ETB")
        ]
        
        for label, value in details:
            p.drawString(100, y, f"{label}")
            p.drawString(250, y, f"{value}")
            y -= 25
        
        # Passengers table
        y -= 30
        p.setFont("Helvetica-Bold", 14)
        p.drawString(100, y, "Passengers:")
        y -= 20
        
        data = [["Seat", "Passenger Name", "Price (ETB)"]]
        for t in tickets:
            seat_num = t.seat_number
            row = (seat_num - 1) // 4 + 1
            letter_seat = chr(65 + ((seat_num - 1) % 4))
            seat_display = f"{row}{letter_seat}"
            
            data.append([seat_display, t.passenger_name, str(t.price)])
        
        table = Table(data, colWidths=[100, 200, 100])
        table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.grey),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
            ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
            ('GRID', (0, 0), (-1, -1), 1, colors.black),
        ]))
        
        table.wrapOn(p, width - 200, height)
        table.drawOn(p, 100, y - (len(data) * 20))
        
        p.showPage()
        p.save()
        
        buffer.seek(0)
        
        # Create response
        response = HttpResponse(buffer, content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="booking_{booking_ref}.pdf"'
        
        return response
        
    except Exception as e:
        return Response({
            'success': False,
            'message': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
@csrf_exempt
@require_http_methods(["GET"])
def test_api(request):
    """Test API endpoint"""
    return JsonResponse({
        'success': True,
        'message': 'API is working',
        'timestamp': timezone.now().isoformat(),
        'debug_info': {
            'query_params': dict(request.GET),
            'path': request.path
        }
    })
# ==================== SET LANGUAGE API ====================
@csrf_exempt
@require_http_methods(["POST"])
def set_language_api(request):
    """API endpoint for React to set language"""
    try:
        if not request.session.session_key:
            request.session.create()

        data = json.loads(request.body or "{}")
        language_code = data.get('language', 'en')

        valid_codes = ['en', 'am']
        if language_code not in valid_codes:
            return JsonResponse({'success': False, 'error': 'Invalid language code'}, status=400)

        from django.utils.translation import activate, get_language
        activate(language_code)
        request.session['django_language'] = language_code
        request.session.modified = True
        request.session.save()

        response = JsonResponse({
            'success': True,
            'message': f'Language changed to {language_code}',
            'current_language': get_language(),
            'session_language': request.session.get('django_language'),
        })

        response.set_cookie('django_language', language_code, max_age=31536000)
        return response
        
    except json.JSONDecodeError as e:
        print(f"🔤 LANGUAGE CHANGE ERROR: Invalid JSON - {e}")
        return JsonResponse({'success': False, 'error': 'Invalid JSON'})
    except Exception as e:
        print(f"🔤 LANGUAGE CHANGE ERROR: {e}")
        return JsonResponse({'success': False, 'error': str(e)})
# ==================== END OF FILE ====================
@api_view(['GET'])
def popular_routes(request):
    """
    Get popular routes with actual staff-set prices from published schedules
    """
    try:
        # Get published schedules to see actual staff-set prices
        published_schedules = Schedule.objects.filter(
            is_published=True,
            departure_time__gte=timezone.now()  # Only future schedules
        ).select_related('route', 'bus').order_by('-published_at')[:6]
        
        routes_data = []
        processed_routes = set()  # To avoid duplicates
        
        for schedule in published_schedules:
            route_key = f"{schedule.route.departure}-{schedule.route.destination}"
            
            if route_key not in processed_routes and len(routes_data) < 3:
                processed_routes.add(route_key)
                
                # Convert seat number to display format for availability check
                booked_seats = Ticket.objects.filter(
                    schedule=schedule,
                    is_seat_available=False
                ).count()
                
                routes_data.append({
                    'from': schedule.route.departure,
                    'to': schedule.route.destination,
                    'distance_km': schedule.route.distance_km if hasattr(schedule.route, 'distance_km') else None,
                    'price': float(schedule.price) if schedule.price else None,  # Staff-set price in ETB
                    'departure_time': schedule.departure_time.isoformat() if schedule.departure_time else None,
                    'bus_name': schedule.bus.bus_type if schedule.bus else 'Golden Bus',
                    'has_schedule': True,  # Flag to show price is available
                    'available_seats': schedule.available_seats - booked_seats if schedule.available_seats else 0,
                    'duration': str(schedule.arrival_time - schedule.departure_time).split('.')[0] if schedule.arrival_time and schedule.departure_time else None,
                    'schedule_id': schedule.id
                })
        
        # If no published schedules or less than 3, add featured routes
        if len(routes_data) < 3:
            # Add featured routes as fallback
            featured_routes = [
                {
                    'from': 'Addis Ababa',
                    'to': 'Bahir Dar',
                    'distance_km': 485,
                    'price': None,  # No price set by staff yet
                    'has_schedule': False,
                    'duration': '11h 18m'
                },
                {
                    'from': 'Addis Ababa',
                    'to': 'Dire Dawa',
                    'distance_km': 452,
                    'price': None,
                    'has_schedule': False,
                    'duration': '9h 10m'
                },
                {
                    'from': 'Bahir Dar',
                    'to': 'Gondar',
                    'distance_km': 168,
                    'price': None,
                    'has_schedule': False,
                    'duration': '3h 45m'
                }
            ]
            
            # Only add featured routes that aren't already in routes_data
            existing_routes = set(f"{r['from']}-{r['to']}" for r in routes_data)
            
            for route in featured_routes:
                route_key = f"{route['from']}-{route['to']}"
                if route_key not in existing_routes and len(routes_data) < 3:
                    routes_data.append(route)
        
        print(f"🔍 POPULAR ROUTES API: Returning {len(routes_data)} routes")
        for route in routes_data:
            print(f"  - {route['from']} → {route['to']}: Price={route['price']}, Has Schedule={route['has_schedule']}")
        
        return Response({
            'success': True,
            'routes': routes_data
        })
        
    except Exception as e:
        print(f"🔍 POPULAR ROUTES ERROR: {str(e)}")
        import traceback
        traceback.print_exc()
        return Response({
            'success': False,
            'message': str(e),
            'routes': []
        })
# fraud
def detect_and_log_fraud_attempt(user, id_type, user_fan=None, user_fin=None, 
                                 extracted_fan=None, extracted_fin=None, 
                                 passenger_name=None, extracted_name=None,
                                 ip_address=None, booking_reference=None, 
                                 request=None):
    """
    Detect and log potential fraud attempts to database
    """
    try:
        from core.models import FraudAttempt
        
        is_fraud = False
        fraud_type = None
        fraud_description = ""
        severity = 'medium'
        
        if id_type == 'national_id':
            # Case 1: User provided FAN but it doesn't match document FAN
            if user_fan and extracted_fan and user_fan != extracted_fan:
                is_fraud = True
                fraud_type = 'fan_mismatch'
                fraud_description = f"User FAN {user_fan} doesn't match document FAN {extracted_fan}"
                severity = 'high'
            
            # Case 2: User provided FIN but it doesn't match document FIN  
            elif user_fin and extracted_fin and user_fin != extracted_fin:
                is_fraud = True
                fraud_type = 'fin_mismatch'
                fraud_description = f"User FIN {user_fin} doesn't match document FIN {extracted_fin}"
                severity = 'high'
            
            # NEW CASE 3: Name mismatch (someone using someone else's ID)
            elif passenger_name and extracted_name and passenger_name != extracted_name:
                # Check if names are completely different (not just OCR errors)
                def names_are_different(name1, name2):
                    """Check if names are completely different people"""
                    name1_words = set(name1.lower().split())
                    name2_words = set(name2.lower().split())
                    common_words = name1_words.intersection(name2_words)
                    return len(common_words) == 0
                
                if names_are_different(passenger_name, extracted_name):
                    is_fraud = True
                    fraud_type = 'name_mismatch'
                    fraud_description = f"User name '{passenger_name}' doesn't match ID name '{extracted_name}'"
                    severity = 'critical'  # This is serious - using someone else's ID
        
        if is_fraud:
            # Get user agent if request is provided
            user_agent = None
            if request:
                user_agent = request.META.get('HTTP_USER_AGENT', '')
            
            # Create fraud attempt record
            fraud_attempt = FraudAttempt.objects.create(
                user=user,
                fraud_type=fraud_type,
                description=fraud_description,
                id_type=id_type,
                user_provided_fan=user_fan,
                user_provided_fin=user_fin,
                extracted_fan=extracted_fan,
                extracted_fin=extracted_fin,
                booking_reference=booking_reference,
                passenger_name=passenger_name,
                ip_address=ip_address,
                user_agent=user_agent,
                severity=severity,
                is_blocked=(severity in ['high', 'critical']),
                requires_review=True,
                review_status='pending'
            )
            
            # Calculate and save risk score
            fraud_attempt.calculate_risk_score()
            
            print(f"🚨🚨🚨 FRAUD LOGGED: {fraud_type}")
            print(f"🚨 User: {user.email}")
            print(f"🚨 Description: {fraud_description}")
            print(f"🚨 Fraud ID: {fraud_attempt.id}, Risk Score: {fraud_attempt.risk_score}")
            
            # ===== AUTO-BLOCK USER AFTER 3 FRAUD ATTEMPTS =====
            user_fraud_count = FraudAttempt.objects.filter(user=user).count()
            if user_fraud_count >= 3:
                print(f"🚨 AUTO-BLOCK: User has {user_fraud_count} fraud attempts")
                fraud_attempt.is_blocked = True
                fraud_attempt.review_status = 'confirmed'
                fraud_attempt.severity = 'critical'
                fraud_attempt.save()
                
                # Block the user account
                user.is_active = False  
                user.save()
                print(f"🚫 User {user.email} has been BLOCKED from system")
            
            return True, fraud_attempt
        
        return False, None
        
    except Exception as e:
        print(f"Error in fraud detection: {e}")
        import traceback
        traceback.print_exc()
        return False, None
@csrf_exempt
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def verify_id(request):
    """Handle ID verification for booking - WITH STRICT FAN/FIN MATCHING"""
    try:
        user = request.user
        # ===== CHECK IF USER IS BLOCKED =====
        if not user.is_active:
            print(f"🚫 BLOCKED USER ATTEMPT: {user.email} tried to verify ID")
            return Response({
                'success': False,
                'message': 'Your account has been blocked due to multiple fraud attempts.',
                'blocked': True,
                'contact_support': True,
                'support_email': 'busgolden00@gmail.com',
                'appeal_endpoint': '/api/submit-unblock-appeal/',
                'appeal_instructions': 'To appeal, send email to busgolden00@gmail.com OR use the appeal form with your email and explanation.'
            }, status=status.HTTP_403_FORBIDDEN)
        data = request.data
        
        print(f"📄 VERIFY-ID API CALL RECEIVED")
        print(f"📄 User: {user.id} - {user.email}")
        print(f"📄 Data keys: {list(data.keys())}")
        print(f"📄 Files received: {list(request.FILES.keys())}")
        
        # Extract ID verification data
        id_type = data.get('id_type')
        fan_number = data.get('fan_number')
        fin_number = data.get('fin_number')
        id_number = data.get('id_number')
        schedule_id = data.get('schedule_id')
        passenger_name = data.get('passenger_name')
        booking_reference = data.get('booking_reference')
        
        id_front = request.FILES.get('id_front')
        id_back = request.FILES.get('id_back')
        
        print(f"📄 ID Type: {id_type}")
        print(f"📄 Passenger Name: {passenger_name}")
        print(f"📄 Booking Ref: {booking_reference}")
        print(f"📄 FAN: {fan_number}")
        print(f"📄 FIN: {fin_number}")
        print(f"📄 ID Front: {'Yes' if id_front else 'No'}")
        print(f"📄 ID Back: {'Yes' if id_back else 'No'}")
        
        # ===== CRITICAL: Check for missing booking reference =====
        if not booking_reference:
            print("❌ ERROR: No booking_reference provided")
            return Response({
                'success': False,
                'message': 'Booking reference is required for verification'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # ===== Check if already verified for THIS booking session =====
        existing_booking_verification = IDVerification.objects.filter(
            user=user,
            booking_reference=booking_reference,
            verification_status='verified'
        ).first()
        
        if existing_booking_verification:
            print(f"⚠️ Already verified for booking {booking_reference}")
            return Response({
                'success': False,
                'message': 'ID already verified for this booking session',
                'verification_id': existing_booking_verification.id,
                'verification_status': 'verified'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # ===== BASIC VALIDATION =====
        if not id_type:
            return Response({
                'success': False,
                'message': 'ID type is required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Clean and validate based on ID type
        if id_type == 'national_id':
            if not fan_number or not fin_number:
                return Response({
                    'success': False,
                    'message': 'Both FAN and FIN numbers are required for National ID'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            # Clean the numbers
            fan_number = fan_number.strip().replace(' ', '').replace('-', '')
            fin_number = fin_number.strip().replace(' ', '').replace('-', '')
            
            # Validate FAN number: 16 digits
            if not re.match(r'^\d{16}$', fan_number):
                return Response({
                    'success': False,
                    'message': 'FAN number must be exactly 16 digits'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            # Validate FIN number: 12 digits
            if not re.match(r'^\d{12}$', fin_number):
                return Response({
                    'success': False,
                    'message': 'FIN number must be exactly 12 digits'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            # Use FAN as ID number
            id_number = fan_number
            
            # National ID requires both front and back images
            if not id_front or not id_back:
                return Response({
                    'success': False,
                    'message': 'Both front and back images of National ID are required'
                }, status=status.HTTP_400_BAD_REQUEST)
            
        elif id_type == 'passport':
            if not id_number:
                return Response({
                    'success': False,
                    'message': 'Passport number is required'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            id_number = id_number.strip().upper()
            
            # Ethiopian passport: 2 letters + 7 digits (9 characters)
            if not re.match(r'^[A-Z]{2}\d{7}$', id_number):
                return Response({
                    'success': False,
                    'message': 'Ethiopian passport must be 2 letters followed by 7 digits (e.g., ET1234567)'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            if not id_front:
                return Response({
                    'success': False,
                    'message': 'Passport image is required'
                }, status=status.HTTP_400_BAD_REQUEST)
            
        elif id_type == 'driver_license':
            if not id_number:
                return Response({
                    'success': False,
                    'message': "Driver's license number is required"
                }, status=status.HTTP_400_BAD_REQUEST)
            
            id_number = id_number.strip().upper()
            
            # Ethiopian driver license: 5-15 alphanumeric characters
            if not re.match(r'^[A-Z0-9]{5,15}$', id_number):
                return Response({
                    'success': False,
                    'message': "Driver's license number must be 5-15 alphanumeric characters"
                }, status=status.HTTP_400_BAD_REQUEST)
            
            if not id_front:
                return Response({
                    'success': False,
                    'message': "Driver's license image is required"
                }, status=status.HTTP_400_BAD_REQUEST)
        
        else:
            return Response({
                'success': False,
                'message': 'Invalid ID type'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # ===== FAN/FIN UNIQUENESS CHECK =====
        if id_type == 'national_id':
            # Check if FAN already exists for another user
            existing_fan = IDVerification.objects.filter(
                fan_number=fan_number,
                verification_status='verified'
            ).exclude(user=user).first()
            
            if existing_fan:
                print(f"⚠️ FRAUD ALERT: FAN {fan_number} already used by user {existing_fan.user.email}")
                return Response({
                    'success': False,
                    'message': 'This FAN number is already registered by another user',
                    'fraud_alert': True,
                    'existing_user': existing_fan.user.email[:3] + '***'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            # Check if FIN already exists for another user
            existing_fin = IDVerification.objects.filter(
                fin_number=fin_number,
                verification_status='verified'
            ).exclude(user=user).first()
            
            if existing_fin:
                print(f"⚠️ FRAUD ALERT: FIN {fin_number} already used by user {existing_fin.user.email}")
                return Response({
                    'success': False,
                    'message': 'This FIN number is already registered by another user',
                    'fraud_alert': True,
                    'existing_user': existing_fin.user.email[:3] + '***'
                }, status=status.HTTP_400_BAD_REQUEST)
        
        # ===== FILE VALIDATION =====
        allowed_types = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf']
        
        for file_name, file_obj in [('ID Front', id_front), ('ID Back', id_back)]:
            if file_obj:
                if file_obj.content_type not in allowed_types:
                    return Response({
                        'success': False,
                        'message': f'{file_name} must be JPG, PNG, or PDF format'
                    }, status=status.HTTP_400_BAD_REQUEST)
                
                if file_obj.size > 5 * 1024 * 1024:
                    return Response({
                        'success': False,
                        'message': f'{file_name} too large. Maximum size is 5MB'
                    }, status=status.HTTP_400_BAD_REQUEST)
                
                print(f"📄 File validated: {file_name} - Type: {file_obj.content_type}, Size: {file_obj.size} bytes")
        
        # ===== STEP 1: STRICT OCR EXTRACTION AND FAN/FIN VERIFICATION =====
        verification_status = 'pending'
        verification_notes = []
        ocr_results = {}
        front_text = ""
        back_text = ""
        
        # Extract text from both images
        if id_front and 'image' in id_front.content_type:
            from .ocr_utils import extract_text_from_image
            front_text = extract_text_from_image(id_front)
            print(f"🔤 Front text extracted: {len(front_text)} characters")
            if front_text:
                print(f"🔤 Sample (first 200 chars): {front_text[:200]}")
        
        if id_back and 'image' in id_back.content_type:
            from .ocr_utils import extract_text_from_image
            back_text = extract_text_from_image(id_back)
            print(f"🔤 Back text extracted: {len(back_text)} characters")
            if back_text:
                print(f"🔤 Sample (first 200 chars): {back_text[:200]}")
        
        # ===== STEP 1 FIX: STRICT NUMBER MATCHING FOR FAN/FIN =====
        def extract_all_numbers(text):
            """Extract all numbers from OCR text, grouped by length"""
            if not text:
                return {}
            
            # Clean text
            clean_text = text.replace(' ', '').replace('\n', '').replace('\r', '')
            
            # Find all sequences of digits
            all_numbers = re.findall(r'\d+', clean_text)
            
            # Group by length
            numbers_by_length = {}
            for num in all_numbers:
                length = len(num)
                if length not in numbers_by_length:
                    numbers_by_length[length] = []
                numbers_by_length[length].append(num)
            
            return numbers_by_length
        
        def strict_number_match(user_number, extracted_numbers, number_type="FIN"):
            """
            Strict verification that user-provided number matches what's actually in the document
            Returns: (is_match, matched_number, confidence)
            """
            if not user_number:
                return False, None, 0.0
            
            # Clean user number
            user_clean = user_number.replace(' ', '').replace('-', '')
            
            # Check all extracted numbers
            for extracted in extracted_numbers:
                if extracted == user_clean:
                    return True, extracted, 1.0  # Perfect match
                
                # Calculate similarity for partial matches
                if len(extracted) == len(user_clean):
                    matches = sum(1 for a, b in zip(extracted, user_clean) if a == b)
                    similarity = matches / len(user_clean)
                    
                    if similarity >= 0.8:  # 80% similar (allows 2-3 digit OCR errors for 12-digit FIN)
                        return True, extracted, similarity
            
            return False, None, 0.0
        
        # Extract numbers from front and back
        front_numbers = extract_all_numbers(front_text)
        back_numbers = extract_all_numbers(back_text)
        
        print(f"🔢 Front numbers by length: {front_numbers}")
        print(f"🔢 Back numbers by length: {back_numbers}")
        
        # ===== STRICT FAN VERIFICATION =====
        fan_verified = False
        fan_match_info = None
        
        if id_type == 'national_id' and fan_number:
            # Look for 16-digit numbers in front (FAN is usually on front)
            front_16_digit = front_numbers.get(16, [])
            back_16_digit = back_numbers.get(16, [])
            
            all_16_digit = front_16_digit + back_16_digit
            
            print(f"🔍 Looking for FAN {fan_number} in 16-digit numbers: {all_16_digit}")
            
            fan_match, matched_fan, confidence = strict_number_match(fan_number, all_16_digit, "FAN")
            
            if fan_match:
                verification_notes.append(f"✅ FAN verified (confidence: {confidence:.1%})")
                ocr_results['fan_verified'] = True
                ocr_results['matched_fan'] = matched_fan
                ocr_results['fan_confidence'] = confidence
                fan_verified = True
                fan_match_info = f"Matched: {matched_fan}"
            else:
                verification_notes.append(f"❌ FAN NOT FOUND - Document has: {all_16_digit}")
                ocr_results['fan_verified'] = False
                ocr_results['available_fan_numbers'] = all_16_digit
                
                # ===== FRAUD DETECTION for FAN mismatch =====
                print("🚨 Potential fraud detected - FAN mismatch...")
                
                # Get IP address
                ip_address = request.META.get('REMOTE_ADDR', '')
                
                # Extract the FAN that WAS found in the document
                extracted_fan = all_16_digit[0] if all_16_digit else None
                extracted_fin = None  # We don't know FIN yet
                
                # Log the fraud attempt
                fraud_detected, fraud_record = detect_and_log_fraud_attempt(
                    user=user,
                    id_type=id_type,
                    user_fan=fan_number,
                    user_fin=fin_number,
                    extracted_fan=extracted_fan,
                    extracted_fin=extracted_fin,
                    passenger_name=passenger_name,
                    ip_address=ip_address,
                    booking_reference=booking_reference,
                    request=request
                )
                
                return Response({
                    'success': False,
                    'message': 'FAN number does not match the ID document',
                    'security_issue': True,
                    'fraud_alert': fraud_detected,
                    'details': f'Your FAN: {fan_number}\nDocument FAN numbers: {", ".join(all_16_digit) if all_16_digit else "None found"}',
                    'user_action': 'Please check: 1) Are you using the correct Ethiopian National ID? 2) Is the FAN number correct? 3) Upload clearer images'
                }, status=status.HTTP_400_BAD_REQUEST)
        
        # ===== STRICT FIN VERIFICATION =====
        fin_verified = False
        fin_match_info = None
        
        if id_type == 'national_id' and fin_number:
            # Look for numbers CLOSE to 12 digits (OCR errors)
            fin_candidates = []
            
            # Check front for numbers 11-14 digits long
            for length in range(11, 15):  # 11, 12, 13, 14
                front_candidates = front_numbers.get(length, [])
                back_candidates = back_numbers.get(length, [])
                fin_candidates.extend(front_candidates + back_candidates)
            
            print(f"🔍 Looking for FIN {fin_number} in candidates: {fin_candidates}")
            
            if fin_candidates:
                fin_match, matched_fin, confidence = strict_number_match(fin_number, fin_candidates, "FIN")
                
                if fin_match:
                    verification_notes.append(f"✅ FIN verified (confidence: {confidence:.1%})")
                    ocr_results['fin_verified'] = True
                    ocr_results['matched_fin'] = matched_fin
                    ocr_results['fin_confidence'] = confidence
                    fin_verified = True
                    fin_match_info = f"Matched: {matched_fin}"
                else:
                    verification_notes.append(f"❌ FIN NOT FOUND - Candidates: {fin_candidates}")
                    ocr_results['fin_verified'] = False
                    ocr_results['available_fin_candidates'] = fin_candidates
                    
                    # ===== FRAUD DETECTION for FIN mismatch =====
                    print("🚨 Potential fraud detected - FIN mismatch...")
                    
                    # Get IP address
                    ip_address = request.META.get('REMOTE_ADDR', '')
                    
                    # Extract the FIN that WAS found in the document
                    extracted_fin = fin_candidates[0] if fin_candidates else None
                    extracted_fan = all_16_digit[0] if 'all_16_digit' in locals() and all_16_digit else None
                    
                    # Log the fraud attempt
                    fraud_detected, fraud_record = detect_and_log_fraud_attempt(
                        user=user,
                        id_type=id_type,
                        user_fan=fan_number,
                        user_fin=fin_number,
                        extracted_fan=extracted_fan,
                        extracted_fin=extracted_fin,
                        passenger_name=passenger_name,
                        ip_address=ip_address,
                        booking_reference=booking_reference,
                        request=request
                    )
                    
                    return Response({
                        'success': False,
                        'message': 'FIN number does not match the ID document',
                        'security_issue': True,
                        'fraud_alert': fraud_detected,
                        'details': f'Your FIN: {fin_number}\nDocument contains different FIN: {extracted_fin}',
                        'user_action': 'Please use your own Ethiopian National ID. This attempt has been logged for security review.',
                        'requires_manual_review': True
                    }, status=status.HTTP_400_BAD_REQUEST)
            else:
                verification_notes.append(f"❌ NO FIN CANDIDATES FOUND in document")
                ocr_results['fin_verified'] = False
                
                return Response({
                    'success': False,
                    'message': 'Could not find FIN number in ID document',
                    'security_issue': True,
                    'details': f'No 11-14 digit numbers found in the document. Your FIN: {fin_number}',
                    'user_action': 'Please: 1) Check that you uploaded BOTH sides of Ethiopian National ID 2) Ensure images are clear 3) FIN should be visible on the ID'
                }, status=status.HTTP_400_BAD_REQUEST)
        
        # ===== STEP 2: STRICT NAME MATCHING - REJECT IF NAMES DON'T MATCH =====
        if fan_verified and fin_verified and passenger_name:
            from .ocr_utils import extract_personal_info
            
            # Extract name from OCR text
            combined_text = front_text + "\n" + back_text
            extracted_info = extract_personal_info(combined_text)
            extracted_name = extracted_info.get('name', '')
            
            if extracted_name:
                # Clean the extracted name (remove "s " prefix if present)
                if extracted_name.startswith('s '):
                    extracted_name = extracted_name[2:].strip()
                
                print(f"🔤 Cleaned extracted name: '{extracted_name}'")
                print(f"🔤 Passenger name: '{passenger_name}'")
                
                # Simple name similarity check
                def name_similarity(name1, name2):
                    """Check if names are similar"""
                    name1_clean = name1.lower().strip()
                    name2_clean = name2.lower().strip()
                    
                    # Split into words
                    words1 = set(name1_clean.split())
                    words2 = set(name2_clean.split())
                    
                    # Look for common words (at least 3 letters)
                    common_words = [w for w in words1 if len(w) >= 3 and w in words2]
                    
                    print(f"  Words comparison: {words1} vs {words2}")
                    print(f"  Common words: {common_words}")
                    
                    return len(common_words) > 0
                
                if name_similarity(passenger_name, extracted_name):
                    verification_notes.append(f"✅ Name matches: {extracted_name}")
                    ocr_results['name_match'] = True
                    ocr_results['extracted_name'] = extracted_name
                else:
                    verification_notes.append(f"❌ NAME MISMATCH - Document: {extracted_name}, User: {passenger_name}")
                    ocr_results['name_match'] = False
                    ocr_results['extracted_name'] = extracted_name
                    
                    # ===== CRITICAL: REJECT IF NAMES DON'T MATCH + FRAUD DETECTION =====
                    print("🚨 Potential fraud detected - Name mismatch...")
                    
                    # Get IP address
                    ip_address = request.META.get('REMOTE_ADDR', '')
                    
                    # Log the fraud attempt for name mismatch
                    fraud_detected, fraud_record = detect_and_log_fraud_attempt(
                        user=user,
                        id_type=id_type,
                        user_fan=fan_number,
                        user_fin=fin_number,
                        extracted_fan=fan_number if fan_verified else None,
                        extracted_fin=fin_number if fin_verified else None,
                        passenger_name=passenger_name,
                        extracted_name=extracted_name,
                        ip_address=ip_address,
                        booking_reference=booking_reference,
                        request=request
                    )
                    
                    return Response({
                        'success': False,
                        'message': 'ID document does not match passenger name',
                        'security_issue': True,
                        'fraud_alert': fraud_detected,
                        'details': f'ID belongs to: {extracted_name}\nYou entered: {passenger_name}',
                        'user_action': 'Please: 1) Use your own ID 2) Enter the correct name matching the ID 3) If booking for someone else, they need to verify their own ID'
                    }, status=status.HTTP_400_BAD_REQUEST)
            else:
                verification_notes.append("⚠️ Could not extract name from document")
                ocr_results['name_match'] = None
        
        # ===== STEP 3: DOCUMENT CONSISTENCY CHECK =====
        print("🔍 STEP 3: Checking front/back document consistency...")
        
        # Reset file pointers first
        id_front.seek(0)
        id_back.seek(0)
        
        # Import the consistency check function
        from .ocr_utils import check_id_document_consistency
        
        is_consistent, consistency_message, consistency_score = check_id_document_consistency(
            id_front, 
            id_back, 
            fan_number if id_type == 'national_id' else None,
            fin_number if id_type == 'national_id' else None
        )
        
        print(f"📊 Consistency check: {is_consistent}, Score: {consistency_score}, Message: {consistency_message}")
        
        if not is_consistent:
            return Response({
                'success': False,
                'message': 'ID document verification failed',
                'security_issue': True,
                'details': consistency_message,
                'user_action': 'Please upload clear images of the same Ethiopian National ID (front and back)'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Add to verification notes
        verification_notes.append(f"✅ Document consistency: {consistency_message} (score: {consistency_score:.1f})")
        
        # ===== DECIDE VERIFICATION STATUS =====
        if id_type == 'national_id':
            if fan_verified and fin_verified:
                verification_status = 'verified'
                verification_notes.append("✅ FAN and FIN both verified successfully")
            else:
                verification_status = 'pending'
                verification_notes.append("⚠️ FAN/FIN verification incomplete")
        
        # ===== CREATE VERIFICATION RECORD =====
        id_verification = IDVerification.objects.create(
            user=user,
            id_type=id_type,
            id_number=id_number,
            passenger_name=passenger_name,
            booking_reference=booking_reference,
            full_name=passenger_name or f"{user.first_name} {user.last_name}".strip(),
            fan_number=fan_number if id_type == 'national_id' else None,
            fin_number=fin_number if id_type == 'national_id' else None,
            verification_status=verification_status,
            verification_source='booking_session',
            rejection_reason='\n'.join(verification_notes) if verification_status != 'verified' else None,
            notes=f"Booking: {booking_reference}\nVerification Notes: {' | '.join(verification_notes)}\nOCR Results: {ocr_results}\nConsistency Score: {consistency_score}"
        )
        
        # Save uploaded files
        import uuid
        
        if id_type == 'national_id':
            if id_front:
                filename = f"national_id_front_{uuid.uuid4().hex[:8]}_{id_front.name}"
                id_verification.id_front_image.save(filename, id_front)
            
            if id_back:
                filename = f"national_id_back_{uuid.uuid4().hex[:8]}_{id_back.name}"
                id_verification.id_back_image.save(filename, id_back)
                
        elif id_type == 'passport':
            if id_front:
                filename = f"passport_{uuid.uuid4().hex[:8]}_{id_front.name}"
                id_verification.passport_image.save(filename, id_front)
            id_verification.passport_number = id_number
                
        elif id_type == 'driver_license':
            if id_front:
                filename = f"drivers_license_{uuid.uuid4().hex[:8]}_{id_front.name}"
                id_verification.drivers_license_image.save(filename, id_front)
            id_verification.license_number = id_number
        
        # Mark as verified if status is verified
        if verification_status == 'verified':
            id_verification.verified_at = timezone.now()
            id_verification.verified_by = user
            id_verification.valid_until = timezone.now() + timedelta(hours=24)
        
        id_verification.save()
        
        # ===== RETURN RESPONSE =====
        if verification_status == 'verified':
            response_data = {
                'success': True,
                'message': '✅ ID verification successful for this booking!',
                'verification_id': id_verification.id,
                'verification_status': 'verified',
                'verification_scope': 'booking_session',
                'valid_until': id_verification.valid_until.isoformat() if id_verification.valid_until else None,
                'verification_notes': verification_notes,
                'ocr_results': ocr_results,
                'consistency_score': consistency_score,
                'session_data': {
                    'booking_reference': booking_reference,
                    'passenger_name': passenger_name,
                    'verified_at': timezone.now().isoformat()
                }
            }
            
            return Response(response_data)
        else:
            return Response({
                'success': False,
                'message': '🔄 ID verification requires manual review',
                'verification_id': id_verification.id,
                'verification_status': 'pending',
                'verification_notes': verification_notes,
                'requires_staff_review': True,
                'review_reason': 'FAN/FIN verification incomplete'
            })
        
    except Exception as e:
        print(f"❌❌❌ CRITICAL ERROR in verify_id:")
        print(f"❌ Error type: {type(e).__name__}")
        print(f"❌ Error message: {str(e)}")
        import traceback
        traceback.print_exc()
        
        return Response({
            'success': False,
            'message': f'Server error: {str(e)[:100]}...',
            'error_type': 'server'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
#==================== CHECK ID STATUS VIEW ====================       
@csrf_exempt
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def check_id_status(request):
    """Check user's ID verification status - UPDATED FOR SESSION-BASED VERIFICATION"""
    try:
        user = request.user
        
        # Get booking reference from query parameters
        booking_reference = request.GET.get('booking_reference')
        passenger_name = request.GET.get('passenger_name')
        
        print(f"🔍 Checking ID status: User={user.id}, Booking={booking_reference}, Passenger={passenger_name}")
        
        # ===== IMPORTANT: Check session-based verification first =====
        if booking_reference:
            # Check for verified ID for THIS specific booking session
            booking_verification = IDVerification.objects.filter(
                user=user,
                booking_reference=booking_reference,
                verification_status='verified'
            ).order_by('-verified_at').first()
            
            if booking_verification:
                # Check if verification is still valid (not expired)
                is_expired = False
                if booking_verification.valid_until:
                    is_expired = timezone.now() > booking_verification.valid_until
                
                if not is_expired:
                    print(f"✅ Found valid session verification for booking {booking_reference}")
                    return Response({
                        'success': True,
                        'id_verified': True,
                        'verification_type': 'session_based',
                        'verification_id': booking_verification.id,
                        'id_type': booking_verification.id_type,
                        'id_number': booking_verification.id_number,
                        'passenger_name': booking_verification.passenger_name,
                        'booking_reference': booking_verification.booking_reference,
                        'verified_at': booking_verification.verified_at.isoformat() if booking_verification.verified_at else None,
                        'valid_until': booking_verification.valid_until.isoformat() if booking_verification.valid_until else None,
                        'verification_source': booking_verification.verification_source,
                        'message': 'ID verified for this booking session'
                    })
                else:
                    print(f"⚠️ Session verification expired for booking {booking_reference}")
                    return Response({
                        'success': True,
                        'id_verified': False,
                        'verification_type': 'expired',
                        'message': 'Previous ID verification has expired. Please verify again.'
                    })
        
        # ===== Fallback: Check for any verified ID (for backward compatibility) =====
        # First check if user has any verified ID verification
        id_verification = IDVerification.objects.filter(
            user=user,
            verification_status='verified'
        ).order_by('-verified_at').first()
        
        if id_verification:
            # Check if it's a permanent verification or session-based
            verification_type = 'permanent' if not id_verification.booking_reference else 'session_based'
            
            return Response({
                'success': True,
                'id_verified': True,
                'verification_type': verification_type,
                'id_type': id_verification.id_type,
                'id_number': id_verification.id_number,
                'full_name': id_verification.full_name,
                'phone_number': id_verification.phone_number,
                'fan_number': id_verification.fan_number,
                'fin_number': id_verification.fin_number,
                'verification_date': id_verification.verified_at.isoformat() if id_verification.verified_at else None,
                'verification_id': id_verification.id,
                'message': 'ID is verified',
                'notes': id_verification.notes,
                'warning': 'This is a general verification. For booking, session-specific verification is required.'
            })
        else:
            # Check if user has a pending verification
            pending_verification = IDVerification.objects.filter(
                user=user,
                verification_status='pending'
            ).order_by('-created_at').first()
            
            if pending_verification:
                return Response({
                    'success': True,
                    'id_verified': False,
                    'id_type': pending_verification.id_type,
                    'id_number': pending_verification.id_number,
                    'verification_status': 'pending',
                    'verification_id': pending_verification.id,
                    'message': 'ID verification is pending review',
                    'notes': pending_verification.notes
                })
            
            # Check if user has ID info in user model (for backward compatibility)
            if hasattr(user, 'id_verified') and user.id_verified and user.id_type and user.id_number:
                return Response({
                    'success': True,
                    'id_verified': True,
                    'verification_type': 'legacy',
                    'id_type': user.id_type,
                    'id_number': user.id_number,
                    'verification_date': user.id_verification_date.isoformat() if hasattr(user, 'id_verification_date') and user.id_verification_date else None,
                    'message': 'ID is verified (legacy system)',
                    'note': 'This is legacy user model data. Session-based verification required for booking.'
                })
            else:
                return Response({
                    'success': True,
                    'id_verified': False,
                    'message': 'ID not verified yet'
                })
            
    except Exception as e:
        print(f"❌ Error checking ID status: {str(e)}")
        return Response({
            'success': False,
            'message': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
#  
@csrf_exempt
@api_view(['POST'])
def submit_unblock_appeal(request):
    """Allow blocked users to submit appeal (uses review_notes field)"""
    try:
        data = request.data
        email = data.get('email')
        appeal_text = data.get('appeal_text')
        
        print(f"📝 UNBLOCK APPEAL: Email={email}, Text length={len(appeal_text) if appeal_text else 0}")
        print(f"📝 Request data: {data}")
        print(f"📝 User making request: {request.user if request.user.is_authenticated else 'Anonymous'}")
        
        if not email or not appeal_text:
            print(f"❌ Missing data: email={email}, appeal_text={'present' if appeal_text else 'missing'}")
            return Response({
                'success': False,
                'message': 'Email and appeal text are required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Find user
        try:
            user = User.objects.get(email=email)
            print(f"✅ User found: {user.id} - {user.email} - is_active={user.is_active}")
        except User.DoesNotExist:
            print(f"❌ User not found with email: {email}")
            return Response({
                'success': False,
                'message': 'User not found'
            }, status=status.HTTP_404_NOT_FOUND)
        
        # Check if user is actually blocked
        print(f"🔍 Checking user status: is_active={user.is_active}")
        if user.is_active:
            print(f"⚠️ User is NOT blocked (is_active=True)")
            return Response({
                'success': False,
                'message': 'Your account is not blocked'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Find ALL fraud attempts for this user
        fraud_attempts = FraudAttempt.objects.filter(user=user).order_by('-detected_at')
        print(f"🔍 Fraud attempts found: {fraud_attempts.count()}")
        
        if not fraud_attempts.exists():
            print(f"❌ No fraud record found for user {user.email}")
            return Response({
                'success': False,
                'message': 'No fraud record found'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Update the latest fraud attempt with appeal in review_notes
        latest_fraud = fraud_attempts.first()
        print(f"✅ Latest fraud attempt: ID={latest_fraud.id}, Type={latest_fraud.fraud_type}")
        
        # Create appeal message
        appeal_message = f"""
=== USER APPEAL SUBMITTED ===
Date: {timezone.now().strftime('%Y-%m-%d %H:%M:%S')}
User: {user.email}
User ID: {user.id}

APPEAL TEXT:
{appeal_text}

Previous notes:
{latest_fraud.review_notes or 'None'}
"""
        
        latest_fraud.review_notes = appeal_message
        latest_fraud.review_status = 'pending'  # Reset to pending for review
        latest_fraud.requires_review = True
        latest_fraud.save()
        
        print(f"📝 Appeal saved to FraudAttempt ID: {latest_fraud.id}")
        
        # Send email to admin (busgolden00@gmail.com)
        try:
            send_mail(
                subject=f'🚨 GoldenBus - User Appeal: {user.email}',
                message=f"""User {user.email} has submitted an appeal to be unblocked.

📝 APPEAL TEXT:
{appeal_text}

📊 FRAUD DETAILS:
- Type: {latest_fraud.get_fraud_type_display()}
- Description: {latest_fraud.description}
- Risk Score: {latest_fraud.risk_score}
- Total Fraud Attempts: {fraud_attempts.count()}
- Blocked: {latest_fraud.is_blocked}

👤 USER INFO:
- Name: {user.get_full_name() or 'Not provided'}
- Phone: {user.phone or 'Not provided'}
- Registered: {user.date_joined.strftime('%Y-%m-%d')}

🔍 REVIEW IN ADMIN:
https://golden-bus-backend.onrender.com/admin/core/fraudattempt/{latest_fraud.id}/change/

⚠️ Action required: Review appeal and update review_status accordingly.
""",
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=['busgolden00@gmail.com'],  # Your admin email
                fail_silently=True,
            )
            print(f"📧 Email sent to busgolden00@gmail.com")
        except Exception as email_error:
            print(f"📧 Email error: {email_error}")
        
        return Response({
            'success': True,
            'message': '✅ Appeal submitted successfully! Admin will review within 24 hours.',
            'appeal_id': latest_fraud.id,
            'contact_email': 'busgolden00@gmail.com',
            'instructions': 'You will receive an email once your appeal is reviewed.'
        })
        
    except Exception as e:
        print(f"❌❌❌ CRITICAL APPEAL ERROR: {e}")
        import traceback
        traceback.print_exc()
        return Response({
            'success': False,
            'message': 'Server error. Please try again or email busgolden00@gmail.com'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def check_user_status(request):
    """
    Check if user is active/blocked.
    Enforces deactivation across all user types including staff/admin.
    """
    try:
        user = request.user

        fraud_attempts = FraudAttempt.objects.filter(
            user=user,
            is_blocked=True,
            review_status='confirmed'
        ).order_by('-detected_at').first()

        is_blocked = (not user.is_active) or bool(fraud_attempts and fraud_attempts.is_blocked)

        response_data = {
            'success': True,
            'user_id': user.id,
            'email': user.email,
            'is_active': user.is_active,
            'is_blocked': is_blocked,
            'can_book': not is_blocked,
            'fraud_blocked': fraud_attempts is not None,
            'blocked_reason': fraud_attempts.description if fraud_attempts else None,
            'user_type': user.user_type,
            'is_staff': user.is_staff,
            'is_superuser': user.is_superuser,
        }

        if is_blocked:
            return Response(response_data, status=status.HTTP_403_FORBIDDEN)

        return Response(response_data)

    except Exception as e:
        return Response({
            'success': False,
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_pending_appeals(request):
    """Get all pending fraud appeals for admin review - ADMIN ONLY"""
    try:
        if not _is_admin_user(request.user):
            return Response({
                'success': False,
                'message': 'Access denied. Admin access required.'
            }, status=status.HTTP_403_FORBIDDEN)

        pending_frauds = FraudAttempt.objects.filter(
            requires_review=True,
            review_status='pending'
        ).select_related('user').order_by('-detected_at')

        appeals_list = []
        for fraud in pending_frauds:
            appeal_text = fraud.appeal_text or 'No appeal text'
            if (not fraud.appeal_text) and fraud.review_notes and 'APPEAL TEXT:' in fraud.review_notes:
                try:
                    appeal_text = fraud.review_notes.split('APPEAL TEXT:')[1].split('\n\nPrevious notes:')[0].strip()
                except Exception:
                    appeal_text = fraud.review_notes

            appeals_list.append({
                'id': fraud.id,
                'user_id': fraud.user.id,
                'user_email': fraud.user.email,
                'fraud_type': fraud.get_fraud_type_display(),
                'description': fraud.description,
                'detected_at': fraud.detected_at,
                'severity': fraud.severity,
                'risk_score': fraud.risk_score,
                'is_blocked': fraud.is_blocked,
                'appeal_status': fraud.appeal_status,
                'review_notes': fraud.review_notes,
                'appeal_text': appeal_text,
                'user_info': {
                    'name': fraud.user.get_full_name(),
                    'phone': fraud.user.phone,
                    'date_joined': fraud.user.date_joined,
                    'is_active': fraud.user.is_active
                }
            })

        return Response({
            'success': True,
            'pending_appeals_count': pending_frauds.count(),
            'appeals': appeals_list
        })

    except Exception as e:
        return Response({
            'success': False,
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def admin_review_appeal(request, fraud_id):
    """Approve or reject a pending fraud appeal - ADMIN ONLY"""
    if not _is_admin_user(request.user):
        return Response({
            'success': False,
            'message': 'Access denied. Admin access required.'
        }, status=status.HTTP_403_FORBIDDEN)

    fraud = get_object_or_404(FraudAttempt, pk=fraud_id)
    action = (request.data.get('action') or '').strip().lower()
    admin_notes = (request.data.get('admin_notes') or '').strip()

    if action not in ('approve', 'reject'):
        return Response({
            'success': False,
            'message': "Action must be 'approve' or 'reject'"
        }, status=status.HTTP_400_BAD_REQUEST)

    if action == 'approve':
        fraud.user.is_active = True
        fraud.user.save()
        fraud.appeal_status = 'approved'
        fraud.review_status = 'false_positive'
        fraud.is_blocked = False
        fraud.requires_review = False
        fraud.resolved_at = timezone.now()
    else:
        fraud.appeal_status = 'rejected'
        fraud.review_status = 'confirmed'
        fraud.is_blocked = True
        fraud.requires_review = False

    fraud.appeal_review_notes = admin_notes or f"Reviewed by {request.user.username}"
    fraud.reviewed_by = request.user
    fraud.reviewed_at = timezone.now()
    fraud.save()

    return Response({
        'success': True,
        'message': f'Appeal {action}d successfully',
        'appeal_id': fraud.id,
        'appeal_status': fraud.appeal_status,
    })


# ==================== ADMIN STAFF MANAGEMENT API ====================

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def admin_staff_list_create(request):
    """List or create staff/admin accounts - ADMIN ONLY"""
    if not _is_admin_user(request.user):
        return Response({
            'success': False,
            'message': 'Access denied. Admin access required.'
        }, status=status.HTTP_403_FORBIDDEN)

    if request.method == 'GET':
        staff_users = User.objects.filter(
            Q(user_type__in=['staff', 'admin']) | Q(is_staff=True) | Q(is_superuser=True)
        ).order_by('-is_superuser', 'user_type', 'username')
        return Response({
            'success': True,
            'staff': [_serialize_auth_user(u) for u in staff_users],
        })

    data = request.data
    username = (data.get('username') or '').strip()
    email = (data.get('email') or '').strip()
    password = data.get('password') or ''
    first_name = (data.get('first_name') or '').strip()
    last_name = (data.get('last_name') or '').strip()
    phone = (data.get('phone') or '').strip()
    address = (data.get('address') or '').strip()
    requested_role = (data.get('user_type') or 'staff').strip().lower()
    requested_superuser = bool(data.get('is_superuser', False))

    if not username or not email or not password:
        return Response({
            'success': False,
            'message': 'Username, email, and password are required'
        }, status=status.HTTP_400_BAD_REQUEST)

    if requested_role not in ('staff', 'admin'):
        return Response({
            'success': False,
            'message': "Staff role must be 'staff' or 'admin'"
        }, status=status.HTTP_400_BAD_REQUEST)

    if (requested_role == 'admin' or requested_superuser) and not request.user.is_superuser:
        return Response({
            'success': False,
            'message': 'Only a Super Admin can create Admin or Superuser accounts.'
        }, status=status.HTTP_403_FORBIDDEN)

    if User.objects.filter(username__iexact=username).exists():
        return Response({
            'success': False,
            'message': 'Username is already taken'
        }, status=status.HTTP_400_BAD_REQUEST)

    if User.objects.filter(email__iexact=email).exists():
        return Response({
            'success': False,
            'message': 'Email is already registered'
        }, status=status.HTTP_400_BAD_REQUEST)

    temp_user = User(username=username, email=email, first_name=first_name, last_name=last_name)
    try:
        validate_password(password, user=temp_user)
    except ValidationError as exc:
        return Response({
            'success': False,
            'message': ' '.join(exc.messages)
        }, status=status.HTTP_400_BAD_REQUEST)

    new_staff = User.objects.create_user(
        username=username,
        email=email,
        password=password,
        first_name=first_name,
        last_name=last_name,
        phone=phone,
        address=address,
        user_type=requested_role,
        is_staff=True,
        is_superuser=(requested_superuser and request.user.is_superuser),
        is_active=True,
    )

    return Response({
        'success': True,
        'message': f"Staff account '{new_staff.username}' created successfully.",
        'user': _serialize_auth_user(new_staff),
    }, status=status.HTTP_201_CREATED)


@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def admin_staff_detail(request, user_id):
    """Activate/deactivate or update role/details for a staff member - ADMIN ONLY"""
    if not _is_admin_user(request.user):
        return Response({
            'success': False,
            'message': 'Access denied. Admin access required.'
        }, status=status.HTTP_403_FORBIDDEN)

    target = get_object_or_404(User, pk=user_id)

    if target.is_superuser and not request.user.is_superuser:
        return Response({
            'success': False,
            'message': 'Only a Super Admin can modify a Superuser account.'
        }, status=status.HTTP_403_FORBIDDEN)

    data = request.data
    if 'is_active' in data:
        new_active = bool(data.get('is_active'))
        if target.id == request.user.id and not new_active:
            return Response({
                'success': False,
                'message': 'You cannot deactivate your own account.'
            }, status=status.HTTP_400_BAD_REQUEST)
        target.is_active = new_active

    if 'user_type' in data:
        new_role = (data.get('user_type') or '').strip().lower()
        if new_role not in ('customer', 'staff', 'admin'):
            return Response({
                'success': False,
                'message': 'Invalid user_type'
            }, status=status.HTTP_400_BAD_REQUEST)
        if (new_role == 'admin' or target.user_type == 'admin') and not request.user.is_superuser:
            return Response({
                'success': False,
                'message': 'Only a Super Admin can assign or revoke the Admin role.'
            }, status=status.HTTP_403_FORBIDDEN)
        if target.id == request.user.id and new_role != target.user_type:
            return Response({
                'success': False,
                'message': 'You cannot change your own role.'
            }, status=status.HTTP_400_BAD_REQUEST)
        target.user_type = new_role
        target.is_staff = new_role in ('staff', 'admin')

    for field in ('first_name', 'last_name', 'phone', 'address'):
        if field in data:
            setattr(target, field, str(data.get(field) or '').strip())

    target.save()

    if not target.is_active:
        Token.objects.filter(user=target).delete()

    return Response({
        'success': True,
        'message': f"Updated account '{target.username}'.",
        'user': _serialize_auth_user(target),
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def admin_staff_reset_password(request, user_id):
    """Reset password for a staff member - ADMIN ONLY"""
    if not _is_admin_user(request.user):
        return Response({
            'success': False,
            'message': 'Access denied. Admin access required.'
        }, status=status.HTTP_403_FORBIDDEN)

    target = get_object_or_404(User, pk=user_id)
    if target.is_superuser and not request.user.is_superuser:
        return Response({
            'success': False,
            'message': 'Only a Super Admin can reset a Superuser password.'
        }, status=status.HTTP_403_FORBIDDEN)

    new_password = request.data.get('new_password') or ''
    if not new_password:
        return Response({
            'success': False,
            'message': 'New password is required'
        }, status=status.HTTP_400_BAD_REQUEST)

    try:
        validate_password(new_password, user=target)
    except ValidationError as exc:
        return Response({
            'success': False,
            'message': ' '.join(exc.messages)
        }, status=status.HTTP_400_BAD_REQUEST)

    target.set_password(new_password)
    target.save()
    Token.objects.filter(user=target).delete()

    return Response({
        'success': True,
        'message': f"Password reset successfully for '{target.username}'."
    })


# ==================== STAFF OPERATIONS API ====================

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def staff_overview_api(request):
    """Staff dashboard summary metrics - STAFF / ADMIN ONLY"""
    if not _is_staff_user(request.user):
        return Response({
            'success': False,
            'message': 'Access denied. Staff permissions required.'
        }, status=status.HTTP_403_FORBIDDEN)

    from core.models import Checkin
    now = timezone.now()
    today = now.date()

    return Response({
        'success': True,
        'stats': {
            'total_schedules': Schedule.objects.count(),
            'published_schedules': Schedule.objects.filter(is_published=True).count(),
            'upcoming_schedules': Schedule.objects.filter(departure_time__gte=now).count(),
            'total_tickets': Ticket.objects.count(),
            'today_tickets': Ticket.objects.filter(booking_date__date=today).count(),
            'total_checkins': Checkin.objects.count(),
            'pending_refunds': RefundRequest.objects.filter(status='pending').count(),
            'unread_notifications': Notification.objects.filter(user=request.user, is_read=False).count(),
        },
        'buses': [
            {'id': b.id, 'plate_number': b.plate_number, 'bus_type': b.bus_type, 'capacity': b.capacity}
            for b in Bus.objects.all().order_by('plate_number')
        ],
        'routes': [
            {'id': r.id, 'departure': r.departure, 'destination': r.destination, 'distance_km': r.distance_km}
            for r in Route.objects.all().order_by('departure', 'destination')
        ],
    })


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def staff_schedules_api(request):
    """List or create schedules - STAFF / ADMIN ONLY"""
    if not _is_staff_user(request.user):
        return Response({
            'success': False,
            'message': 'Access denied. Staff permissions required.'
        }, status=status.HTTP_403_FORBIDDEN)

    if request.method == 'GET':
        schedules = Schedule.objects.select_related('bus', 'route').order_by('-departure_time')[:100]
        return Response({
            'success': True,
            'schedules': [
                {
                    'id': s.id,
                    'bus': s.bus.plate_number,
                    'bus_type': s.bus.bus_type,
                    'route': f"{s.route.departure} -> {s.route.destination}",
                    'departure': s.route.departure,
                    'destination': s.route.destination,
                    'departure_time': s.departure_time.isoformat(),
                    'arrival_time': s.arrival_time.isoformat(),
                    'price': float(s.price),
                    'available_seats': s.available_seats,
                    'is_published': s.is_published,
                }
                for s in schedules
            ],
        })

    data = request.data
    bus_id = data.get('bus_id')
    route_id = data.get('route_id')
    departure_str = data.get('departure_time')
    arrival_str = data.get('arrival_time')
    price = data.get('price')
    is_published = bool(data.get('is_published', False))

    if not all([bus_id, route_id, departure_str, arrival_str, price is not None]):
        return Response({
            'success': False,
            'message': 'bus_id, route_id, departure_time, arrival_time, and price are required'
        }, status=status.HTTP_400_BAD_REQUEST)

    bus = get_object_or_404(Bus, pk=bus_id)
    route = get_object_or_404(Route, pk=route_id)

    try:
        dep_dt = datetime.fromisoformat(str(departure_str))
        arr_dt = datetime.fromisoformat(str(arrival_str))
        if timezone.is_naive(dep_dt):
            dep_dt = timezone.make_aware(dep_dt)
        if timezone.is_naive(arr_dt):
            arr_dt = timezone.make_aware(arr_dt)
    except ValueError:
        return Response({
            'success': False,
            'message': 'Invalid ISO datetime format'
        }, status=status.HTTP_400_BAD_REQUEST)

    if arr_dt <= dep_dt:
        return Response({
            'success': False,
            'message': 'Arrival time must be after departure time'
        }, status=status.HTTP_400_BAD_REQUEST)

    conflicts = Schedule.get_bus_conflicts(bus, dep_dt, arr_dt)
    if conflicts.exists():
        return Response({
            'success': False,
            'message': f'Bus {bus.plate_number} has a scheduling conflict in this time window'
        }, status=status.HTTP_400_BAD_REQUEST)

    schedule = Schedule.objects.create(
        bus=bus,
        route=route,
        departure_time=dep_dt,
        arrival_time=arr_dt,
        price=price,
        available_seats=data.get('available_seats') or bus.capacity,
        is_published=is_published,
        published_at=timezone.now() if is_published else None,
    )

    return Response({
        'success': True,
        'message': 'Schedule created successfully',
        'schedule_id': schedule.id,
    }, status=status.HTTP_201_CREATED)


@api_view(['PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def staff_schedule_detail_api(request, pk):
    """Publish/unpublish/update or delete schedule - STAFF / ADMIN ONLY"""
    if not _is_staff_user(request.user):
        return Response({
            'success': False,
            'message': 'Access denied. Staff permissions required.'
        }, status=status.HTTP_403_FORBIDDEN)

    schedule = get_object_or_404(Schedule, pk=pk)

    if request.method == 'DELETE':
        schedule.delete()
        return Response({'success': True, 'message': 'Schedule deleted'})

    if 'is_published' in request.data:
        schedule.is_published = bool(request.data.get('is_published'))
        schedule.published_at = timezone.now() if schedule.is_published else None
    if 'price' in request.data:
        schedule.price = request.data.get('price')
    schedule.save()

    return Response({
        'success': True,
        'message': 'Schedule updated',
        'is_published': schedule.is_published,
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def staff_tickets_api(request):
    """List recent tickets for staff check-in & lookup - STAFF / ADMIN ONLY"""
    if not _is_staff_user(request.user):
        return Response({
            'success': False,
            'message': 'Access denied. Staff permissions required.'
        }, status=status.HTTP_403_FORBIDDEN)

    from core.models import Checkin
    tickets = Ticket.objects.select_related(
        'customer', 'schedule', 'schedule__route', 'schedule__bus'
    ).order_by('-booking_date')[:100]
    checked_in_ids = set(Checkin.objects.filter(ticket__in=tickets).values_list('ticket_id', flat=True))

    return Response({
        'success': True,
        'tickets': [
            {
                'id': t.id,
                'booking_reference': f'GB{t.id:06d}',
                'customer_name': f"{t.customer.first_name} {t.customer.last_name}".strip() or t.customer.username,
                'customer_email': t.customer.email,
                'route': f"{t.schedule.route.departure} -> {t.schedule.route.destination}",
                'bus': t.schedule.bus.plate_number,
                'departure_time': t.schedule.departure_time.isoformat(),
                'seat_number': t.seat_number,
                'status': t.status,
                'refund_status': t.refund_status,
                'checked_in': t.id in checked_in_ids,
            }
            for t in tickets
        ],
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def staff_checkin_api(request):
    """Check in a passenger ticket - STAFF / ADMIN ONLY"""
    if not _is_staff_user(request.user):
        return Response({
            'success': False,
            'message': 'Access denied. Staff permissions required.'
        }, status=status.HTTP_403_FORBIDDEN)

    from core.models import Checkin
    ticket_id = request.data.get('ticket_id')
    if not ticket_id:
        return Response({
            'success': False,
            'message': 'ticket_id is required'
        }, status=status.HTTP_400_BAD_REQUEST)

    ticket = get_object_or_404(Ticket, pk=ticket_id)
    if Checkin.objects.filter(ticket=ticket).exists():
        return Response({
            'success': False,
            'message': f'Ticket #{ticket.id} is already checked in.'
        }, status=status.HTTP_400_BAD_REQUEST)

    Checkin.objects.create(ticket=ticket, staff=request.user)
    ticket.status = 'checked_in'
    ticket.save()

    return Response({
        'success': True,
        'message': f'Ticket #{ticket.id} checked in successfully.',
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def staff_refunds_api(request):
    """List refund requests for staff management - STAFF / ADMIN ONLY"""
    if not _is_staff_user(request.user):
        return Response({
            'success': False,
            'message': 'Access denied. Staff permissions required.'
        }, status=status.HTTP_403_FORBIDDEN)

    refunds = RefundRequest.objects.select_related(
        'ticket', 'ticket__schedule', 'ticket__schedule__route', 'user'
    ).order_by('-created_at')[:100]

    return Response({
        'success': True,
        'refunds': [
            {
                'id': r.id,
                'ticket_id': r.ticket.id,
                'user_email': r.user.email,
                'route': f"{r.ticket.schedule.route.departure} -> {r.ticket.schedule.route.destination}",
                'requested_amount': float(r.requested_amount),
                'approved_amount': float(r.approved_amount) if r.approved_amount is not None else None,
                'reason': r.reason,
                'status': r.status,
                'created_at': r.created_at.isoformat(),
            }
            for r in refunds
        ],
    })