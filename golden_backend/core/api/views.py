import json
import stripe
import secrets
import string
import os
from core.models import StripeTransaction
from core.models import Merchant
from django.conf import settings
from django.utils import timezone
from datetime import datetime, timedelta
from django.shortcuts import get_object_or_404
from django.http import JsonResponse, HttpResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.decorators import login_required
from django.core.mail import send_mail
from django.db.models import Q
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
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
    Bus, Route,Notification
)

# Initialize Stripe
stripe.api_key = settings.STRIPE_SECRET_KEY

# ==================== AUTHENTICATION VIEWS ====================

@csrf_exempt
@require_http_methods(["POST"])
def customer_register(request):
    """Customer registration"""
    try:
        data = json.loads(request.body)
        email = data.get('email')
        password = data.get('password')
        full_name = data.get('fullName', '')  # Changed from first_name/last_name
        phone = data.get('phone', '')
        
        # Validation 1: Required fields
        if not email or not password:
            return JsonResponse({
                'success': False,
                'message': 'Email and password are required'
            }, status=400)
        
        # Validation 2: Email format
        import re
        email_regex = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
        if not re.match(email_regex, email):
            return JsonResponse({
                'success': False,
                'message': 'Invalid email format'
            }, status=400)
        
        # Validation 3: Full name (letters only, max 12 characters)
        if full_name:
            # Check if contains only letters and spaces
            if not re.match(r'^[A-Za-z\s]+$', full_name):
                return JsonResponse({
                    'success': False,
                    'message': 'Full name can only contain letters and spaces'
                }, status=400)
            
            # Check length (max 12 characters)
            if len(full_name) > 12:
                return JsonResponse({
                    'success': False,
                    'message': 'Full name cannot exceed 12 characters'
                }, status=400)
        
        # Validation 4: Strong password (at least 8 chars, mixed case, numbers)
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
        
        # Check if user exists
        if User.objects.filter(email=email).exists():
            return JsonResponse({
                'success': False,
                'message': 'Email already registered'
            }, status=400)
        
        # Create username from email (take part before @)
        username = email.split('@')[0]
        
        # If username already exists, add random numbers
        if User.objects.filter(username=username).exists():
            import random
            username = f"{username}{random.randint(100, 999)}"
        
        # Split full_name into first and last names
        name_parts = full_name.split(' ', 1)
        first_name = name_parts[0] if len(name_parts) > 0 else ''
        last_name = name_parts[1] if len(name_parts) > 1 else ''
        
        # Create user
        user = User.objects.create_user(
            username=username,  # Now this variable is defined
            email=email,
            password=password,
            first_name=first_name,
            last_name=last_name,
            phone=phone,
            user_type='customer'  # Changed from is_customer=True
        )
        
        # Generate OTP
        otp = ''.join(secrets.choice(string.digits) for _ in range(6))
        user.otp = otp
        user.otp_created_at = timezone.now()
        user.save()
        
        # Send OTP email
        try:
            send_mail(
                'GoldenBus - Verify Your Email',
                f'Your verification code is: {otp}\nThis code will expire in 10 minutes.',
                settings.DEFAULT_FROM_EMAIL,
                [email],
                fail_silently=False,
            )
        except Exception as e:
            print(f"Email sending failed: {e}")
        
        return JsonResponse({
            'success': True,
            'message': 'Registration successful. Please verify your email.',
            'user_id': user.id,
            'email': user.email,
            'username': username
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'message': str(e)
        }, status=500)

@csrf_exempt
@require_http_methods(["POST"])
def customer_login(request):
    """Customer login"""
    try:
        data = json.loads(request.body)
        email = data.get('email')
        password = data.get('password')
        
        print(f"🔍 LOGIN ATTEMPT: Email='{email}'")
        
        if not email or not password:
            return JsonResponse({
                'success': False,
                'message': 'Email and password are required'
            }, status=400)
        
        # First, try to find the user by email to get their username
        try:
            user_by_email = User.objects.get(email=email)
            username = user_by_email.username
            print(f"🔍 Found user: {username}, Email: {email}")
        except User.DoesNotExist:
            print(f"🔍 No user with email: {email}")
            return JsonResponse({
                'success': False,
                'message': 'Invalid credentials or not a customer account'
            }, status=401)
        
        # Now authenticate with username (not email)
        user = authenticate(request, username=username, password=password)
        
        print(f"🔍 USER AUTH RESULT: User={user}")
        
        if user is not None:
            # Check if user is a customer
            if user.user_type != 'customer':  # Use user_type, not is_customer
                return JsonResponse({
                    'success': False,
                    'message': 'Not a customer account'
                }, status=401)
            
            login(request, user)
            
            # Get or create token
            from rest_framework.authtoken.models import Token
            token, created = Token.objects.get_or_create(user=user)
            
            return JsonResponse({
                'success': True,
                'message': 'Login successful',
                'token': token.key,
                'user': {
                    'id': user.id,
                    'email': user.email,
                    'first_name': user.first_name,
                    'last_name': user.last_name,
                    'phone': user.phone,
                    'username': user.username,
                    'user_type': user.user_type
                }
            })
        else:
            print(f"🔍 LOGIN FAILED: Authentication failed for username '{username}'")
            return JsonResponse({
                'success': False,
                'message': 'Invalid credentials'
            }, status=401)
            
    except Exception as e:
        print(f"🔍 LOGIN ERROR: {str(e)}")
        return JsonResponse({
            'success': False,
            'message': str(e)
        }, status=500)

@csrf_exempt
@require_http_methods(["POST"])
def send_otp(request):
    """Send OTP and store it in database"""
    try:
        data = json.loads(request.body)
        email = data.get('email')
        
        if not email:
            return JsonResponse({
                'success': False,
                'message': 'Email is required'
            }, status=400)
        
        try:
            user = User.objects.get(email=email)
            print(f"🔧 OTP requested for: {user.email}")
        except User.DoesNotExist:
            print(f"🔧 User not found: {email}")
            return JsonResponse({
                'success': False,
                'message': 'User not found'
            }, status=404)
        
        # Check daily limit (2 per day)
        today = timezone.now().date()
        if user.otp_last_request_date != today:
            # Reset counter for new day
            user.otp_attempts_today = 0
            user.otp_last_request_date = today
            user.save()
        
        if user.otp_attempts_today >= 2:
            return JsonResponse({
                'success': False,
                'message': 'Maximum OTP requests (2) reached for today. Try again tomorrow.'
            }, status=400)
        
        # Generate OTP
        otp = ''.join(secrets.choice(string.digits) for _ in range(6))
        
        # Store in database
        user.otp = otp
        user.otp_created_at = timezone.now()
        user.otp_attempts_today += 1
        user.save()
        
        print(f"🔧 OTP for {email}: {otp} (stored in database)")
        print(f"🔧 Attempt {user.otp_attempts_today}/2 today")
        
        # Send email
        try:
            send_mail(
                'GoldenBus - Password Reset OTP',
                f'Your password reset OTP is: {otp}\nThis code will expire in 5 minutes.',
                settings.DEFAULT_FROM_EMAIL,
                [email],
                fail_silently=False,
            )
            print(f"🔧 Email sent to {email}")
        except Exception as e:
            print(f"🔧 Email sending failed: {e}")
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
        print(f"🔧 Send OTP error: {str(e)}")
        return JsonResponse({
            'success': False,
            'message': str(e)
        }, status=500)
                 
@csrf_exempt
@require_http_methods(["POST"])
def reset_password(request):
    """Reset password with OTP from database"""
    try:
        data = json.loads(request.body)
        email = data.get('email')
        otp = data.get('otp')
        new_password = data.get('new_password')
        
        print(f"🔧 RESET REQUEST: Email={email}, OTP={otp}")
        
        if not email or not otp or not new_password:
            return JsonResponse({
                'success': False,
                'message': 'Email, OTP and new password are required'
            }, status=400)
        
        try:
            user = User.objects.get(email=email)
            print(f"🔧 User found: {user.email}")
        except User.DoesNotExist:
            print(f"🔧 User not found: {email}")
            return JsonResponse({
                'success': False,
                'message': 'User not found'
            }, status=404)
        
        # Check if OTP exists in database
        if not user.otp:
            print(f"🔧 No OTP in database for {email}")
            return JsonResponse({
                'success': False,
                'message': 'No OTP requested or OTP expired. Please request a new OTP.'
            }, status=400)
        
        # Check OTP
        if user.otp != otp:
            print(f"🔧 OTP mismatch: DB='{user.otp}', Provided='{otp}'")
            return JsonResponse({
                'success': False,
                'message': 'Invalid OTP'
            }, status=400)
        
        # Check OTP expiry (5 minutes)
        if user.otp_created_at:
            expiry_time = user.otp_created_at + timedelta(minutes=5)
            if timezone.now() > expiry_time:
                print(f"🔧 OTP expired")
                # Clear expired OTP
                user.otp = None
                user.otp_created_at = None
                user.save()
                return JsonResponse({
                    'success': False,
                    'message': 'OTP has expired. Please request a new one.'
                }, status=400)
        
        # ✅ OTP is valid, reset password
        user.set_password(new_password)
        # Clear OTP after successful use
        user.otp = None
        user.otp_created_at = None
        user.save()
        
        print(f"🔧 Password reset SUCCESSFUL for {user.email}")
        
        return JsonResponse({
            'success': True,
            'message': 'Password reset successful! You can now login with your new password.'
        })
        
    except Exception as e:
        print(f"🔧 Reset error: {str(e)}")
        return JsonResponse({
            'success': False,
            'message': f'Server error: {str(e)}'
        }, status=500)        

@csrf_exempt
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def update_name(request):
    """Update user's name"""
    try:
        user = request.user
        data = request.data
        
        first_name = data.get('first_name')
        last_name = data.get('last_name')
        
        if first_name:
            user.first_name = first_name
        if last_name:
            user.last_name = last_name
        
        user.save()
        
        return Response({
            'success': True,
            'message': 'Name updated successfully',
            'user': {
                'first_name': user.first_name,
                'last_name': user.last_name,
                'email': user.email
            }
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
        
        print(f"🔍 API CALL: published={published}, departure={departure}, destination={destination}")
        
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
        
        # Filter out past schedules (optional)
        schedules = schedules.filter(departure_time__gte=timezone.now())
        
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
            refund_status__in=['none', 'requested', 'approved']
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
            refund_status__in=['none', 'requested', 'approved']  # Active tickets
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
            refund_status__in=['none', 'requested', 'approved']  # Only count active tickets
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
                refund_status__in=['none', 'requested', 'approved']  # Check for active tickets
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
                refund_status__in=['none', 'requested', 'approved']
            ).count()
        
        # If seats array is provided, check availability
        if seats:
            unavailable_seats = []
            for seat_num in seats:
                if Ticket.objects.filter(
                    schedule=schedule,
                    seat_number=seat_num,
                    refund_status__in=['none', 'requested', 'approved']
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
                refund_status__in=['none', 'requested', 'approved']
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
            refund_status__in=['none', 'requested', 'approved']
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
    """Confirm payment and create tickets - FINAL WORKING VERSION"""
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
                refund_status__in=['none', 'requested', 'approved']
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
            letter = chr(65 + ((seat_num - 1) % 4))
            seat_display = f"{row}{letter}"
            
            # Create ticket
            ticket = Ticket.objects.create(
                customer=request.user,
                schedule=schedule,
                seat_number=seat_num,
                booking_date=timezone.now(),
                ticket_type=ticket_type,
                refund_status='none'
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
        
        # DEBUG: Check departure time before email
        print("=" * 50)
        print("DEBUG - TIME INVESTIGATION")
        print("=" * 50)
        print(f"Database departure_time: {schedule.departure_time}")
        print(f"Database departure_time (ISO format): {schedule.departure_time.isoformat()}")
        print(f"Database departure_time (raw): {schedule.departure_time.strftime('%Y-%m-%d %H:%M:%S')}")
        print(f"Database timezone info: {schedule.departure_time.tzinfo}")
        print(f"Original hour (24h): {schedule.departure_time.hour}")
        print(f"Original hour (12h): {schedule.departure_time.strftime('%I:%M %p')}")
        
        # Check what happens when we add 3 hours
        time_plus_3 = schedule.departure_time + timedelta(hours=3)
        print(f"After adding 3 hours: {time_plus_3.strftime('%H:%M')}")
        print("=" * 50)
        
        # Send HTML email
        try:
            from django.template.loader import render_to_string
            
            # Get total amount from metadata (actual paid amount)
            total_amount = metadata.get('total_amount', str(float(schedule.price) * len(seat_numbers)))
            
            # Prepare context for HTML template
            context = {
                'user_name': request.user.get_full_name() or request.user.email,
                'booking_id': f'GB{tickets[0]["ticket_id"]:06d}',  
                'route': f'{schedule.route.departure} → {schedule.route.destination}',
                'travel_date': schedule.departure_time.strftime("%Y-%m-%d"),
                'departure_time': f"{time_plus_3.strftime('%H:%M')} (Ethiopia Time)",  # Use the calculated time
                'bus_number': schedule.bus.plate_number,
                'bus_type': schedule.bus.bus_type,
                'seats': ", ".join([t['seat_display'] for t in tickets]),
                'total_amount_etb': total_amount,
                'support_email': settings.DEFAULT_FROM_EMAIL
            }
            
            # Render HTML email
            html_message = render_to_string('email/booking_confirmation.html', context)
            plain_message = f"Booking {booking_ref} confirmed!\n\nRoute: {context['route']}\nDate: {context['travel_date']}\nTime: {context['departure_time']}\nSeats: {context['seats']}\nTotal: {total_amount} ETB"
            
            send_mail(
                subject='GoldenBus - Booking Confirmed',
                message=plain_message,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[passenger_email or request.user.email],
                html_message=html_message,  # This sends HTML email
                fail_silently=True,
            )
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
                'total_amount': float(total_paid_amount)  # Use actual paid amount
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
            refund_status__in=['none', 'requested', 'approved']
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
def create_merchant_account(request):
    """Create Stripe Connect account for companies (SIMPLIFIED VERSION)"""
    try:
        # For now, just return a placeholder since you might not need this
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
        
# ==================== REFUND REQUEST VIEW ====================
@csrf_exempt
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def request_refund(request):
    """Submit a refund request - WITH MULTIPLE FILE UPLOADS"""
    try:
        print(f"💰 REFUND REQUEST: Content-Type: {request.content_type}")
        
        # Handle both JSON and FormData
        if 'multipart/form-data' in request.content_type or 'form-data' in request.content_type:
            data = request.POST
            files = request.FILES
            print(f"💰 FormData mode - Files: {list(files.keys())}")
        else:
            # Handle JSON (for backward compatibility)
            try:
                import json
                data = json.loads(request.body)
                files = {}
            except:
                data = {}
                files = {}
            print(f"💰 JSON mode")
        
        ticket_id = data.get('ticket_id')
        reason = data.get('reason', 'change_of_plans')
        notes = data.get('notes', '')
        
        print(f"💰 User {request.user.id}, Ticket {ticket_id}, Reason {reason}")
        
        # 1. Validate required fields
        if not ticket_id:
            return Response({
                'success': False,
                'message': 'Ticket ID is required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # 2. Get ticket and validate ownership
        ticket = get_object_or_404(Ticket, pk=ticket_id)
        schedule = ticket.schedule
        
        if ticket.customer != request.user:
            return Response({
                'success': False,
                'message': 'You do not have permission to request refund for this ticket'
            }, status=status.HTTP_403_FORBIDDEN)
        
        # 3. Check if ticket is eligible for refund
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
        
        if ticket.refund_status in ['processed', 'approved']:
            return Response({
                'success': False,
                'message': 'Refund already processed for this ticket'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # 4. Check if refund already requested
        if RefundRequest.objects.filter(ticket=ticket).exists():
            existing_refund = RefundRequest.objects.filter(ticket=ticket).first()
            return Response({
                'success': False,
                'message': f'A refund request is already {existing_refund.status} for this ticket'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # 5. MEDICAL SPECIFIC VALIDATION
        if reason == 'medical':
            # Get files from FormData
            medical_certificate = files.get('medical_certificate')
            id_proof_front = files.get('id_proof_front')
            id_proof_back = files.get('id_proof_back')
            id_proof_type = data.get('id_proof_type')
            
            print(f"💰 Medical files - Certificate: {medical_certificate}, ID Front: {id_proof_front}, ID Back: {id_proof_back}, Type: {id_proof_type}")
            
            # Validate medical certificate
            if not medical_certificate:
                return Response({
                    'success': False,
                    'message': 'Medical certificate is required from doctor/hospital'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            # Validate ID proof
            if not id_proof_type:
                return Response({
                    'success': False,
                    'message': 'Please select ID type (National ID, Passport, or Driver\'s License)'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            if not id_proof_front:
                return Response({
                    'success': False,
                    'message': f'{id_proof_type.replace("_", " ").title()} document is required'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            # National ID requires both sides
            if id_proof_type == 'national_id' and not id_proof_back:
                return Response({
                    'success': False,
                    'message': 'National ID requires both front and back sides'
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
                            'message': f'{file_name} file type not allowed. Allowed: {", ".join(allowed_extensions)}'
                        }, status=status.HTTP_400_BAD_REQUEST)
                    
                    # Validate file size (max 5MB)
                    if file_obj.size > 5 * 1024 * 1024:
                        return Response({
                            'success': False,
                            'message': f'{file_name} too large. Maximum size is 5MB'
                        }, status=status.HTTP_400_BAD_REQUEST)
            
            print(f"💰 Medical proof validated successfully")
        
        # 6. Calculate refund amount
        try:
            payment = Payment.objects.filter(ticket=ticket).first()
            if payment:
                ticket_price = float(payment.amount)
                print(f"💰 Using actual paid amount: {ticket_price} ETB")
            else:
                ticket_price = float(schedule.price)
                print(f"💰 Using schedule price: {ticket_price} ETB (no payment found)")
        except:
            ticket_price = float(schedule.price)
            print(f"💰 Error getting payment, using schedule price: {ticket_price} ETB")
        
        # Calculate time until departure
        time_until_departure = schedule.departure_time - timezone.now()
        hours_until_departure = time_until_departure.total_seconds() / 3600
        print(f"💰 Time until departure: {hours_until_departure:.1f} hours")
        
        # Apply refund rules
        if reason == 'medical':
            refund_percentage = 90
            status_val = 'pending'  # Medical needs staff review
            final_status = 'pending'
            print(f"💰 Medical refund: 90% (pending staff review)")
            
        elif reason == 'company_cancelled':
            refund_percentage = 100
            status_val = 'approved'
            final_status = 'processed'
            print(f"💰 Company cancelled: 100% (auto-approved & auto-processed)")
            
        elif schedule.is_holiday_period:
            refund_percentage = 100
            status_val = 'approved'
            final_status = 'processed'
            print(f"💰 Holiday period: 100% (auto-approved & auto-processed)")
            
        elif reason in ['change_of_plans', 'schedule_conflict', 'other']:
            if hours_until_departure > 6:
                refund_percentage = 80
                print(f"💰 >6 hours until departure: 80% refund")
            else:
                refund_percentage = 50
                print(f"💰 <6 hours until departure: 50% refund")
            status_val = 'approved'
            final_status = 'processed'
            
        else:
            refund_percentage = 0
            status_val = 'pending'
            final_status = 'pending'
        
        refund_amount = ticket_price * (refund_percentage / 100)
        
        # 7. Create refund request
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
            is_holiday_refund=schedule.is_holiday_period,
            hours_until_departure=hours_until_departure,
            id_proof_type=data.get('id_proof_type') if reason == 'medical' else None,
        )
        
        # 8. Save medical proof files
        if reason == 'medical':
            import uuid
            
            # Save medical certificate
            if medical_certificate:
                filename = f"medical_cert_{uuid.uuid4().hex[:8]}_{medical_certificate.name}"
                refund_request.medical_certificate.save(filename, medical_certificate)
                print(f"💰 Medical certificate saved: {filename}")
            
            # Save ID proof front
            if id_proof_front:
                filename = f"id_front_{uuid.uuid4().hex[:8]}_{id_proof_front.name}"
                refund_request.id_proof_front.save(filename, id_proof_front)
                print(f"💰 ID front saved: {filename}")
            
            # Save ID proof back (if National ID)
            if id_proof_back and id_proof_type == 'national_id':
                filename = f"id_back_{uuid.uuid4().hex[:8]}_{id_proof_back.name}"
                refund_request.id_proof_back.save(filename, id_proof_back)
                print(f"💰 ID back saved: {filename}")
            
            refund_request.save()
        
        # 9. AUTO-PROCESS approved refunds
        stripe_refund_id = None
        if final_status == 'processed':
            try:
                payment = Payment.objects.filter(ticket=ticket).first()
                if payment and payment.stripe_transaction:
                    payment_intent_id = payment.stripe_transaction.stripe_payment_intent_id
                    amount_cents = int(refund_amount * 100)
                    
                    stripe_refund = stripe.Refund.create(
                        payment_intent=payment_intent_id,
                        amount=amount_cents,
                        reason='requested_by_customer',
                        metadata={
                            'refund_request_id': str(refund_request.id),
                            'ticket_id': str(ticket.id),
                            'reason': reason,
                            'auto_processed': 'true'
                        }
                    )
                    stripe_refund_id = stripe_refund.id
                    
                    refund_request.status = 'processed'
                    refund_request.stripe_refund_id = stripe_refund_id
                    refund_request.processed_at = timezone.now()
                    refund_request.save()
                    
                    print(f"💰 AUTO-PROCESSED: Stripe refund created: {stripe_refund_id}")
                else:
                    print(f"💰 Warning: Could not auto-process, missing payment data")
                    final_status = 'approved'
                    
            except Exception as stripe_error:
                print(f"💰 Stripe auto-process error: {stripe_error}")
                final_status = 'approved'
        
        # 10. Update ticket
        ticket.refund_status = final_status
        ticket.refund_requested_at = timezone.now()
        ticket.save()
        
        # 11. Create notifications
        staff_users = User.objects.filter(user_type='staff')
        
        for staff_user in staff_users:
            if final_status == 'pending':
                title = 'Medical Refund Needs Review'
                message = f'Medical refund with documents uploaded for Ticket #{ticket_id}.'
                notification_type = 'refund_request'
            elif final_status == 'processed':
                title = 'Refund Auto-Processed'
                message = f'Ticket #{ticket_id} refund auto-processed. Amount: {refund_amount} ETB.'
                notification_type = 'refund_processed'
            else:
                title = 'Refund Approved'
                message = f'Ticket #{ticket_id} refund approved. Amount: {refund_amount} ETB.'
                notification_type = 'refund_approved'
            
            Notification.objects.create(
                user=staff_user,
                notification_type=notification_type,
                title=title,
                message=message,
                related_refund=refund_request,
                is_read=False
            )
        
        print(f"💰 Refund request created: ID {refund_request.id}, Final Status: {final_status}, Amount: {refund_amount} ETB ({refund_percentage}%)")
        
        # 12. Send email
        try:
            from django.template.loader import render_to_string
            
            if final_status == 'pending':
                email_subject = 'GoldenBus - Medical Refund Under Review'
                email_template = 'email/refund_pending.html'
                email_context = {
                    'customer_name': f"{request.user.first_name} {request.user.last_name}".strip() or request.user.username,
                    'ticket_id': ticket.id,
                    'refund_amount': refund_amount,
                    'refund_percentage': refund_percentage,
                    'documents_uploaded': True,
                }
                plain_message = f"Your medical refund request for Ticket #{ticket.id} is under review.\nDocuments uploaded: Medical Certificate + {id_proof_type.replace('_', ' ').title()}\nAmount: {refund_amount} ETB ({refund_percentage}%)\nWe'll notify you once reviewed."
            
            elif final_status == 'processed':
                email_subject = 'GoldenBus - Refund Processed Successfully'
                email_template = 'email/refund_processed.html'
                reason_display = 'Company Cancellation' if reason == 'company_cancelled' else 'Holiday Period' if schedule.is_holiday_period else reason.replace('_', ' ').title()
                
                email_context = {
                    'customer_name': f"{request.user.first_name} {request.user.last_name}".strip() or request.user.username,
                    'ticket_id': ticket.id,
                    'refund_amount': refund_amount,
                    'refund_percentage': refund_percentage,
                    'reason': reason_display,
                    'stripe_refund_id': stripe_refund_id or 'Auto-processed',
                    'processed_date': timezone.now().strftime("%B %d, %Y"),
                }
                plain_message = f"Your refund has been processed successfully!\nAmount: {refund_amount} ETB ({refund_percentage}%)\nRefund ID: {stripe_refund_id or 'Auto-processed'}\nMoney will appear in 5-10 business days."
            
            else:
                email_subject = 'GoldenBus - Refund Approved'
                email_template = 'email/refund_approved.html'
                email_context = {
                    'customer_name': f"{request.user.first_name} {request.user.last_name}".strip() or request.user.username,
                    'ticket_id': ticket.id,
                    'refund_amount': refund_amount,
                    'refund_percentage': refund_percentage,
                }
                plain_message = f"Your refund request for Ticket #{ticket.id} has been approved!\nAmount: {refund_amount} ETB ({refund_percentage}%)\nWill be processed shortly."
            
            html_message = render_to_string(email_template, email_context)
            
            send_mail(
                subject=email_subject,
                message=plain_message,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[request.user.email],
                html_message=html_message,
                fail_silently=True,
            )
            print(f"💰 Email sent to customer: {request.user.email}")
        except Exception as e:
            print(f"💰 Email error: {e}")
        
        return Response({
            'success': True,
            'message': f'Refund request submitted and {final_status}',
            'refund_request_id': refund_request.id,
            'status': final_status,
            'refund_amount': refund_amount,
            'refund_percentage': refund_percentage,
            'hours_until_departure': hours_until_departure,
            'ticket_id': ticket.id,
            'seat': ticket.seat_number,
            'stripe_refund_id': stripe_refund_id,
            'medical_documents': True if reason == 'medical' else False,
            'id_proof_type': data.get('id_proof_type') if reason == 'medical' else None,
        }, status=status.HTTP_201_CREATED)
        
    except Exception as e:
        print(f"💰 REFUND REQUEST ERROR: {str(e)}")
        import traceback
        traceback.print_exc()
        return Response({
            'success': False,
            'message': str(e)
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
            refund_status__in=['none', 'requested', 'approved']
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
@require_http_methods(["POST", "OPTIONS"])
def set_language_api(request):
    """API endpoint for React to set language"""
    # Handle CORS preflight requests
    if request.method == "OPTIONS":
        response = HttpResponse()
        response['Access-Control-Allow-Origin'] = 'http://localhost:5173'
        response['Access-Control-Allow-Methods'] = 'POST, OPTIONS'
        response['Access-Control-Allow-Headers'] = 'Content-Type, X-CSRFToken'
        response['Access-Control-Allow-Credentials'] = 'true'
        return response
    
    try:
        print(f"🔤 LANGUAGE CHANGE REQUEST: Headers={dict(request.headers)}")
        print(f"🔤 LANGUAGE CHANGE REQUEST: Session key={request.session.session_key}")
        print(f"🔤 LANGUAGE CHANGE REQUEST: Current language before={request.LANGUAGE_CODE}")
        
        # Ensure session exists
        if not request.session.session_key:
            request.session.create()
            print(f"🔤 LANGUAGE CHANGE: Created new session: {request.session.session_key}")
        
        data = json.loads(request.body)
        language_code = data.get('language', 'en')
        
        print(f"🔤 LANGUAGE CHANGE: Requested language={language_code}")
        
        # Validate language code
        valid_codes = ['en', 'am']
        if language_code not in valid_codes:
            return JsonResponse({'success': False, 'error': 'Invalid language code'})
        
        # Activate the language for this session
        from django.utils.translation import activate, get_language
        activate(language_code)
        request.session['django_language'] = language_code
        
        # Force session save
        request.session.modified = True
        request.session.save()
        
        print(f"🔤 LANGUAGE CHANGE: Session language set to={request.session.get('django_language')}")
        print(f"🔤 LANGUAGE CHANGE: Current language after={get_language()}")
        
        response = JsonResponse({
            'success': True,
            'message': f'Language changed to {language_code}',
            'current_language': get_language(),
            'session_language': request.session.get('django_language'),
            'session_key': request.session.session_key
        })
        
        # Set CORS headers
        response['Access-Control-Allow-Origin'] = 'http://localhost:5173'
        response['Access-Control-Allow-Credentials'] = 'true'
        
        # Set cookie for 1 year
        response.set_cookie('django_language', language_code, max_age=31536000)
        response.set_cookie('sessionid', request.session.session_key, max_age=1209600, httponly=True)
        
        print(f"🔤 LANGUAGE CHANGE: Response sent with session cookie")
        return response
        
    except json.JSONDecodeError as e:
        print(f"🔤 LANGUAGE CHANGE ERROR: Invalid JSON - {e}")
        return JsonResponse({'success': False, 'error': 'Invalid JSON'})
    except Exception as e:
        print(f"🔤 LANGUAGE CHANGE ERROR: {e}")
        return JsonResponse({'success': False, 'error': str(e)})