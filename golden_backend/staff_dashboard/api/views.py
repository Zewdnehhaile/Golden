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
# Initialize Stripe
stripe.api_key = settings.STRIPE_SECRET_KEY
# Decorator to check for staff user
def staff_required(function):
    def wrapper(request, *args, **kwargs):
        if not request.user.is_authenticated or request.user.user_type != 'staff':
            messages.error(request, 'Access denied. Staff login required.')
            return redirect('staff_login')
        return function(request, *args, **kwargs)
    return wrapper

# Staff Login
def staff_login(request):
    if request.user.is_authenticated and request.user.user_type == 'staff':
        return redirect('staff_home')
    
    if request.method == 'POST':
        username = request.POST.get('username')
        password = request.POST.get('password')
        user = authenticate(request, username=username, password=password)
        
        if user is not None and user.user_type == 'staff':
            login(request, user)
            messages.success(request, f'Welcome back, {user.username}!')
            return redirect('staff_home')
        else:
            messages.error(request, 'Invalid credentials or not a staff account.')
    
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
    
    # Recent unread notifications
    recent_unread_notifications = Notification.objects.filter(
        user=request.user,
        is_read=False
    ).order_by('-created_at')[:5]
    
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
        'recent_notifications': recent_unread_notifications,
    }
    
    return render(request, 'staff_dashboard/home.html', context)

# Schedule Management
@staff_required
def schedule_list(request):
    schedules = Schedule.objects.all().select_related('bus', 'route').order_by('-departure_time')
    return render(request, 'staff_dashboard/schedules/list.html', {'schedules': schedules})

@staff_required
def schedule_add(request):
    if request.method == 'POST':
        form = ScheduleForm(request.POST)
        if form.is_valid():
            schedule = form.save()
            messages.success(request, f'Schedule #{schedule.id} created successfully!')
            return redirect('schedule_list')
    else:
        form = ScheduleForm()
    
    return render(request, 'staff_dashboard/schedules/add.html', {'form': form})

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
            is_read=True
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