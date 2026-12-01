from django.shortcuts import render, redirect, get_object_or_404
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from django.http import JsonResponse
from django.utils import timezone
from django.db.models import Sum, Count
from datetime import datetime, timedelta
from core.models import Schedule, Ticket, Checkin, User, Bus, Route
from .forms import ScheduleForm
from .utils.ethiopian_calendar import ethiopian_calendar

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

# Staff permission check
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
    active_schedules = Schedule.objects.filter(departure_time__gte=timezone.now()).count()
    total_tickets = Ticket.objects.count()
    today_tickets = Ticket.objects.filter(booking_date__date=today).count()
    total_checkins = Checkin.objects.count()
    today_checkins = Checkin.objects.filter(checkin_time__date=today).count()
    
    # Published schedules count
    published_schedules = Schedule.objects.filter(is_published=True).count()
    
    # Upcoming schedules (next 7 days)
    upcoming_schedules = Schedule.objects.filter(
        departure_time__range=[timezone.now(), timezone.now() + timedelta(days=7)]
    ).select_related('bus', 'route').order_by('departure_time')[:5]
    
    # Recent check-ins
    recent_checkins = Checkin.objects.select_related('ticket', 'staff', 'ticket__customer', 'ticket__schedule').order_by('-checkin_time')[:5]
    
    # Ethiopian calendar data - FIXED METHOD NAME
    ethiopian_date = ethiopian_calendar.get_current_ethiopian_date()  # CHANGED THIS LINE
    
    context = {
        'counts': {
            'total_schedules': total_schedules,
            'active_schedules': active_schedules,
            'published_schedules': published_schedules,
            'total_tickets': total_tickets,
            'today_tickets': today_tickets,
            'total_checkins': total_checkins,
            'today_checkins': today_checkins,
        },
        'upcoming_schedules': upcoming_schedules,
        'recent_checkins': recent_checkins,
        'ethiopian_date': ethiopian_date,
        'today': today,
        'now': timezone.now(),
    }
    
    return render(request, 'staff_dashboard/home.html', context)

# Schedule Management - UPDATED VERSION
@staff_required
def schedule_list(request):
    # Get all schedules
    schedules = Schedule.objects.all().select_related('bus', 'route').order_by('-departure_time')
    
    # Calculate statistics
    published_count = schedules.filter(is_published=True).count()
    upcoming_count = schedules.filter(departure_time__gt=timezone.now()).count()
    
    # Calculate total available seats
    total_available_seats_result = schedules.aggregate(total=Sum('available_seats'))
    total_available_seats = total_available_seats_result['total'] or 0
    
    # Get current Ethiopian date
    eth_date_data = ethiopian_calendar.get_current_ethiopian_date()
    
    # Format Ethiopian date for display
    ethiopian_date = f"{eth_date_data['day']} {eth_date_data['month_name']} {eth_date_data['year_display']}"
    
    context = {
        'schedules': schedules,
        'now': timezone.now(),
        'published_count': published_count,
        'upcoming_count': upcoming_count,
        'total_available_seats': total_available_seats,
        'ethiopian_date': ethiopian_date,
    }
    
    return render(request, 'staff_dashboard/schedules/list.html', context)
# In your views.py (staff_dashboard/views.py)
@staff_required
def schedule_add(request):
    if request.method == 'POST':
        form = ScheduleForm(request.POST)
        if form.is_valid():
            try:
                schedule = form.save(commit=False)
                
                # Check for bus conflicts
                conflicts = Schedule.get_bus_conflicts(
                    schedule.bus,
                    schedule.departure_time,
                    schedule.arrival_time
                )
                
                if conflicts.exists():
                    # Get conflict details for message
                    conflict_details = []
                    for conflict in conflicts[:3]:  # Show first 3 conflicts
                        conflict_details.append(
                            f"Schedule #{conflict.id}: {conflict.departure_time.strftime('%Y-%m-%d %H:%M')} "
                            f"to {conflict.arrival_time.strftime('%H:%M')} "
                            f"({conflict.route.departure} → {conflict.route.destination})"
                        )
                    
                    messages.warning(request, 
                        f'⚠️ Bus {schedule.bus.plate_number} has scheduling conflicts! '
                        f'Please choose a different time or bus.\n\n'
                        f'Conflicts:\n' + '\n'.join(conflict_details)
                    )
                    return render(request, 'staff_dashboard/schedules/add.html', {'form': form})
                
                # No conflicts, save the schedule
                schedule.save()
                messages.success(request, f'Schedule #{schedule.id} created successfully!')
                return redirect('schedule_list')
            except Exception as e:
                messages.error(request, f'Error saving schedule: {str(e)}')
        else:
            messages.error(request, 'Please correct the errors below.')
    else:
        form = ScheduleForm()
    
    return render(request, 'staff_dashboard/schedules/add.html', {'form': form})
# In your views.py
@staff_required
def schedule_edit(request, pk):
    schedule = get_object_or_404(Schedule, pk=pk)
    
    if request.method == 'POST':
        form = ScheduleForm(request.POST, instance=schedule)
        if form.is_valid():
            # Get the schedule instance but don't save yet
            updated_schedule = form.save(commit=False)
            
            # IMPORTANT: Only update is_published if checkbox is checked
            # Otherwise, keep the current publish status
            publish_immediately = request.POST.get('publish_immediately') == 'true'
            
            if publish_immediately:
                updated_schedule.is_published = True
            else:
                # Keep the existing publish status unless explicitly unchecked
                # Or set to False if you want unchecked to mean unpublish
                updated_schedule.is_published = False
            
            updated_schedule.save()
            
            messages.success(request, 'Schedule updated successfully!')
            return redirect('schedule_list')
    else:
        form = ScheduleForm(instance=schedule)
    
    context = {
        'form': form,
        'schedule': schedule,
        'calendar_system': 'ethiopian',  # or get from schedule
    }
    
    return render(request, 'staff_dashboard/schedules/edit.html', context)

@staff_required
def schedule_delete(request, pk):
    schedule = get_object_or_404(Schedule, pk=pk)
    if request.method == 'POST':
        schedule_id = schedule.id
        schedule.delete()
        messages.success(request, f'Schedule #{schedule_id} deleted successfully!')
        return redirect('schedule_list')
    
    return render(request, 'staff_dashboard/schedules/delete.html', {'schedule': schedule})
# In your views.py
@staff_required
def check_bus_conflicts_api(request):
    """API endpoint to check for bus scheduling conflicts"""
    bus_id = request.GET.get('bus')
    departure_str = request.GET.get('departure')
    arrival_str = request.GET.get('arrival')
    
    if not all([bus_id, departure_str, arrival_str]):
        return JsonResponse({'error': 'Missing parameters'}, status=400)
    
    try:
        bus = Bus.objects.get(id=bus_id)
        departure_time = timezone.make_aware(datetime.fromisoformat(departure_str))
        arrival_time = timezone.make_aware(datetime.fromisoformat(arrival_str))
        
        conflicts = Schedule.get_bus_conflicts(bus, departure_time, arrival_time)
        
        conflict_list = []
        for conflict in conflicts[:5]:  # Limit to 5 conflicts
            conflict_list.append({
                'id': conflict.id,
                'departure_time': conflict.departure_time.strftime('%Y-%m-%d %H:%M'),
                'arrival_time': conflict.arrival_time.strftime('%H:%M'),
                'route': f"{conflict.route.departure} → {conflict.route.destination}"
            })
        
        return JsonResponse({
            'has_conflict': conflicts.exists(),
            'conflict_count': conflicts.count(),
            'conflicts': conflict_list,
            'bus_name': bus.plate_number
        })
    except Exception as e:
        return JsonResponse({'error': str(e)}, status=500)
# NEW: Schedule Publishing Views
@staff_required
def schedule_publish(request, pk):
    """Publish a single schedule to customers"""
    schedule = get_object_or_404(Schedule, pk=pk)
    
    try:
        schedule.is_published = True
        schedule.published_at = timezone.now()
        schedule.save()
        
        return JsonResponse({
            'success': True,
            'message': f'Schedule #{schedule.id} published to customers'
        })
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        })

@staff_required
def schedule_unpublish(request, pk):
    """Unpublish a schedule from customers"""
    schedule = get_object_or_404(Schedule, pk=pk)
    
    try:
        schedule.is_published = False
        schedule.published_at = None
        schedule.save()
        
        return JsonResponse({
            'success': True,
            'message': f'Schedule #{schedule.id} unpublished from customers'
        })
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        })

@staff_required
def publish_next_7_days(request):
    """Bulk publish all schedules for next 7 days"""
    try:
        start_date = timezone.now()
        end_date = start_date + timedelta(days=7)
        
        # Get unpublished schedules for next 7 days
        schedules = Schedule.objects.filter(
            departure_time__range=[start_date, end_date],
            is_published=False
        )
        
        published_count = 0
        for schedule in schedules:
            schedule.is_published = True
            schedule.published_at = timezone.now()
            schedule.save()
            published_count += 1
        
        return JsonResponse({
            'success': True,
            'published_count': published_count,
            'message': f'Published {published_count} schedules to customers'
        })
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        })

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
    checkins = Checkin.objects.all().select_related(
        'ticket', 
        'ticket__customer', 
        'ticket__schedule', 
        'ticket__schedule__route',
        'staff'
    ).order_by('-checkin_time')
    
    today = timezone.now().date()
    today_checkins_count = checkins.filter(checkin_time__date=today).count()
    distinct_staff_count = checkins.values('staff').distinct().count()
    
    context = {
        'checkins': checkins,
        'today_checkins_count': today_checkins_count,
        'distinct_staff_count': distinct_staff_count,
    }
    return render(request, 'staff_dashboard/checkins/list.html', context)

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
            'is_published': schedule.is_published,
        })
    
    return JsonResponse(data, safe=False)

@staff_required
def current_ethiopian_date_api(request):
    """API endpoint to get current Ethiopian date - NOW SHOWS 2017/2018"""
    try:
        ethiopian_date = ethiopian_calendar.get_current_ethiopian_date()
        
        return JsonResponse({
            'ethiopian_date': f"{ethiopian_date['day']} {ethiopian_date['month_name']} {ethiopian_date['year_display']}",
            'ethiopian_year': ethiopian_date['year_display'],  # Now returns "2017/2018"
            'ethiopian_month': ethiopian_date['month'],
            'ethiopian_day': ethiopian_date['day']
        })
    except Exception as e:
        return JsonResponse({
            'error': str(e),
            'ethiopian_date': '20 ኅዳር 2017/2018'  # Fallback
        })

# Add this function to your views.py
@staff_required
def convert_ethiopian_date_api(request):
    """API endpoint to convert Ethiopian date to Gregorian"""
    year = request.GET.get('year')
    month = request.GET.get('month')
    day = request.GET.get('day')
    
    if not all([year, month, day]):
        return JsonResponse({'error': 'Missing parameters'})
    
    try:
        # Extract year from format like "2018/2019"
        if isinstance(year, str) and '/' in year:
            eth_year_int = int(year.split('/')[0])
        else:
            eth_year_int = int(year)
        
        gregorian_date = ethiopian_calendar.ethiopian_to_gregorian(
            eth_year_int, int(month), int(day)
        )
        date_str = gregorian_date.strftime('%B %d, %Y')
        return JsonResponse({
            'gregorian_date': date_str,
            'iso_date': gregorian_date.isoformat()
        })
    except Exception as e:
        return JsonResponse({'error': str(e)})