from django.shortcuts import render, redirect, get_object_or_404
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.decorators import login_required, user_passes_test
from django.contrib import messages
from django.http import JsonResponse
from django.utils import timezone
from datetime import datetime, timedelta
from core.models import Schedule, Ticket, Checkin, User, Bus, Route, RefundRequest, Notification,Payment
from staff_dashboard.forms import ScheduleForm
from staff_dashboard.utils.ethiopian_calendar import ethiopian_calendar
import json
import stripe
from django.conf import settings
from django.core.mail import send_mail
from staff_dashboard.forms import ManualScheduleRefundForm
# Initialize Stripe
stripe.api_key = settings.STRIPE_SECRET_KEY
def _has_staff_dashboard_access(user):
    return bool(
        user
        and user.is_authenticated
        and user.is_active
        and (
            user.is_superuser
            or getattr(user, 'user_type', None) in ('staff', 'admin')
        )
    )

# Decorator to check for staff user
def staff_required(function):
    def wrapper(request, *args, **kwargs):
        if not _has_staff_dashboard_access(request.user):
            messages.error(request, 'Access denied. Active staff or admin login required.')
            return redirect('staff_login')
        return function(request, *args, **kwargs)
    return wrapper

# Staff Login
def staff_login(request):
    if _has_staff_dashboard_access(request.user):
        return redirect('staff_home')
    
    if request.method == 'POST':
        username = (request.POST.get('username') or '').strip()
        password = request.POST.get('password') or ''
        user = authenticate(request, username=username, password=password)
        
        if user is not None and _has_staff_dashboard_access(user):
            login(request, user)
            messages.success(request, f'Welcome back, {user.username}!')
            return redirect('staff_home')
        else:
            messages.error(request, 'Invalid credentials, inactive account, or insufficient staff permissions.')
    
    return render(request, 'staff_dashboard/login.html')

# Staff Logout
@staff_required
def staff_logout(request):
    logout(request)
    messages.success(request, 'Successfully logged out.')
    return redirect('staff_login')

# Dashboard Home
@staff_required
def staff_home(request):
    today = timezone.now().date()
    
    # Statistics
    total_schedules = Schedule.objects.count()
    active_schedules = Schedule.objects.filter(departure_time__gte=today).count()
    total_tickets = Ticket.objects.count()
    today_tickets = Ticket.objects.filter(booking_date__date=today).count()
    total_checkins = Checkin.objects.count()
    today_checkins = Checkin.objects.filter(checkin_time__date=today).count()
    
    # Upcoming schedules (next 7 days)
    upcoming_schedules = Schedule.objects.filter(
        departure_time__range=[today, today + timedelta(days=7)]
    ).select_related('bus', 'route').order_by('departure_time')[:5]
    
    # Recent check-ins
    recent_checkins = Checkin.objects.select_related('ticket', 'staff').order_by('-checkin_time')[:5]
    
    # Ethiopian calendar data
    ethiopian_date = ethiopian_calendar.get_current_ethiopian_date()
    
    # Get unread notifications count for the bell
    unread_notifications_count = Notification.objects.filter(
        user=request.user,
        is_read=False
    ).count()
    
    # Recent notifications (both read and unread)
    recent_notifications = Notification.objects.filter(
        user=request.user
    ).order_by('-created_at')[:10]
    
    context = {
        'counts': {
            'Total Schedules': total_schedules,
            'Active Schedules': active_schedules,
            'Total Tickets': total_tickets,
            "Today's Tickets": today_tickets,
            'Total Check-ins': total_checkins,
            "Today's Check-ins": today_checkins,
        },
        'upcoming_schedules': upcoming_schedules,
        'recent_checkins': recent_checkins,
        'ethiopian_date': ethiopian_date,
        'today': today,
        'unread_count': unread_notifications_count,
        'recent_notifications': recent_notifications,
    }
    
    return render(request, 'staff_dashboard/home.html', context)
# Schedule Management
@staff_required
def schedule_list(request):
    schedules = Schedule.objects.all().select_related('bus', 'route').order_by('-departure_time')
    return render(request, 'staff_dashboard/schedules/list.html', {'schedules': schedules})
# In staff_dashboard/api/views.py, replace the ethiopian_to_24h function with:
def ethiopian_to_24h(hour, period):
    """Convert Ethiopian 12-hour to 24-hour format - FIXED VERSION"""
    hour = int(hour)
    
    if period == 'morning':
        # ጠዋት: 12:00 ጥዋት - 5:59 ጥዋት = 06:00-11:59 international
        if hour == 12:
            return 6  # 12 ጥዋት = 06:00
        else:
            return hour + 6  # 1 ጥዋት = 07:00, 2 ጥዋት = 08:00, etc.
    
    elif period == 'afternoon':
        # ቀን: 6:00 ቀትር - 11:59 ቀትር = 12:00-17:59 international
        if hour == 12:
            return 12  # 12 ቀትር = 12:00 (noon)
        elif hour < 6:
            # Hours 1-5 in afternoon don't exist in Ethiopian time
            # If somehow selected, treat as morning+12
            return hour + 12
        else:
            # 6 ቀትር = 12:00, 7 ቀትር = 13:00, etc.
            return hour + 6
    
    elif period == 'evening':
        # ምሽት: 12:00 ምሽት - 11:59 ምሽት = 18:00-05:59 international
        if hour == 12:
            return 18  # 12 ምሽት = 18:00 (6:00 PM)
        elif hour <= 5:
            # 1 ምሽት = 19:00, 2 ምሽት = 20:00, 3 ምሽት = 21:00, etc.
            return hour + 18
        else:
            # 6 ምሽት = 00:00, 7 ምሽት = 01:00, etc.
            return hour - 6
    
    # Default fallback
    return 12

def adjust_24h_for_period(hour, period):
    """Ensure hour is in correct range for Gregorian period"""
    hour = int(hour)
    
    if period == 'morning':
        # Morning: 6-11
        if hour < 6 or hour > 11:
            return 6  # Default to 6 AM
    elif period == 'afternoon':
        # Afternoon: 12-17
        if hour < 12 or hour > 17:
            return 14  # Default to 2 PM
    elif period == 'evening':
        # Evening: 18-23
        if hour < 18:
            return 20  # Default to 8 PM
    
    return hour
# --- Main View Function ---
## Schedule Add View
@staff_required
def schedule_add(request):
    print("DEBUG: schedule_add called")
    print(f"DEBUG: Request method: {request.method}")
    
    if request.method == 'POST':
        print(f"DEBUG: POST data: {dict(request.POST)}")
        form = ScheduleForm(request.POST)
        print(f"DEBUG: Form is valid? {form.is_valid()}")
        print(f"DEBUG: Form errors: {form.errors}")
        
        if form.is_valid():
            # Get calendar system from hidden input
            calendar_system = request.POST.get('calendar_system', 'ethiopian')
            print(f"DEBUG: Calendar system: {calendar_system}")
            
            # Variables to store date and time for duplicate checking
            gregorian_date_obj = None
            dep_datetime = None
            arr_datetime = None
            bus = None
            route = None
            
            if calendar_system == 'ethiopian':
                try:
                    # Get Ethiopian date components
                    eth_year_str = form.cleaned_data['ethiopian_year']  # "2017/2018"
                    # Handle the split safely
                    if '/' in str(eth_year_str):
                        eth_year = int(eth_year_str.split('/')[0])  # Get first year "2017"
                    else:
                        eth_year = int(eth_year_str)

                    eth_month = int(form.cleaned_data['ethiopian_month'])
                    eth_day = int(form.cleaned_data['ethiopian_day'])
                    
                    print(f"DEBUG: Ethiopian date: Year={eth_year}, Month={eth_month}, Day={eth_day}")
                    
                    # Get Ethiopian time components for departure
                    eth_dep_hour = int(request.POST.get('ethiopian_departure_hour', '12'))
                    eth_dep_minute = int(request.POST.get('ethiopian_departure_minute', '0'))
                    eth_dep_period = request.POST.get('ethiopian_departure_period', 'morning')
                    
                    # Get Ethiopian time components for arrival
                    eth_arr_hour = int(request.POST.get('ethiopian_arrival_hour', '2'))
                    eth_arr_minute = int(request.POST.get('ethiopian_arrival_minute', '0'))
                    eth_arr_period = request.POST.get('ethiopian_arrival_period', 'afternoon')
                    
                    print(f"DEBUG: Departure - Hour={eth_dep_hour}, Minute={eth_dep_minute}, Period={eth_dep_period}")
                    print(f"DEBUG: Arrival - Hour={eth_arr_hour}, Minute={eth_arr_minute}, Period={eth_arr_period}")
                    
                    # Convert Ethiopian times to 24-hour format using helper function
                    dep_24h = ethiopian_to_24h(eth_dep_hour, eth_dep_period)
                    arr_24h = ethiopian_to_24h(eth_arr_hour, eth_arr_period)
                    
                    print(f"DEBUG: Converted to 24h - Departure={dep_24h}, Arrival={arr_24h}")
                    
                    # Convert Ethiopian date to Gregorian date
                    from staff_dashboard.utils.ethiopian_calendar import ethiopian_calendar
                    gregorian_date_obj = ethiopian_calendar.ethiopian_to_gregorian(
                        eth_year, eth_month, eth_day
                    )
                    
                    print(f"DEBUG: Converted to Gregorian date: {gregorian_date_obj}")
                    
                    # Convert from Ethiopia time to UTC
                    # Ethiopia is UTC+3, so subtract 3 hours for UTC
                    dep_utc_hour = dep_24h - 3
                    if dep_utc_hour < 0:
                        dep_utc_hour += 24
                        
                    arr_utc_hour = arr_24h - 3  
                    if arr_utc_hour < 0:
                        arr_utc_hour += 24

                    print(f"DEBUG: Ethiopia to UTC conversion - Departure: {dep_24h}→{dep_utc_hour}, Arrival: {arr_24h}→{arr_utc_hour}")

                    # Create UTC datetimes
                    dep_datetime = datetime(
                        gregorian_date_obj.year,
                        gregorian_date_obj.month,
                        gregorian_date_obj.day,
                        dep_utc_hour,
                        eth_dep_minute
                    )

                    arr_datetime = datetime(
                        gregorian_date_obj.year,
                        gregorian_date_obj.month,
                        gregorian_date_obj.day,
                        arr_utc_hour,
                        eth_arr_minute
                    )
                    
                    print(f"DEBUG: Raw datetimes - Departure={dep_datetime}, Arrival={arr_datetime}")
                    print(f"DEBUG: Departure time: {dep_datetime.time()}, Arrival time: {arr_datetime.time()}")
                    
                    # If arrival time is earlier than departure time, assume it's the next day
                    if arr_datetime <= dep_datetime:
                        print(f"DEBUG: Arrival before departure, adding 1 day")
                        arr_datetime += timedelta(days=1)
                    
                    # Get bus and route for duplicate checking
                    bus = form.cleaned_data['bus']
                    route = form.cleaned_data['route']
                    
                    # Check for duplicate schedule
                    existing_schedule = Schedule.objects.filter(
                        bus=bus,
                        route=route,
                        departure_time__date=dep_datetime.date()
                    ).first()
                    
                    if existing_schedule:
                        print(f"DEBUG: Duplicate schedule found: ID {existing_schedule.id}")
                        # Add error to form
                        form.add_error(None, 
                            f'A schedule already exists for this bus on {gregorian_date_obj.strftime("%B %d, %Y")}. '
                            f'Existing schedule ID: {existing_schedule.id}')
                        
                        # Get all existing schedules for this bus on the same date for display
                        existing_schedules = Schedule.objects.filter(
                            bus=bus,
                            route=route,
                            departure_time__date=dep_datetime.date()
                        ).exclude(status='cancelled')
                        
                        # Check if user confirmed override
                        confirm_override = request.POST.get('confirm_override') == 'on'
                        
                        if not confirm_override:
                            return render(request, 'staff_dashboard/schedules/add.html', {
                                'form': form,
                                'existing_schedules': existing_schedules,
                                'today': datetime.now(),
                                'duplicate_schedule': existing_schedule,
                            })
                        else:
                            print(f"DEBUG: User confirmed override of duplicate schedule")
                    
                    # Store as naive datetime
                    print(f"DEBUG: Storing as naive datetime")
                    
                    # Save the schedule
                    schedule = form.save(commit=False)
                    schedule.departure_time = dep_datetime  # Naive datetime
                    schedule.arrival_time = arr_datetime    # Naive datetime
                    schedule.save()
                    
                    print(f"DEBUG: Schedule saved with ID: {schedule.id}")
                    print(f"DEBUG: Stored departure_time: {schedule.departure_time}")
                    print(f"DEBUG: Stored arrival_time: {schedule.arrival_time}")
                    
                    messages.success(request, f'Schedule #{schedule.id} created successfully!')
                    return redirect('schedule_list')
                    
                except Exception as e:
                    print(f"DEBUG: Error in Ethiopian processing: {str(e)}")
                    import traceback
                    traceback.print_exc()
                    messages.error(request, f'Error processing Ethiopian date: {str(e)}')
                    return render(request, 'staff_dashboard/schedules/add.html', {'form': form})
            
            else:
                # Gregorian calendar processing
                try:
                    # Get Gregorian date components
                    greg_year = int(form.cleaned_data['gregorian_year'])
                    greg_month = int(form.cleaned_data['gregorian_month'])
                    greg_day = int(form.cleaned_data['gregorian_day'])
                    
                    print(f"DEBUG: Gregorian date: Year={greg_year}, Month={greg_month}, Day={greg_day}")
                    
                    # Get Gregorian time components (staff enters in 24-hour Ethiopia time)
                    greg_dep_hour = int(request.POST.get('gregorian_departure_hour', '6'))
                    greg_dep_minute = int(request.POST.get('gregorian_departure_minute', '0'))
                    # Note: greg_dep_period is ignored since staff uses 24-hour format
                    
                    greg_arr_hour = int(request.POST.get('gregorian_arrival_hour', '14'))
                    greg_arr_minute = int(request.POST.get('gregorian_arrival_minute', '0'))
                    # Note: greg_arr_period is ignored since staff uses 24-hour format
                    
                    print(f"DEBUG: Gregorian Departure - Hour={greg_dep_hour}, Minute={greg_dep_minute}")
                    print(f"DEBUG: Gregorian Arrival - Hour={greg_arr_hour}, Minute={greg_arr_minute}")
                    
                    # IMPORTANT: Staff enters Ethiopia local time (24-hour format)
                    # We need to convert Ethiopia time to UTC for storage
                    # Ethiopia is UTC+3, so subtract 3 hours for UTC
                    
                    # Convert from Ethiopia time to UTC
                    dep_utc_hour = greg_dep_hour - 3
                    if dep_utc_hour < 0:
                        dep_utc_hour += 24
                        
                    arr_utc_hour = greg_arr_hour - 3  
                    if arr_utc_hour < 0:
                        arr_utc_hour += 24

                    print(f"DEBUG: Ethiopia to UTC conversion - Departure: {greg_dep_hour}→{dep_utc_hour}, Arrival: {greg_arr_hour}→{arr_utc_hour}")

                    # Create UTC datetimes for storage
                    dep_datetime = datetime(
                        greg_year, greg_month, greg_day,
                        dep_utc_hour, greg_dep_minute
                    )

                    arr_datetime = datetime(
                        greg_year, greg_month, greg_day,
                        arr_utc_hour, greg_arr_minute
                    )
                    
                    print(f"DEBUG: UTC datetimes for storage - Departure={dep_datetime}, Arrival={arr_datetime}")
                    
                    # If arrival time is earlier than departure time, assume it's the next day
                    if arr_datetime <= dep_datetime:
                        print(f"DEBUG: Arrival before departure, adding 1 day")
                        arr_datetime += timedelta(days=1)
                    
                    # Get bus and route for duplicate checking
                    bus = form.cleaned_data['bus']
                    route = form.cleaned_data['route']
                    
                    # Check for duplicate schedule
                    existing_schedule = Schedule.objects.filter(
                        bus=bus,
                        route=route,
                        departure_time__date=dep_datetime.date()
                    ).first()
                    
                    if existing_schedule:
                        print(f"DEBUG: Duplicate schedule found: ID {existing_schedule.id}")
                        # Add error to form
                        form.add_error(None, 
                            f'A schedule already exists for this bus on {dep_datetime.strftime("%B %d, %Y")}. '
                            f'Existing schedule ID: {existing_schedule.id}')
                        
                        # Get all existing schedules for this bus on the same date for display
                        existing_schedules = Schedule.objects.filter(
                            bus=bus,
                            route=route,
                            departure_time__date=dep_datetime.date()
                        ).exclude(status='cancelled')
                        
                        # Check if user confirmed override
                        confirm_override = request.POST.get('confirm_override') == 'on'
                        
                        if not confirm_override:
                            return render(request, 'staff_dashboard/schedules/add.html', {
                                'form': form,
                                'existing_schedules': existing_schedules,
                                'today': datetime.now(),
                                'duplicate_schedule': existing_schedule,
                            })
                        else:
                            print(f"DEBUG: User confirmed override of duplicate schedule")
                    
                    # Store as naive datetime (UTC timezone)
                    print(f"DEBUG: Storing as naive UTC datetime")
                    
                    # Save the schedule
                    schedule = form.save(commit=False)
                    schedule.departure_time = dep_datetime  # Naive datetime (UTC)
                    schedule.arrival_time = arr_datetime    # Naive datetime (UTC)
                    schedule.save()
                    
                    print(f"DEBUG: Gregorian schedule saved with ID: {schedule.id}")
                    print(f"DEBUG: Stored departure_time (UTC): {schedule.departure_time}")
                    print(f"DEBUG: Stored arrival_time (UTC): {schedule.arrival_time}")
                    
                    # Show success message with the times staff entered
                    messages.success(request, f'Schedule #{schedule.id} created successfully! '
                                            f'Departure: {greg_dep_hour:02d}:{greg_dep_minute:02d} Ethiopia time, '
                                            f'Arrival: {greg_arr_hour:02d}:{greg_arr_minute:02d} Ethiopia time')
                    return redirect('schedule_list')
                    
                except Exception as e:
                    print(f"DEBUG: Error in Gregorian processing: {str(e)}")
                    import traceback
                    traceback.print_exc()
                    messages.error(request, f'Error processing Gregorian date: {str(e)}')
                    return render(request, 'staff_dashboard/schedules/add.html', {'form': form})
        else:
            # Form is invalid
            print(f"DEBUG: Form validation failed")
            messages.error(request, 'Please correct the errors below.')
    else:
        # GET request
        form = ScheduleForm()
        print(f"DEBUG: GET request, creating empty form")
    
    return render(request, 'staff_dashboard/schedules/add.html', {'form': form})
# Schedule Edit and Delete
@staff_required
def schedule_edit(request, pk):
    schedule = get_object_or_404(Schedule, pk=pk)
    
    if request.method == 'POST':
        form = ScheduleForm(request.POST, instance=schedule)
        if form.is_valid():
            form.save()
            messages.success(request, f'Schedule #{schedule.id} updated successfully!')
            return redirect('schedule_list')
    else:
        form = ScheduleForm(instance=schedule)
    
    return render(request, 'staff_dashboard/schedules/edit.html', {'form': form, 'schedule': schedule})

@staff_required
def schedule_delete(request, pk):
    schedule = get_object_or_404(Schedule, pk=pk)
    if request.method == 'POST':
        schedule_id = schedule.id
        schedule.delete()
        messages.success(request, f'Schedule #{schedule_id} deleted successfully!')
        return redirect('schedule_list')
    
    return render(request, 'staff_dashboard/schedules/delete.html', {'schedule': schedule})

# Ticket Management
@staff_required
def ticket_list(request):
    tickets = Ticket.objects.select_related('customer', 'schedule', 'schedule__bus', 'schedule__route').order_by('-booking_date')
    return render(request, 'staff_dashboard/tickets/list.html', {'tickets': tickets})

@staff_required
def ticket_detail(request, ticket_id):
    ticket = get_object_or_404(Ticket, id=ticket_id)
    return render(request, 'staff_dashboard/tickets/detail.html', {'ticket': ticket})

# Check-in Management
@staff_required
def ticket_checkin(request):
    if request.method == 'POST':
        ticket_id = request.POST.get('ticket_id')
        
        try:
            ticket = Ticket.objects.get(id=ticket_id)
            
            # Check if already checked in
            if Checkin.objects.filter(ticket=ticket).exists():
                messages.warning(request, f'Ticket #{ticket_id} is already checked in.')
            else:
                checkin = Checkin.objects.create(
                    ticket=ticket,
                    staff=request.user,
                    checkin_time=timezone.now()
                )
                messages.success(request, f'Ticket #{ticket_id} checked in successfully!')
                
        except Ticket.DoesNotExist:
            messages.error(request, f'Ticket #{ticket_id} not found.')
    
    return render(request, 'staff_dashboard/checkins/checkin.html')

@staff_required
def checkin_list(request):
    checkins = Checkin.objects.select_related('ticket', 'staff', 'ticket__customer', 'ticket__schedule').order_by('-checkin_time')
    return render(request, 'staff_dashboard/checkins/list.html', {'checkins': checkins})

# API Views
@staff_required
def schedule_list_api(request):
    schedules = Schedule.objects.all().select_related('bus', 'route')
    data = []
    
    for schedule in schedules:
        data.append({
            'id': schedule.id,
            'bus': schedule.bus.plate_number,
            'route': f"{schedule.route.departure} → {schedule.route.destination}",
            'departure_time': schedule.departure_time.isoformat(),
            'arrival_time': schedule.arrival_time.isoformat(),
            'price': float(schedule.price),
            'available_seats': schedule.available_seats,
        })
    
    return JsonResponse(data, safe=False)

# Notifications View
@staff_required
def notification_list(request):
    """Staff view for notifications"""
    notifications = Notification.objects.filter(user=request.user).order_by('-created_at')
    return render(request, 'staff_dashboard/notifications/list.html', {'notifications': notifications})

# Refund Management View
@staff_required
def refund_management(request):
    """Staff dashboard to manage refund requests"""
    # Separate queries for different sections
    pending_refunds = RefundRequest.objects.filter(
        status='pending'
    ).select_related('ticket', 'ticket__schedule', 'ticket__customer', 'user').order_by('-created_at')
    
    processed_refunds = RefundRequest.objects.filter(
        status='processed'
    ).select_related('ticket', 'ticket__schedule', 'ticket__customer', 'user').order_by('-created_at')
    
    # Filter by status if provided (for backward compatibility)
    status_filter = request.GET.get('status')
    if status_filter:
        if status_filter == 'pending':
            refunds = pending_refunds
        elif status_filter == 'processed':
            refunds = processed_refunds
        else:
            refunds = RefundRequest.objects.filter(
                status=status_filter
            ).select_related('ticket', 'ticket__schedule', 'ticket__customer', 'user').order_by('-created_at')
        
        return render(request, 'staff_dashboard/refunds/list.html', {
            'refunds': refunds,
            'status_filter': status_filter
        })
    
    return render(request, 'staff_dashboard/refunds/list.html', {
        'pending_refunds': pending_refunds,
        'processed_refunds': processed_refunds,
        'show_sections': True,  # Flag to show sectioned view
    })

# Process Refund View
@staff_required
def process_refund(request, refund_id):
    """Process a medical refund (approve + send money)"""
    if request.method != 'POST':
        messages.error(request, 'Invalid request method')
        return redirect('refund_management')
    
    refund = get_object_or_404(RefundRequest, pk=refund_id)
    ticket = refund.ticket
    
    # Check if this is a medical refund (should be pending)
    if refund.status != 'pending' or refund.reason != 'medical':
        messages.warning(request, f'Only pending medical refunds can be processed here')
        return redirect('refund_management')
    
    try:
        print(f"💰 PROCESSING MEDICAL REFUND #{refund.id} for ticket #{ticket.id}")
        
        # 1. Get the original payment for this ticket
        payment = Payment.objects.filter(ticket=ticket).first()
        if not payment:
            messages.error(request, f"No payment found for ticket #{ticket.id}")
            return redirect('refund_management')
        
        print(f"💰 Found payment: {payment.id}, Amount: {payment.amount}")
        
        # 2. Get the Stripe transaction
        stripe_transaction = payment.stripe_transaction
        if not stripe_transaction:
            messages.error(request, f"No Stripe transaction found for payment")
            return redirect('refund_management')
        
        print(f"💰 Stripe transaction: {stripe_transaction.id}, Intent: {stripe_transaction.stripe_payment_intent_id}")
        
        # 3. Get the Stripe Payment Intent ID
        payment_intent_id = stripe_transaction.stripe_payment_intent_id
        if not payment_intent_id:
            messages.error(request, 'No Stripe Payment Intent ID found')
            return redirect('refund_management')
        
        # 4. Calculate refund amount in cents
        amount_cents = int(float(refund.requested_amount) * 100)
        print(f"💰 Refund amount: {refund.requested_amount} ETB = {amount_cents} cents")
        
        # 5. Create Stripe refund
        stripe_refund = stripe.Refund.create(
            payment_intent=payment_intent_id,
            amount=amount_cents,
            reason='requested_by_customer',
            metadata={
                'refund_request_id': str(refund.id),
                'ticket_id': str(ticket.id),
                'customer_email': refund.user.email,
                'medical_approved': 'true',
                'approved_by_staff': request.user.username
            }
        )
        
        print(f"💰 Stripe refund created: {stripe_refund.id}")
        
        # 6. Update refund status to processed
        refund.status = 'processed'
        refund.stripe_refund_id = stripe_refund.id
        refund.processed_at = timezone.now()
        refund.approved_amount = refund.requested_amount  # Set approved amount
        refund.save()
        
        # 7. Update ticket refund status
        ticket.refund_status = 'processed'
        ticket.save()
        
        # 8. Send HTML email to customer
        try:
            from django.template.loader import render_to_string
            
            context = {
                'customer_name': f"{refund.user.first_name} {refund.user.last_name}".strip() or refund.user.username,
                'refund_amount': refund.requested_amount,
                'ticket_id': ticket.id,
                'stripe_refund_id': stripe_refund.id,
                'processed_date': timezone.now().strftime("%B %d, %Y"),
                'medical_approved': True,
                'approved_by': request.user.get_full_name() or request.user.username,
            }
            
            html_message = render_to_string('email/refund_medical_approved.html', context)
            plain_message = f'Your medical refund request has been approved and processed!\nAmount: {refund.requested_amount} ETB\nRefund ID: {stripe_refund.id}\nApproved by: {request.user.get_full_name()}\nMoney will appear in 5-10 business days.'
            
            send_mail(
                subject='GoldenBus - Medical Refund Approved & Processed',
                message=plain_message,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[refund.user.email],
                html_message=html_message,
                fail_silently=True,
            )
            print(f"💰 Medical approval email sent to {refund.user.email}")
        except Exception as email_error:
            print(f"💰 Email error: {email_error}")
        
        # 9. Create notification that medical refund was processed
        Notification.objects.create(
            user=request.user,
            notification_type='refund_processed',
            title='Medical Refund Processed',
            message=f'Medical refund #{refund.id} approved and processed. Amount: {refund.requested_amount} ETB.',
            related_refund=refund,
            is_read=False
        )
        
        messages.success(request, f'Medical refund #{refund.id} approved and processed! Refund ID: {stripe_refund.id}')
        
    except stripe.error.StripeError as e:
        error_msg = f'Stripe error: {str(e)}'
        print(f"💰 {error_msg}")
        messages.error(request, error_msg)
    except Exception as e:
        error_msg = f'Error processing refund: {str(e)}'
        print(f"💰 {error_msg}")
        import traceback
        traceback.print_exc()
        messages.error(request, error_msg)
    
    return redirect('refund_management')

# Manual Refund Creation View
@staff_required
def create_manual_refund(request):
    """
    View for staff to manually create refunds for ALL tickets in a canceled schedule
    """
    print("=== DEBUG: Manual refund view called ===")
    
    if request.method == 'POST':
        print("=== DEBUG: POST request received ===")
        form = ManualScheduleRefundForm(request.POST)
        
        print(f"=== DEBUG: Form is valid? {form.is_valid()}")
        
        if form.is_valid():
            schedule = form.cleaned_data['schedule']
            reason = form.cleaned_data['reason']
            notes = form.cleaned_data['notes']
            refund_non_refundable = form.cleaned_data.get('refund_non_refundable', False)
            
            print(f"=== DEBUG: Schedule ID: {schedule.id}, Reason: {reason}")
            
            # Get all tickets for this schedule
            tickets = schedule.ticket_set.all()
            print(f"=== DEBUG: Found {tickets.count()} tickets")
            
            # Filter by refundable status
            if not refund_non_refundable:
                tickets = tickets.filter(ticket_type='refundable')
            
            if not tickets.exists():
                messages.warning(
                    request,
                    f'No tickets found for schedule #{schedule.id}. ' +
                    f'{"No refundable tickets found." if not refund_non_refundable else "No tickets at all found."}'
                )
                return redirect('create_manual_refund')
            
            successful_refunds = 0
            failed_refunds = []
            
            for ticket in tickets:
                try:
                    print(f"=== DEBUG: Processing ticket #{ticket.id}")
                    
                    # Skip if ticket already has refund
                    if RefundRequest.objects.filter(ticket=ticket).exists():
                        print(f"=== DEBUG: Ticket #{ticket.id} already has refund")
                        failed_refunds.append(f"Ticket #{ticket.id} - Already has refund")
                        continue
                    
                    # Calculate refund amount (100% for manual schedule refunds)
                    refund_percentage = 100
                    
                    # Get refund amount - try actual paid amount first, fallback to schedule price
                    try:
                        payment = Payment.objects.filter(ticket=ticket).first()
                        if payment:
                            refund_amount = float(payment.amount)
                            print(f"=== DEBUG: Using actual paid amount: {refund_amount} ETB")
                        else:
                            refund_amount = float(ticket.schedule.price)
                            print(f"=== DEBUG: Using schedule price: {refund_amount} ETB (no payment found)")
                    except Exception as e:
                        refund_amount = float(ticket.schedule.price)
                        print(f"=== DEBUG: Error getting payment: {e}, using schedule price: {refund_amount} ETB")
                    
                    print(f"=== DEBUG: Creating refund for ticket #{ticket.id}, amount: {refund_amount}")
                    
                    # Create refund request
                    refund = RefundRequest.objects.create(
                        user=ticket.customer,
                        ticket=ticket,
                        reason=reason,
                        requested_amount=refund_amount,
                        refund_percentage=refund_percentage,
                        notes=notes,
                        status='pending',  # Will be processed immediately
                        is_holiday_refund=(reason == 'holiday'),
                        medical_certificate=None,
                        processed_by=request.user,
                        created_at=timezone.now()
                    )
                    
                    print(f"=== DEBUG: Refund #{refund.id} created successfully")
                    
                    # Process refund via Stripe
                    try:
                        print(f"=== DEBUG: Attempting Stripe refund for ticket #{ticket.id}")
                        
                        # Get payment for this ticket
                        payment = Payment.objects.filter(ticket=ticket).first()
                        print(f"=== DEBUG: Payment found? {payment is not None}")
                        
                        if payment and hasattr(payment, 'stripe_transaction'):
                            print(f"=== DEBUG: Has stripe_transaction? {payment.stripe_transaction is not None}")
                            payment_intent_id = payment.stripe_transaction.stripe_payment_intent_id
                            
                            if payment_intent_id:
                                print(f"=== DEBUG: Processing Stripe refund with intent: {payment_intent_id}")
                                stripe_refund = stripe.Refund.create(
                                    payment_intent=payment_intent_id,
                                    amount=int(refund_amount * 100),  # Convert to cents
                                    reason='requested_by_customer',
                                    metadata={
                                        'refund_request_id': str(refund.id),
                                        'ticket_id': str(ticket.id),
                                        'schedule_cancellation': 'true',
                                        'staff_user': request.user.username,
                                        'reason': reason
                                    }
                                )
                                
                                # Update refund with Stripe info
                                refund.stripe_refund_id = stripe_refund.id
                                refund.status = 'processed'
                                refund.processed_at = timezone.now()
                                refund.save()
                                
                                # Update ticket
                                ticket.refund_status = 'processed'
                                ticket.save()
                                
                                # SEND EMAIL NOTIFICATION TO CUSTOMER
                                try:
                                    from django.template.loader import render_to_string
                                    
                                    context = {
                                        'customer_name': f"{ticket.customer.first_name} {ticket.customer.last_name}".strip() or ticket.customer.username,
                                        'refund_amount': refund_amount,
                                        'ticket_id': ticket.id,
                                        'stripe_refund_id': stripe_refund.id,
                                        'processed_date': timezone.now().strftime("%B %d, %Y"),
                                        'reason': 'Company Cancellation' if reason == 'company_cancelled' else 'Holiday Period',
                                        'schedule_canceled': True,
                                        'schedule_details': f"{schedule.route.departure} to {schedule.route.destination} on {schedule.departure_time.strftime('%B %d, %Y')}"
                                    }
                                    
                                    html_message = render_to_string('staff_dashboard/email/refund_processed.html', context)
                                    plain_message = f'Your refund has been processed due to schedule cancellation.\nAmount: {refund_amount} ETB\nRefund ID: {stripe_refund.id}\nSchedule: {schedule.route.departure} to {schedule.route.destination}\nMoney will appear in 5-10 business days.'
                                    
                                    send_mail(
                                        subject='GoldenBus - Schedule Cancelled & Refund Processed',
                                        message=plain_message,
                                        from_email=settings.DEFAULT_FROM_EMAIL,
                                        recipient_list=[ticket.customer.email],
                                        html_message=html_message,
                                        fail_silently=True,
                                    )
                                    print(f"=== DEBUG: Email sent to {ticket.customer.email}")
                                except Exception as email_error:
                                    print(f"=== DEBUG: Email error: {email_error}")
                                
                                successful_refunds += 1
                                print(f"=== DEBUG: Stripe refund successful: {stripe_refund.id}")
                            else:
                                print(f"=== DEBUG: No Stripe payment intent ID found")
                                # No Stripe payment found
                                refund.status = 'approved'
                                refund.save()
                                failed_refunds.append(f"Ticket #{ticket.id} - No Stripe payment intent")
                        else:
                            print(f"=== DEBUG: No payment or stripe_transaction found")
                            # No payment found
                            refund.status = 'approved'
                            refund.save()
                            failed_refunds.append(f"Ticket #{ticket.id} - No payment record")
                            
                    except stripe.error.StripeError as e:
                        print(f"=== DEBUG: Stripe error: {str(e)}")
                        # Stripe error
                        refund.status = 'failed'
                        refund.notes = f"{notes}\n\nStripe error: {str(e)}" if notes else f"Stripe error: {str(e)}"
                        refund.save()
                        failed_refunds.append(f"Ticket #{ticket.id} - Stripe error: {str(e)[:50]}...")
                        
                    except Exception as e:
                        print(f"=== DEBUG: Other error in Stripe processing: {str(e)}")
                        refund.status = 'failed'
                        refund.notes = f"{notes}\n\nError: {str(e)}" if notes else f"Error: {str(e)}"
                        refund.save()
                        failed_refunds.append(f"Ticket #{ticket.id} - Error: {str(e)[:50]}...")
                        
                except Exception as e:
                    print(f"=== DEBUG: General error with ticket #{ticket.id}: {str(e)}")
                    failed_refunds.append(f"Ticket #{ticket.id} - Error: {str(e)}")
            
            # Show results
            print(f"=== DEBUG: Results - Successful: {successful_refunds}, Failed: {len(failed_refunds)}")
            
            if successful_refunds > 0:
                messages.success(
                    request,
                    f'✅ Successfully processed {successful_refunds} refund(s) for schedule #{schedule.id}. ' +
                    f'Total tickets: {tickets.count()}'
                )
            
            if failed_refunds:
                messages.warning(
                    request,
                    f'⚠️ {len(failed_refunds)} refund(s) failed. Check refund management for details.'
                )
            
            return redirect('refund_management')
    else:
        form = ManualScheduleRefundForm()
    
    context = {
        'form': form,
        'title': 'Create Schedule Refund',
    }
    return render(request, 'staff_dashboard/refunds/create_refund.html', context)