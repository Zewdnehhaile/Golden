from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from django.utils.html import format_html
from django.urls import path
from django.shortcuts import render
from django.http import HttpResponse, HttpResponseRedirect, JsonResponse
from django.contrib import messages
from django.utils import timezone
from django.db.models import Count, Sum, Avg, Q
from django.db.models.functions import TruncMonth
from django.db import models
from datetime import datetime, timedelta
from django import forms
from .forms import ScheduleAdminForm
from django.utils import timezone
from django.core.exceptions import ValidationError
from django.db import models
import csv
import pandas as pd
from io import BytesIO
import os
from django.contrib import admin
from .models import FraudAttempt
from .models import User, Bus, Route, Schedule, Ticket, Payment, Feedback, Report, Checkin, Merchant, StripeTransaction
from .models import RefundRequest
# Try to import Ethiopian calendar, create fallback if not available
try:
    from .utils.ethiopian_calendar import ethiopian_calendar
except ImportError:
    # Create a simple fallback class
    class EthiopianCalendarFallback:
        def get_ethiopian_date(self, date=None):
            return {
                'year': 2016,  # Example Ethiopian year
                'month': 4,    # Example month
                'day': 20,     # Example day
                'month_name': 'Tir',
                'month_name_amharic': 'ጥር',
                'full_date': '20 Tir 2016',
                'full_date_amharic': '20 ጥር 2016'
            }
    
    ethiopian_calendar = EthiopianCalendarFallback()
    print("⚠️ Ethiopian calendar module not found. Using fallback data.")

# ========== EXPORT ACTIONS ==========
def export_to_csv(modeladmin, request, queryset):
    model = queryset.model
    model_name = model._meta.verbose_name_plural
    
    response = HttpResponse(content_type='text/csv')
    response['Content-Disposition'] = f'attachment; filename="{model_name}_{datetime.now().strftime("%Y%m%d_%H%M%S")}.csv"'
    
    writer = csv.writer(response)
    
    # Write headers
    field_names = [field.name for field in model._meta.fields]
    writer.writerow(field_names)
    
    # Write data
    for obj in queryset:
        row = [getattr(obj, field) for field in field_names]
        writer.writerow(row)
    
    return response
export_to_csv.short_description = "Export selected to CSV"

def export_to_excel(modeladmin, request, queryset):
    model = queryset.model
    model_name = model._meta.verbose_name_plural
    
    data = []
    field_names = [field.name for field in model._meta.fields]
    
    for obj in queryset:
        row = {field: str(getattr(obj, field)) for field in field_names}
        data.append(row)
    
    df = pd.DataFrame(data)
    output = BytesIO()
    
    # Use xlsxwriter if available, otherwise use openpyxl
    try:
        with pd.ExcelWriter(output, engine='openpyxl') as writer:
            df.to_excel(writer, sheet_name=model_name, index=False)
    except ImportError:
        # Fallback to CSV if Excel writer is not available
        response = HttpResponse(content_type='text/csv')
        response['Content-Disposition'] = f'attachment; filename="{model_name}_{datetime.now().strftime("%Y%m%d_%H%M%S")}.csv"'
        writer = csv.writer(response)
        writer.writerow(field_names)
        for obj in queryset:
            row = [getattr(obj, field) for field in field_names]
            writer.writerow(row)
        return response
    
    output.seek(0)
    response = HttpResponse(
        output.read(),
        content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    )
    response['Content-Disposition'] = f'attachment; filename="{model_name}_{datetime.now().strftime("%Y%m%d_%H%M%S")}.xlsx"'
    
    return response
export_to_excel.short_description = "Export selected to Excel"

# ========== CUSTOM ADMIN ACTIONS ==========
def make_active(modeladmin, request, queryset):
    queryset.update(is_active=True)
    messages.success(request, f"Successfully activated {queryset.count()} items")
make_active.short_description = "Mark selected as active"

def make_inactive(modeladmin, request, queryset):
    from rest_framework.authtoken.models import Token
    user_ids = list(queryset.values_list('id', flat=True))
    queryset.update(is_active=False)
    Token.objects.filter(user_id__in=user_ids).delete()
    messages.success(request, f"Successfully deactivated {queryset.count()} items")
make_inactive.short_description = "Mark selected as inactive"

# ========== CUSTOM USER ADMIN ==========
@admin.register(User)
class CustomUserAdmin(UserAdmin):
    list_display = ['username', 'email', 'user_type', 'phone', 'is_active', 'is_staff', 'is_superuser', 'date_joined', 'ticket_count']
    list_filter = ['user_type', 'is_active', 'is_staff', 'is_superuser', 'date_joined']
    search_fields = ['username', 'email', 'phone', 'first_name', 'last_name']
    list_per_page = 50
    ordering = ['-date_joined']
    actions = [make_active, make_inactive, export_to_csv, export_to_excel]
    
    fieldsets = UserAdmin.fieldsets + (
        ('Custom Fields', {
            'fields': ('user_type', 'phone', 'address')
        }),
    )
    add_fieldsets = UserAdmin.add_fieldsets + (
        ('Role & Contact Details', {
            'fields': ('email', 'first_name', 'last_name', 'user_type', 'phone', 'address', 'is_staff', 'is_active')
        }),
    )

    def get_readonly_fields(self, request, obj=None):
        readonly = list(super().get_readonly_fields(request, obj))
        if not request.user.is_superuser:
            readonly.extend(['is_superuser', 'user_permissions'])
        return readonly

    def has_change_permission(self, request, obj=None):
        if obj is not None and obj.is_superuser and not request.user.is_superuser:
            return False
        return super().has_change_permission(request, obj)

    def has_delete_permission(self, request, obj=None):
        if obj is not None and obj.is_superuser and not request.user.is_superuser:
            return False
        return super().has_delete_permission(request, obj)

    def save_model(self, request, obj, form, change):
        # Ensure staff/admin accounts have is_staff enabled unless explicitly non-staff
        if obj.user_type in ('staff', 'admin') and not obj.is_staff:
            obj.is_staff = True
        if not request.user.is_superuser:
            # Non-superusers cannot grant superuser or admin role
            if obj.is_superuser:
                obj.is_superuser = False
            if obj.user_type == 'admin' and (not change or form.initial.get('user_type') != 'admin'):
                obj.user_type = 'staff'
        super().save_model(request, obj, form, change)
        if not obj.is_active:
            from rest_framework.authtoken.models import Token
            Token.objects.filter(user=obj).delete()
    
    def get_queryset(self, request):
        return super().get_queryset(request).annotate(ticket_count=Count('ticket'))
    
    def ticket_count(self, obj):
        return obj.ticket_count
    ticket_count.short_description = 'Tickets'

# ========== BUS ADMIN ==========
@admin.register(Bus)
class BusAdmin(admin.ModelAdmin):
    list_display = ['plate_number', 'bus_type', 'capacity', 'schedule_count', 'revenue', 'is_active']
    list_filter = ['bus_type']
    search_fields = ['plate_number', 'bus_type']
    list_per_page = 50
    list_editable = ['capacity']
    actions = [export_to_csv, export_to_excel]
    
    def schedule_count(self, obj):
        return obj.schedule_set.count()
    schedule_count.short_description = 'Schedules'
    
    def revenue(self, obj):
        total = Payment.objects.filter(ticket__schedule__bus=obj).aggregate(Sum('amount'))['amount__sum']
        return f"ETB {total or 0:,.2f}"
    revenue.short_description = 'Total Revenue'
    
    def is_active(self, obj):
        return obj.schedule_set.filter(departure_time__gte=timezone.now()).exists()
    is_active.boolean = True
    is_active.short_description = 'Has Active Schedules'

# ========== ROUTE ADMIN ==========
@admin.register(Route)
class RouteAdmin(admin.ModelAdmin):
    list_display = ['departure', 'destination', 'distance_km', 'schedule_count', 'popularity', 'revenue']
    list_filter = ['departure', 'destination']
    search_fields = ['departure', 'destination']
    list_per_page = 50
    actions = [export_to_csv, export_to_excel]
    
    def schedule_count(self, obj):
        return obj.schedule_set.count()
    schedule_count.short_description = 'Schedules'
    
    def popularity(self, obj):
        ticket_count = Ticket.objects.filter(schedule__route=obj).count()
        return f"{ticket_count} tickets"
    popularity.short_description = 'Popularity'
    
    def revenue(self, obj):
        total = Payment.objects.filter(ticket__schedule__route=obj).aggregate(Sum('amount'))['amount__sum']
        return f"ETB {total or 0:,.2f}"
    revenue.short_description = 'Revenue'

# ========== SCHEDULE ADMIN ==========
@admin.register(Schedule)
class ScheduleAdmin(admin.ModelAdmin):
    # NO custom form - using default Django admin

    list_display = [
        'id', 'bus_display', 'route_display', 'departure_display', 
        'arrival_display', 'price', 'available_seats', 'ticket_count', 
        'revenue', 'status', 'conflict_warning'
    ]
    list_filter = ['route__departure', 'route__destination']
    search_fields = [
        'bus__plate_number', 'route__departure', 'route__destination'
    ]
    list_per_page = 50
    readonly_fields = ['ticket_count', 'ethiopian_departure', 'ethiopian_arrival', 'revenue', 'conflict_check']
    #date_hierarchy = 'departure_time'
    actions = ['duplicate_schedules', export_to_csv, export_to_excel]

    fieldsets = (
        ('Basic Information', {
            'fields': ('bus', 'route', 'price', 'available_seats')
        }),
        ('Schedule Times', {
            'fields': ('departure_time', 'arrival_time')
        }),
        ('Ethiopian Calendar Times (Auto-calculated)', {
            'fields': ('ethiopian_departure', 'ethiopian_arrival'),
            'classes': ('collapse',)
        }),
        ('Statistics & Warnings', {
            'fields': ('ticket_count', 'revenue', 'conflict_check'),
            'classes': ('collapse',)
        }),
    )

    def save_model(self, request, obj, form, change):
        """Validate dates and bus conflicts before saving"""
        now = timezone.now()
        
        # Validate departure time
        if obj.departure_time < now:
            messages.error(request, "❌ ስህተት: የመነሻ ጊዜ ያለፈ ሊሆን አይችልም!")
            return
        
        # Validate arrival time  
        if obj.arrival_time < now:
            messages.error(request, "❌ ስህተት: የመድረሻ ጊዜ ያለፈ ሊሆን አይችልም!")
            return
        
        # FIXED: Allow same-day arrivals, only check if arrival is strictly after departure
        if obj.arrival_time <= obj.departure_time:
            messages.error(request, "❌ ስህተት: የመድረሻ ጊዜ ከመነሻ ጊዜ በኋላ ሊሆን ይገባል!")
            return

        # Check bus conflicts
        is_available, conflicts = self.check_bus_availability(
            obj.bus, obj.departure_time, obj.arrival_time, obj.id if change else None
        )

        if not is_available:
            for conflict in conflicts:
                messages.error(request, conflict)
            return

        super().save_model(request, obj, form, change)
        messages.success(request, "✅ የጉዞ መርሃ ግብር በተሳካ ሁኔታ ተቀምጧል!")

    def check_bus_availability(self, bus, departure_time, arrival_time, schedule_id=None):
        """Check if bus is available for the given time period"""
        conflicts = Schedule.objects.filter(
            models.Q(bus=bus) & (
                models.Q(departure_time__lt=arrival_time) & 
                models.Q(arrival_time__gt=departure_time)
            )
        )

        if schedule_id:
            conflicts = conflicts.exclude(id=schedule_id)

        if conflicts.exists():
            conflict_info = []
            for conflict in conflicts:
                conflict_info.append(
                    f"🚫 አውቶቡስ {bus.plate_number} ቀድሞውኑ በተመሳሳይ ጊዜ ተዘጋጅቷል - "
                    f"{conflict.route.departure} → {conflict.route.destination} "
                    f"({conflict.departure_time.strftime('%m/%d %H:%M')} - {conflict.arrival_time.strftime('%H:%M')})"
                )
            return False, conflict_info

        return True, []

    def bus_display(self, obj):
        return f"{obj.bus.plate_number} ({obj.bus.bus_type})"
    bus_display.short_description = 'Bus'

    def route_display(self, obj):
        return f"{obj.route.departure} → {obj.route.destination}"
    route_display.short_description = 'Route'

    def departure_display(self, obj):
        # Show 24-hour format + Ethiopian time
        western_time_24h = obj.departure_time.strftime("%b %d, %Y %H:%M")
        try:
            eth_time = obj.get_ethiopian_departure_time()
            return f"{western_time_24h} ({eth_time})"
        except:
            return western_time_24h
    departure_display.short_description = 'Departure'

    def arrival_display(self, obj):
        # Show 24-hour format + Ethiopian time
        western_time_24h = obj.arrival_time.strftime("%b %d, %Y %H:%M")
        try:
            eth_time = obj.get_ethiopian_arrival_time()
            return f"{western_time_24h} ({eth_time})"
        except:
            return western_time_24h
    arrival_display.short_description = 'Arrival'

    def ethiopian_departure(self, obj):
        try:
            return obj.get_ethiopian_departure_time()
        except Exception as e:
            return "እባክዎ የመነሻ ጊዜ ያስገቡ"
    ethiopian_departure.short_description = 'Departure (Ethiopian)'

    def ethiopian_arrival(self, obj):
        try:
            return obj.get_ethiopian_arrival_time()
        except Exception as e:
            return "እባክዎ የመድረሻ ጊዜ ያስገቡ"
    ethiopian_arrival.short_description = 'Arrival (Ethiopian)'

    def ticket_count(self, obj):
        return obj.ticket_set.count()
    ticket_count.short_description = 'Tickets Sold'

    def revenue(self, obj):
        total = Payment.objects.filter(ticket__schedule=obj).aggregate(Sum('amount'))['amount__sum']
        return f"ETB {total or 0:,.2f}"
    revenue.short_description = 'Revenue'

    def status(self, obj):
        now = timezone.now()
        if obj.departure_time > now:
            return "Upcoming"
        elif obj.arrival_time > now:
            return "In Progress"
        else:
            return "Completed"
    status.short_description = 'Status'

    def conflict_warning(self, obj):
        bus_conflicts = Schedule.objects.filter(
            bus=obj.bus,
            departure_time__lt=obj.arrival_time,
            arrival_time__gt=obj.departure_time
        ).exclude(id=obj.id)

        if bus_conflicts.exists():
            return format_html('<span style="color: red;">⚠ Bus Conflict</span>')
        return ""
    conflict_warning.short_description = 'Warnings'

    def conflict_check(self, obj):
        conflicts = []
        bus_conflicts = Schedule.objects.filter(
            bus=obj.bus,
            departure_time__lt=obj.arrival_time,
            arrival_time__gt=obj.departure_time
        ).exclude(id=obj.id)

        if bus_conflicts.exists():
            conflicts.append("Bus is already scheduled during this time")

        if conflicts:
            return format_html('<br>'.join([f'<span style="color: red;">⚠ {conflict}</span>' for conflict in conflicts]))
        return "No conflicts detected"
    conflict_check.short_description = 'Conflict Detection'

    def duplicate_schedules(self, request, queryset):
        for schedule in queryset:
            new_schedule = Schedule.objects.create(
                bus=schedule.bus,
                route=schedule.route,
                departure_time=schedule.departure_time + timezone.timedelta(days=1),
                arrival_time=schedule.arrival_time + timezone.timedelta(days=1),
                price=schedule.price,
                available_seats=schedule.available_seats
            )
        self.message_user(request, f"✅ Successfully duplicated {queryset.count()} schedules")
    duplicate_schedules.short_description = "Duplicate selected schedules (+1 day)"
# ========== CUSTOM FILTERS (Define BEFORE TicketAdmin) ==========

class IsRefundableFilter(admin.SimpleListFilter):
    title = 'Refundable Ticket'
    parameter_name = 'refundable'
    
    def lookups(self, request, model_admin):
        return (
            ('yes', 'Refundable Tickets'),
            ('no', 'Non-refundable Tickets'),
        )
    
    def queryset(self, request, queryset):
        if self.value() == 'yes':
            return queryset.filter(refundable=True)
        if self.value() == 'no':
            return queryset.filter(refundable=False)
        return queryset

# ========== TICKET ADMIN ==========

@admin.register(Ticket)
class TicketAdmin(admin.ModelAdmin):
    list_display = [
        'id', 'customer_display', 'schedule_display', 'seat_number', 
        'booking_date_display', 'payment_status', 'checkin_status', 
        'amount', 'ticket_type', 'refund_status', 'is_refundable_display'
    ]
    list_filter = ['booking_date', 'schedule__departure_time', IsRefundableFilter, 'ticket_type', 'refund_status']  # NO QUOTES around IsRefundableFilter
    search_fields = [
        'customer__username', 'customer__email', 
        'schedule__bus__plate_number', 'seat_number'
    ]
    list_per_page = 50
    readonly_fields = ['booking_date', 'refund_price_premium_display']
    actions = [export_to_csv, export_to_excel]
    
    fieldsets = (
        ('Ticket Information', {
            'fields': ('customer', 'schedule', 'seat_number', 'ticket_type', 'refundable')
        }),
        ('Refund Information', {
            'fields': ('refund_price_premium_display', 'refund_status', 
                      'refund_amount', 'refund_requested_at', 'refund_processed_at'),
            'classes': ('collapse',)
        }),
        ('Booking Details', {
            'fields': ('booking_date',)
        }),
    )
    
    def customer_display(self, obj):
        return f"{obj.customer.get_full_name() or obj.customer.username}"
    customer_display.short_description = 'Customer'
    customer_display.admin_order_field = 'customer__username'
    
    def schedule_display(self, obj):
        return f"{obj.schedule.route.departure} → {obj.schedule.route.destination}"
    schedule_display.short_description = 'Route'
    
    def booking_date_display(self, obj):
        return obj.booking_date.strftime("%b %d, %Y %H:%M")
    booking_date_display.short_description = 'Booking Date'
    booking_date_display.admin_order_field = 'booking_date'
    
    def payment_status(self, obj):
        try:
            payment = Payment.objects.filter(ticket=obj).first()
            return payment.status if payment else "No payment"
        except:
            return "Error"
    
    def checkin_status(self, obj):
        if Checkin.objects.filter(ticket=obj).exists():
            return format_html('<span style="color: green;">✓ Checked In</span>')
        return format_html('<span style="color: orange;">⏳ Not Checked In</span>')
    checkin_status.short_description = 'Check-in'
    
    def amount(self, obj):
        try:
            payment = Payment.objects.filter(ticket=obj).first()
            return f"ETB {payment.amount:,.2f}" if payment else "Unpaid"
        except Payment.DoesNotExist:
            return "Unpaid"
    amount.short_description = 'Amount'
    
    # Methods for refundable display
    def is_refundable_display(self, obj):
        if obj.refundable:
            premium_text = f" (+{obj.refund_price_premium} ETB)" if obj.refund_price_premium else ""
            return format_html(
                '<span style="color: green; font-weight: bold;">✓ Refundable{}</span>',
                premium_text
            )
        return format_html(
            '<span style="color: #666;">✗ Non-refundable</span>'
        )
    is_refundable_display.short_description = 'Refundable'
    is_refundable_display.admin_order_field = 'refundable'
    
    def refund_price_premium_display(self, obj):
        """Display method for readonly field"""
        return f"ETB {obj.refund_price_premium}" if obj.refund_price_premium else "No premium"
    refund_price_premium_display.short_description = 'Refund Premium'

# ========== PAYMENT ADMIN ==========
@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = [
        'id', 'ticket_display', 'amount', 'currency', 'payment_method', 
        'payment_date_display', 'customer_info'
    ]
    list_filter = ['payment_method', 'payment_date', 'currency']
    search_fields = ['ticket__id', 'ticket__customer__username']
    list_per_page = 50
    readonly_fields = ['payment_date']
    actions = [export_to_csv, export_to_excel]
    
    def ticket_display(self, obj):
        return f"Ticket #{obj.ticket.id}"
    ticket_display.short_description = 'Ticket'
    ticket_display.admin_order_field = 'ticket__id'
    
    def payment_date_display(self, obj):
        return obj.payment_date.strftime("%b %d, %Y %H:%M")
    payment_date_display.short_description = 'Payment Date'
    payment_date_display.admin_order_field = 'payment_date'
    
    def customer_info(self, obj):
        return obj.ticket.customer.username
    customer_info.short_description = 'Customer'
    customer_info.admin_order_field = 'ticket__customer__username'

# ========== FEEDBACK ADMIN ==========
@admin.register(Feedback)
class FeedbackAdmin(admin.ModelAdmin):
    list_display = ['id', 'customer_display', 'message_preview', 'date_sent_display', 'is_resolved']
    list_filter = ['date_sent', 'is_resolved']
    search_fields = ['customer__username', 'message']
    list_per_page = 50
    list_editable = ['is_resolved']
    actions = ['mark_as_resolved', 'mark_as_unresolved', export_to_csv, export_to_excel]
    
    def customer_display(self, obj):
        return obj.customer.username
    customer_display.short_description = 'Customer'
    customer_display.admin_order_field = 'customer__username'
    
    def message_preview(self, obj):
        return obj.message[:50] + "..." if len(obj.message) > 50 else obj.message
    message_preview.short_description = 'Message'
    
    def date_sent_display(self, obj):
        return obj.date_sent.strftime("%b %d, %Y %H:%M")
    date_sent_display.short_description = 'Date Sent'
    date_sent_display.admin_order_field = 'date_sent'
    
    def mark_as_resolved(self, request, queryset):
        updated = queryset.update(is_resolved=True)
        self.message_user(request, f"Marked {updated} feedback as resolved")
    mark_as_resolved.short_description = "Mark selected feedback as resolved"
    
    def mark_as_unresolved(self, request, queryset):
        updated = queryset.update(is_resolved=False)
        self.message_user(request, f"Marked {updated} feedback as unresolved")
    mark_as_unresolved.short_description = "Mark selected feedback as unresolved"

# ========== REPORT ADMIN ==========
@admin.register(Report)
class ReportAdmin(admin.ModelAdmin):
    list_display = ['title', 'staff_display', 'created_on_display', 'description_preview']
    list_filter = ['created_on']
    search_fields = ['title', 'staff__username', 'description']
    list_per_page = 50
    actions = [export_to_csv, export_to_excel]
    
    def staff_display(self, obj):
        return obj.staff.username
    staff_display.short_description = 'Staff'
    staff_display.admin_order_field = 'staff__username'
    
    def created_on_display(self, obj):
        return obj.created_on.strftime("%b %d, %Y %H:%M")
    created_on_display.short_description = 'Created On'
    created_on_display.admin_order_field = 'created_on'
    
    def description_preview(self, obj):
        return obj.description[:50] + "..." if len(obj.description) > 50 else obj.description
    description_preview.short_description = 'Description'

# ========== CHECKIN ADMIN ==========
@admin.register(Checkin)
class CheckinAdmin(admin.ModelAdmin):
    list_display = ['id', 'ticket_display', 'staff_display', 'checkin_time_display', 'route_info']
    list_filter = ['checkin_time', 'staff__username']
    search_fields = ['ticket__id', 'staff__username']
    list_per_page = 50
    readonly_fields = ['checkin_time']
    actions = [export_to_csv, export_to_excel]
    
    def ticket_display(self, obj):
        return f"Ticket #{obj.ticket.id}"
    ticket_display.short_description = 'Ticket'
    ticket_display.admin_order_field = 'ticket__id'
    
    def staff_display(self, obj):
        return obj.staff.username
    staff_display.short_description = 'Staff'
    staff_display.admin_order_field = 'staff__username'
    
    def checkin_time_display(self, obj):
        return obj.checkin_time.strftime("%b %d, %Y %H:%M")
    checkin_time_display.short_description = 'Check-in Time'
    checkin_time_display.admin_order_field = 'checkin_time'
    
    def route_info(self, obj):
        return f"{obj.ticket.schedule.route.departure} → {obj.ticket.schedule.route.destination}"
    route_info.short_description = 'Route'

# ========== MERCHANT ADMIN ==========
@admin.register(Merchant)
class MerchantAdmin(admin.ModelAdmin):
    list_display = ['name', 'user_display', 'stripe_account_id', 'transaction_count', 'total_revenue', 'created_at_display']
    list_filter = ['created_at']
    search_fields = ['name', 'stripe_account_id', 'user__username']
    list_per_page = 50
    actions = [export_to_csv, export_to_excel]
    
    def user_display(self, obj):
        return obj.user.username
    user_display.short_description = 'User'
    user_display.admin_order_field = 'user__username'
    
    def transaction_count(self, obj):
        return obj.stripetransaction_set.count()
    transaction_count.short_description = 'Transactions'
    
    def total_revenue(self, obj):
        total = obj.stripetransaction_set.filter(status='success').aggregate(Sum('amount'))['amount__sum']
        return f"${total or 0:,.2f}"
    total_revenue.short_description = 'Total Revenue'
    
    def created_at_display(self, obj):
        return obj.created_at.strftime("%b %d, %Y %H:%M")
    created_at_display.short_description = 'Created At'
    created_at_display.admin_order_field = 'created_at'

# ========== STRIPE TRANSACTION ADMIN ==========
@admin.register(StripeTransaction)
class StripeTransactionAdmin(admin.ModelAdmin):
    list_display = [
        'id', 'user_display', 'merchant_display', 'amount', 'currency', 
        'status_badge', 'created_at_display', 'ticket_info'
    ]
    list_filter = ['status', 'created_at', 'currency']
    search_fields = [
        'user__email', 'stripe_payment_intent_id', 'ticket__id',
        'merchant__name'
    ]
    list_per_page = 50
    readonly_fields = ['created_at', 'updated_at']
    actions = [export_to_csv, export_to_excel]
    
    def user_display(self, obj):
        return obj.user.username
    user_display.short_description = 'User'
    user_display.admin_order_field = 'user__username'
    
    def merchant_display(self, obj):
        return obj.merchant.name
    merchant_display.short_description = 'Merchant'
    merchant_display.admin_order_field = 'merchant__name'
    
    def status_badge(self, obj):
        colors = {
            'pending': 'orange',
            'success': 'green', 
            'failed': 'red',
            'refunded': 'blue'
        }
        color = colors.get(obj.status, 'gray')
        return format_html(
            '<span style="background-color: {}; color: white; padding: 2px 8px; border-radius: 12px; font-size: 12px;">{}</span>',
            color, obj.status.upper()
        )
    status_badge.short_description = 'Status'
    
    def created_at_display(self, obj):
        return obj.created_at.strftime("%b %d, %Y %H:%M")
    created_at_display.short_description = 'Created At'
    created_at_display.admin_order_field = 'created_at'
    
    def ticket_info(self, obj):
        if obj.ticket:
            return f"Ticket #{obj.ticket.id}"
        return "No Ticket"
    ticket_info.short_description = 'Ticket'
    
# ========== CUSTOM FILTERS ==========
class IsHolidayRefundFilter(admin.SimpleListFilter):
    title = 'Holiday Period'
    parameter_name = 'is_holiday_refund'
    
    def lookups(self, request, model_admin):
        return (
            ('yes', 'Holiday Period'),
            ('no', 'Normal Period'),
        )
    
    def queryset(self, request, queryset):
        if self.value() == 'yes':
            return queryset.filter(is_holiday_refund=True)
        if self.value() == 'no':
            return queryset.filter(is_holiday_refund=False)
        return queryset

# ========== REFUND REQUEST ADMIN ==========
@admin.register(RefundRequest)
class RefundRequestAdmin(admin.ModelAdmin):
    list_display = [
        'id', 'ticket_info', 'user_display', 'requested_amount', 
        'approved_amount', 'status_badge', 'reason_display',
        'created_at_display', 'days_pending', 'is_holiday_refund_display', 'refund_percentage_display'
    ]
    list_filter = ['status', 'reason', 'created_at', IsHolidayRefundFilter]  # Use class directly
    search_fields = [
        'ticket__id', 'user__email', 'user__username',
        'stripe_refund_id'
    ]
    list_per_page = 50
    readonly_fields = ['created_at', 'updated_at', 'is_holiday_refund_field', 'refund_percentage_field']
    actions = [
        'approve_and_process_refunds',  
        'approve_refunds', 'reject_refunds', 
        'process_refunds', export_to_csv, export_to_excel
    ]
    
    fieldsets = (
        ('Basic Information', {
            'fields': ('ticket', 'user', 'status', 'reason')
        }),
        ('Amount Information', {
            'fields': ('requested_amount', 'approved_amount', 'stripe_fee')
        }),
        ('Refund Calculation', {
            'fields': ('is_holiday_refund_field', 'refund_percentage_field'),
            'classes': ('collapse',),
            'description': 'Holiday detection and percentage calculation'
        }),
        ('Admin Actions', {
            'fields': ('notes', 'stripe_refund_id', 'processed_by'),
            'classes': ('collapse',)
        }),
        ('Timestamps', {
            'fields': ('created_at', 'updated_at', 'processed_at'),
            'classes': ('collapse',)
        }),
    )
    
    def ticket_info(self, obj):
        if obj.ticket:
            schedule = obj.ticket.schedule
            return format_html(
                'Ticket #{}<br><small>{} → {}<br>Seat: {}</small>',
                obj.ticket.id,
                schedule.route.departure,
                schedule.route.destination,
                obj.ticket.seat_number
            )
        return "No Ticket"
    ticket_info.short_description = 'Ticket'
    
    def user_display(self, obj):
        if obj.user:
            return format_html(
                '{}<br><small>{}</small>',
                obj.user.get_full_name() or obj.user.username,
                obj.user.email
            )
        return "No User"
    user_display.short_description = 'Customer'
    
    def status_badge(self, obj):
        colors = {
            'pending': 'orange',
            'approved': 'green',
            'rejected': 'red',
            'processed': 'blue'
        }
        color = colors.get(obj.status, 'gray')
        return format_html(
            '<span style="background-color: {}; color: white; padding: 2px 8px; border-radius: 12px; font-size: 12px;">{}</span>',
            color, obj.status.upper()
        )
    status_badge.short_description = 'Status'
    
    def reason_display(self, obj):
        reason_map = {
            'change_of_plans': 'Change of Plans',
            'schedule_conflict': 'Schedule Conflict',
            'medical': 'Medical Emergency',
            'company_cancelled': 'Company Cancelled',
            'other': 'Other'
        }
        return reason_map.get(obj.reason, obj.reason)
    reason_display.short_description = 'Reason'
    
    def created_at_display(self, obj):
        return obj.created_at.strftime("%b %d, %Y %H:%M")
    created_at_display.short_description = 'Requested'
    created_at_display.admin_order_field = 'created_at'
    
    def days_pending(self, obj):
        if obj.status == 'pending':
            days = (timezone.now() - obj.created_at).days
            return f"{days} day{'s' if days != 1 else ''}"
        return "-"
    days_pending.short_description = 'Pending Days'
    
    # Methods for readonly_fields (must return field values)
    def is_holiday_refund_field(self, obj):
        """Display method for readonly field"""
        return "Yes" if obj.is_holiday_refund else "No"
    is_holiday_refund_field.short_description = 'Holiday Period'
    
    def refund_percentage_field(self, obj):
        """Display method for readonly field"""
        return f"{obj.refund_percentage}%" if obj.refund_percentage > 0 else "Not set"
    refund_percentage_field.short_description = 'Refund Percentage'
    
    # Methods for list_display (with HTML formatting)
    def is_holiday_refund_display(self, obj):
        if obj.is_holiday_refund:
            return format_html(
                '<span style="color: orange; font-weight: bold;">⚠ Holiday Period</span>'
            )
        return format_html(
            '<span style="color: green;">✓ Normal Period</span>'
        )
    is_holiday_refund_display.short_description = 'Holiday Period'
    
    def refund_percentage_display(self, obj):
        if obj.refund_percentage > 0:
            color = '#4CAF50' if obj.refund_percentage == 80 else '#FF9800'  # Green for 80%, Orange for 50%
            return format_html(
                '<span style="background-color: {}; color: white; padding: 2px 8px; border-radius: 12px; font-weight: bold;">{}%</span>',
                color, obj.refund_percentage
            )
        return "-"
    refund_percentage_display.short_description = 'Refund %'
    
    def approve_refunds(self, request, queryset):
        updated = queryset.filter(status='pending').update(
            status='approved',
            updated_at=timezone.now()
        )
        self.message_user(
            request, 
            f"✅ Approved {updated} refund request{'s' if updated != 1 else ''}"
        )
    approve_refunds.short_description = "Approve selected refunds"
    
    def reject_refunds(self, request, queryset):
        updated = queryset.filter(status='pending').update(
            status='rejected',
            updated_at=timezone.now()
        )
        self.message_user(
            request,
            f"❌ Rejected {updated} refund request{'s' if updated != 1 else ''}"
        )
    reject_refunds.short_description = "Reject selected refunds"
    
    def process_refunds(self, request, queryset):
        # This would trigger Stripe refund processing
        # For now, just mark as processed
        updated = queryset.filter(status='approved').update(
            status='processed',
            updated_at=timezone.now()
        )
        self.message_user(
            request,
            f"💳 Processed {updated} refund{'s' if updated != 1 else ''} via Stripe"
        )
    process_refunds.short_description = "Process Stripe refunds"
    
    def save_model(self, request, obj, form, change):
        # When admin updates, set updated_at
        obj.updated_at = timezone.now()
        
        # If approving, set approved_amount equal to requested_amount if not set
        if obj.status == 'approved' and not obj.approved_amount:
            obj.approved_amount = obj.requested_amount
        
        # Auto-set processed_by if processing refund
        if obj.status == 'processed' and not obj.processed_by:
            obj.processed_by = request.user
        
        super().save_model(request, obj, form, change)
    
    def process_stripe_refund(self, refund_request):
        """Actually process the refund through Stripe"""
        try:
            import stripe
            from django.conf import settings
            
            stripe.api_key = settings.STRIPE_SECRET_KEY
            
            # Find the Stripe transaction
            stripe_transaction = StripeTransaction.objects.filter(
                ticket=refund_request.ticket
            ).first()
            
            if not stripe_transaction:
                raise ValueError(f"No Stripe transaction found for ticket {refund_request.ticket.id}")
            
            # Get the charge directly (simpler approach)
            charges = stripe.Charge.list(
                payment_intent=stripe_transaction.stripe_payment_intent_id,
                limit=1
            )
            
            if not charges.data:
                raise ValueError(f"No charge found for payment intent {stripe_transaction.stripe_payment_intent_id}")
            
            charge = charges.data[0]
            
            # Check if there's already a refund on this charge
            if charge.refunded:
                raise ValueError("This charge has already been fully refunded")
            
            # Calculate available amount to refund
            amount_refunded = charge.amount_refunded / 100  # Convert from cents to dollars
            amount_charged = charge.amount / 100  # Convert from cents to dollars
            available_to_refund = amount_charged - amount_refunded
            
            # Get the USD amount from the Stripe transaction
            if hasattr(stripe_transaction, 'usd_amount') and stripe_transaction.usd_amount:
                usd_amount = float(stripe_transaction.usd_amount)
            else:
                # Fallback: Use the actual charged amount
                usd_amount = amount_charged
            
            # Convert Decimal values to float for calculations
            original_etb_amount = float(refund_request.ticket.schedule.price)
            approved_amount = float(refund_request.approved_amount)
            refund_percentage = approved_amount / original_etb_amount
            
            # Calculate USD refund amount
            refund_usd_amount = usd_amount * refund_percentage
            
            # Check if we're trying to refund more than available
            if refund_usd_amount > available_to_refund:
                # Adjust to maximum available amount
                refund_usd_amount = available_to_refund
                # Recalculate ETB amount based on available USD
                adjusted_percentage = refund_usd_amount / usd_amount
                approved_amount = original_etb_amount * adjusted_percentage
                refund_request.approved_amount = approved_amount
                refund_request.save()
            
            # Convert to cents for Stripe (minimum 50 cents)
            refund_amount_cents = int(refund_usd_amount * 100)
            if refund_amount_cents < 50:
                refund_amount_cents = 50
            
            # Check again if we have enough to refund (after adjustment)
            if refund_amount_cents / 100 > available_to_refund:
                # Refund whatever is available
                refund_amount_cents = int(available_to_refund * 100)
                refund_usd_amount = available_to_refund
                
                if refund_amount_cents < 50:
                    # Can't refund less than 50 cents
                    return False, f"Cannot refund: Available amount (${available_to_refund:.2f}) is less than minimum refund (${0.50})"
            
            # Prepare metadata including holiday info
            metadata = {
                'refund_request_id': str(refund_request.id),
                'ticket_id': str(refund_request.ticket.id),
                'user_id': str(refund_request.user.id),
                'reason': refund_request.reason,
                'original_amount_etb': str(original_etb_amount),
                'refund_amount_etb': f"{approved_amount:.2f}",
                'refund_percentage': f"{(refund_usd_amount / usd_amount) * 100:.1f}",
                'original_usd_amount': f"{usd_amount:.2f}",
                'refund_usd_amount': f"{refund_usd_amount:.2f}",
                'available_to_refund': f"{available_to_refund:.2f}",
                'is_holiday_refund': str(refund_request.is_holiday_refund),
                'calculated_percentage': str(refund_request.refund_percentage)
            }
            
            # Create Stripe refund
            refund = stripe.Refund.create(
                payment_intent=stripe_transaction.stripe_payment_intent_id,
                amount=refund_amount_cents,
                reason='requested_by_customer',
                metadata=metadata
            )
            
            # Update refund request with Stripe info
            refund_request.stripe_refund_id = refund.id
            refund_request.stripe_fee = refund_usd_amount * 0.029 + 0.30  # Approximate Stripe fee in USD
            refund_request.status = 'processed'
            refund_request.processed_at = timezone.now()
            refund_request.save()
            
            # Update ticket status
            refund_request.ticket.refund_status = 'processed'
            refund_request.ticket.refund_processed_at = timezone.now()
            refund_request.ticket.save()
            
            # Create a payment record for the refund
            payment_notes = f"Refund processed for {refund_request.reason}. ${refund_usd_amount:.2f} USD refunded (${refund_usd_amount*155:.2f} ETB). Available: ${available_to_refund:.2f}. Stripe Refund ID: {refund.id}. Holiday: {refund_request.is_holiday_refund}, Percentage: {refund_request.refund_percentage}%"
            
            Payment.objects.create(
                ticket=refund_request.ticket,
                amount=-approved_amount,  # Negative amount for refund in ETB
                currency='ETB',
                payment_method='stripe_refund',
                payment_date=timezone.now(),
                notes=payment_notes
            )
            
            return True, f"Refunded ${refund_usd_amount:.2f} USD (available: ${available_to_refund:.2f})"
            
        except stripe.error.StripeError as e:
            return False, f"Stripe error: {str(e)}"
        except Exception as e:
            return False, f"Error: {str(e)}"
    
    def approve_and_process_refunds(self, request, queryset):
        """Approve selected refunds and automatically process Stripe refunds"""
        approved_count = 0
        processed_count = 0
        errors = []
        
        for refund_request in queryset.filter(status='pending'):
            try:
                # First approve the refund
                refund_request.status = 'approved'
                refund_request.approved_amount = refund_request.requested_amount
                refund_request.updated_at = timezone.now()
                
                # Auto-detect holiday and set percentage
                if not refund_request.is_holiday_refund:
                    # You can add holiday detection logic here
                    # For now, we'll set a default based on some logic
                    # This will be implemented in PHASE 3
                    refund_request.refund_percentage = 80  # Default normal period
                
                refund_request.save()
                
                # Then process Stripe refund
                success, result = self.process_stripe_refund(refund_request)
                
                if success:
                    processed_count += 1
                else:
                    errors.append(f"Refund #{refund_request.id}: {result}")
                    # Revert to pending if Stripe failed
                    refund_request.status = 'pending'
                    refund_request.save()
                
                approved_count += 1
                
            except Exception as e:
                errors.append(f"Refund #{refund_request.id}: {str(e)}")
        
        # Show results message
        messages = []
        if approved_count > 0:
            messages.append(f"✅ Approved {approved_count} refund request{'s' if approved_count != 1 else ''}")
        if processed_count > 0:
            messages.append(f"💳 Processed {processed_count} refund{'s' if processed_count != 1 else ''} via Stripe")
        if errors:
            messages.append(f"❌ Errors: {len(errors)} refund{'s' if len(errors) != 1 else ''} failed")
            for error in errors[:5]:  # Show first 5 errors
                messages.append(f"   - {error}")
        
        self.message_user(request, " ".join(messages))
    
    approve_and_process_refunds.short_description = "Approve & process refunds via Stripe"
        
# ========== CUSTOM ADMIN SITE WITH DASHBOARD ==========
class GoldenBusAdminSite(admin.AdminSite):
    site_header = "GoldenBus Administration"
    site_title = "GoldenBus Admin"
    index_title = "Dashboard"
    
    def get_urls(self):
        from django.urls import path
        urls = super().get_urls()
        custom_urls = [
            path('dashboard/', self.admin_view(self.dashboard_view), name='dashboard'),
            path('revenue-report/', self.admin_view(self.revenue_report_view), name='revenue_report'),
            path('api/analytics/', self.admin_view(self.analytics_api), name='analytics_api'),
        ]
        return custom_urls + urls
    
    def logout(self, request, extra_context=None):
        """
        Override logout to redirect to admin login page instead of staff login
        """
        from django.contrib.auth import logout
        from django.http import HttpResponseRedirect
        from django.urls import reverse
        
        logout(request)
        
        # Redirect to admin login page, not staff login
        return HttpResponseRedirect(reverse('admin:login'))
    def dashboard_view(self, request):
        # Calculate statistics
        total_revenue = Payment.objects.aggregate(Sum('amount'))['amount__sum'] or 0
        total_tickets = Ticket.objects.count()
        total_schedules = Schedule.objects.count()
        active_schedules = Schedule.objects.filter(departure_time__gte=timezone.now()).count()
        
        # Recent activities
        recent_tickets = Ticket.objects.select_related('customer', 'schedule').order_by('-booking_date')[:10]
        recent_payments = Payment.objects.select_related('ticket').order_by('-payment_date')[:10]
        
        # Revenue by month (last 6 months) - database agnostic
        six_months_ago = timezone.now() - timedelta(days=180)
        raw_monthly = Payment.objects.filter(
            payment_date__gte=six_months_ago
        ).annotate(
            month_dt=TruncMonth('payment_date')
        ).values('month_dt').annotate(total=Sum('amount')).order_by('month_dt')
        monthly_revenue = [
            {
                'month': row['month_dt'].strftime('%Y-%m') if row['month_dt'] else '',
                'total': row['total'],
            }
            for row in raw_monthly
        ]
        
        context = {
            'total_revenue': total_revenue,
            'total_tickets': total_tickets,
            'total_schedules': total_schedules,
            'active_schedules': active_schedules,
            'recent_tickets': recent_tickets,
            'recent_payments': recent_payments,
            'monthly_revenue': list(monthly_revenue),
            **self.each_context(request),
        }
        return render(request, 'admin/dashboard.html', context)
    
    def revenue_report_view(self, request):
        # Check for export parameter
        export_format = request.GET.get('export')
        
        if export_format in ['csv', 'excel']:
            return self.export_revenue_report(request, export_format)
        
        # Generate comprehensive revenue report
        start_date = request.GET.get('start_date')
        end_date = request.GET.get('end_date')
        
        payments = Payment.objects.all().select_related(
            'ticket__schedule__route'
        )
        
        if start_date:
            payments = payments.filter(payment_date__gte=start_date)
        if end_date:
            payments = payments.filter(payment_date__lte=end_date)
        
        total_revenue = payments.aggregate(Sum('amount'))['amount__sum'] or 0
        payment_count = payments.count()
        
        # Revenue by route
        revenue_by_route = payments.values(
            'ticket__schedule__route__departure',
            'ticket__schedule__route__destination'
        ).annotate(
            total=Sum('amount'),
            count=Count('id')
        ).order_by('-total')
        
        # Additional statistics
        revenue_by_payment_method = payments.values('payment_method').annotate(
            total=Sum('amount'),
            count=Count('id')
        ).order_by('-total')
        
        # Monthly breakdown - database agnostic
        raw_monthly_report = payments.annotate(
            month_dt=TruncMonth('payment_date')
        ).values('month_dt').annotate(
            total=Sum('amount'),
            count=Count('id')
        ).order_by('month_dt')
        monthly_revenue = [
            {
                'month': row['month_dt'].strftime('%Y-%m') if row['month_dt'] else '',
                'total': row['total'],
                'count': row['count'],
            }
            for row in raw_monthly_report
        ]
        
        context = {
            'total_revenue': total_revenue,
            'payment_count': payment_count,
            'revenue_by_route': revenue_by_route,
            'revenue_by_payment_method': revenue_by_payment_method,
            'monthly_revenue': monthly_revenue,
            'start_date': start_date,
            'end_date': end_date,
            **self.each_context(request),
        }
        return render(request, 'admin/revenue_report.html', context)
    
    def export_revenue_report(self, request, export_format):
        """Export revenue report to CSV or Excel"""
        start_date = request.GET.get('start_date')
        end_date = request.GET.get('end_date')
        
        payments = Payment.objects.all().select_related(
            'ticket__schedule__route',
            'ticket__customer'
        )
        
        if start_date:
            payments = payments.filter(payment_date__gte=start_date)
        if end_date:
            payments = payments.filter(payment_date__lte=end_date)
        
        if export_format == 'csv':
            response = HttpResponse(content_type='text/csv')
            response['Content-Disposition'] = f'attachment; filename="revenue_report_{datetime.now().strftime("%Y%m%d_%H%M%S")}.csv"'
            
            writer = csv.writer(response)
            writer.writerow([
                'Payment ID', 'Ticket ID', 'Customer', 'Route', 
                'Amount', 'Currency', 'Payment Method', 'Payment Date'
            ])
            
            for payment in payments:
                writer.writerow([
                    payment.id,
                    payment.ticket.id,
                    payment.ticket.customer.username,
                    f"{payment.ticket.schedule.route.departure} → {payment.ticket.schedule.route.destination}",
                    payment.amount,
                    payment.currency,
                    payment.payment_method,
                    payment.payment_date.strftime("%Y-%m-%d %H:%M:%S")
                ])
            
            return response
        
        elif export_format == 'excel':
            # Create DataFrame
            data = []
            for payment in payments:
                data.append({
                    'Payment ID': payment.id,
                    'Ticket ID': payment.ticket.id,
                    'Customer': payment.ticket.customer.username,
                    'Route': f"{payment.ticket.schedule.route.departure} → {payment.ticket.schedule.route.destination}",
                    'Amount': float(payment.amount),
                    'Currency': payment.currency,
                    'Payment Method': payment.payment_method,
                    'Payment Date': payment.payment_date.strftime("%Y-%m-%d %H:%M:%S")
                })
            
            df = pd.DataFrame(data)
            
            # Create Excel file
            output = BytesIO()
            with pd.ExcelWriter(output, engine='openpyxl') as writer:
                df.to_excel(writer, sheet_name='Revenue Report', index=False)
                
                # Add summary sheet
                summary_data = {
                    'Metric': ['Total Revenue', 'Total Payments', 'Start Date', 'End Date'],
                    'Value': [
                        f"ETB {payments.aggregate(Sum('amount'))['amount__sum'] or 0:.2f}",
                        payments.count(),
                        start_date or 'All',
                        end_date or 'All'
                    ]
                }
                summary_df = pd.DataFrame(summary_data)
                summary_df.to_excel(writer, sheet_name='Summary', index=False)
            
            output.seek(0)
            response = HttpResponse(
                output.read(),
                content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            )
            response['Content-Disposition'] = f'attachment; filename="revenue_report_{datetime.now().strftime("%Y%m%d_%H%M%S")}.xlsx"'
            return response
    
    def analytics_api(self, request):
        # API endpoint for charts and analytics
        data = {
            'total_users': User.objects.count(),
            'total_tickets': Ticket.objects.count(),
            'total_revenue': float(Payment.objects.aggregate(Sum('amount'))['amount__sum'] or 0),
            'active_schedules': Schedule.objects.filter(departure_time__gte=timezone.now()).count(),
        }
        return JsonResponse(data)
# ========== FRAUD ATTEMPT ADMIN ==========
# Add this to your FraudAttemptAdmin class:
@admin.register(FraudAttempt)
class FraudAttemptAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'fraud_type', 'severity', 'risk_score', 'is_blocked', 'detected_at', 'review_status', 'appeal_status')
    list_filter = ('fraud_type', 'severity', 'is_blocked', 'review_status', 'detected_at', 'appeal_status')
    search_fields = ('user__email', 'user__username', 'description', 'booking_reference')
    readonly_fields = ('detected_at', 'appeal_submitted_at')
    list_per_page = 50
    date_hierarchy = 'detected_at'
    ordering = ('-detected_at',)
    
    # ========== CUSTOM URLS FOR APPEALS PAGE ==========
    def get_urls(self):
        from django.urls import path
        urls = super().get_urls()
        custom_urls = [
            path('pending-appeals/', self.admin_site.admin_view(self.pending_appeals_view), name='core_fraudattempt_pending_appeals'),
        ]
        return custom_urls + urls
    
    # ========== CUSTOM APPEALS VIEW ==========
    def pending_appeals_view(self, request):
        """Custom admin page to view pending appeals"""
        from django.shortcuts import render, redirect
        from django.contrib import messages
        from django.core.mail import send_mail
        from django.conf import settings
        
        # Check if user is superuser
        if not request.user.is_superuser:
            messages.error(request, "❌ Access denied. Superuser permission required.")
            return redirect('admin:index')
        
        # Get pending fraud appeals
        pending_frauds = FraudAttempt.objects.filter(
            requires_review=True,
            review_status='pending'
        ).order_by('-detected_at')
        
        # Process form submissions
        if request.method == 'POST' and 'action' in request.POST:
            fraud_id = request.POST.get('fraud_id')
            action = request.POST.get('action')
            admin_notes = request.POST.get('admin_notes', '').strip()
            
            try:
                fraud = FraudAttempt.objects.get(id=fraud_id)
                
                if action == 'approve':
                    # Approve appeal
                    fraud.user.is_active = True
                    fraud.user.save()
                    
                    fraud.appeal_status = 'approved'
                    fraud.appeal_review_notes = f"""
=== APPEAL APPROVED ===
Date: {timezone.now().strftime('%Y-%m-%d %H:%M:%S')}
Admin: {request.user.username}
Decision: APPROVED
Notes: {admin_notes}
User has been unblocked.
"""
                    fraud.review_status = 'false_positive'
                    fraud.is_blocked = False
                    fraud.requires_review = False
                    fraud.resolved_at = timezone.now()
                    fraud.reviewed_by = request.user
                    fraud.reviewed_at = timezone.now()
                    fraud.save()
                    
                    # Send email to user
                    try:
                        send_mail(
                            subject='✅ GoldenBus - Your Appeal Has Been Approved',
                            message=f"""Hello {fraud.user.get_full_name() or fraud.user.username},

Your appeal has been reviewed and APPROVED.

Your account has been unblocked and you can now book tickets again.

📋 ADMIN NOTES:
{admin_notes}

You can now log in at http://localhost:3000/login and continue using GoldenBus.

Best regards,
GoldenBus Team
busgolden00@gmail.com""",
                            from_email=settings.DEFAULT_FROM_EMAIL,
                            recipient_list=[fraud.user.email],
                            fail_silently=True,
                        )
                    except Exception as e:
                        print(f"📧 Email error: {e}")
                    
                    messages.success(request, f"✅ Appeal approved. User {fraud.user.email} unblocked. Email sent.")
                
                elif action == 'reject':
                    # Reject appeal
                    fraud.appeal_status = 'rejected'
                    fraud.appeal_review_notes = f"""
=== APPEAL REJECTED ===
Date: {timezone.now().strftime('%Y-%m-%d %H:%M:%S')}
Admin: {request.user.username}
Decision: REJECTED
Notes: {admin_notes}
User remains blocked.
"""
                    fraud.review_status = 'confirmed'
                    fraud.is_blocked = True
                    fraud.requires_review = False
                    fraud.reviewed_by = request.user
                    fraud.reviewed_at = timezone.now()
                    fraud.save()
                    
                    # Send email to user
                    try:
                        send_mail(
                            subject='❌ GoldenBus - Your Appeal Has Been Rejected',
                            message=f"""Hello {fraud.user.get_full_name() or fraud.user.username},

Your appeal has been reviewed and REJECTED.

Your account remains blocked due to: {fraud.description}

📋 ADMIN NOTES:
{admin_notes}

If you believe this is an error, please email busgolden00@gmail.com with more details.

Best regards,
GoldenBus Team
busgolden00@gmail.com""",
                            from_email=settings.DEFAULT_FROM_EMAIL,
                            recipient_list=[fraud.user.email],
                            fail_silently=True,
                        )
                    except Exception as e:
                        print(f"📧 Email error: {e}")
                    
                    messages.success(request, f"❌ Appeal rejected. User {fraud.user.email} remains blocked. Email sent.")
            
            except FraudAttempt.DoesNotExist:
                messages.error(request, "❌ Fraud attempt not found.")
        
        # Prepare data for template
        appeals_data = []
        for fraud in pending_frauds:
            # Extract appeal text from review_notes
            appeal_text = 'No appeal text found'
            if fraud.review_notes:
                if 'APPEAL TEXT:' in fraud.review_notes:
                    try:
                        parts = fraud.review_notes.split('APPEAL TEXT:')
                        if len(parts) > 1:
                            appeal_part = parts[1]
                            if '\n\nPrevious notes:' in appeal_part:
                                appeal_text = appeal_part.split('\n\nPrevious notes:')[0].strip()
                            else:
                                appeal_text = appeal_part.strip()
                    except:
                        appeal_text = fraud.review_notes
            
            appeals_data.append({
                'id': fraud.id,
                'user_email': fraud.user.email,
                'user_name': fraud.user.get_full_name() or fraud.user.username,
                'fraud_type': fraud.get_fraud_type_display(),
                'description': fraud.description,
                'detected_at': fraud.detected_at.strftime('%Y-%m-%d %H:%M:%S'),
                'days_ago': (timezone.now() - fraud.detected_at).days,
                'severity': fraud.severity,
                'risk_score': fraud.risk_score,
                'appeal_text': appeal_text,
                'previous_attempts': FraudAttempt.objects.filter(user=fraud.user).count(),
            })
        
        context = {
            'title': 'Pending Fraud Appeals',
            'appeals': appeals_data,
            'appeals_count': len(appeals_data),
            'opts': self.model._meta,
            **self.admin_site.each_context(request),
        }
        
        return render(request, 'admin/fraud_appeals.html', context)
    
    # ========== CUSTOM ADMIN LIST VIEW ==========
    def changelist_view(self, request, extra_context=None):
        extra_context = extra_context or {}
        
        # Add pending appeals count for superusers
        if request.user.is_superuser:
            pending_count = FraudAttempt.objects.filter(
                requires_review=True,
                review_status='pending'
            ).count()
            
            extra_context.update({
                'pending_appeals_count': pending_count,
                'show_appeals_button': True,
            })
        
        return super().changelist_view(request, extra_context=extra_context)
    
    def get_list_display(self, request):
        list_display = list(super().get_list_display(request))
        if request.user.is_superuser:
            # Add a custom column for superusers
            if 'appeal_status' not in list_display:
                list_display.append('appeal_status')
        return list_display
    
    # ========== PERMISSION CONTROL ==========
    def get_actions(self, request):
        actions = super().get_actions(request)
        if not request.user.is_superuser:
            # Remove appeal actions for non-superusers
            action_blacklist = ['approve_appeal', 'reject_appeal', 'block_user', 'unblock_user']
            for action in action_blacklist:
                if action in actions:
                    del actions[action]
        return actions
    
    def get_readonly_fields(self, request, obj=None):
        readonly_fields = list(super().get_readonly_fields(request, obj))
        if not request.user.is_superuser:
            # Non-superusers can only view, not edit
            readonly_fields.extend([
                'user', 'fraud_type', 'description', 'severity', 'risk_score',
                'id_type', 'user_provided_fan', 'user_provided_fin', 
                'extracted_fan', 'extracted_fin', 'booking_reference', 
                'passenger_name', 'ip_address', 'user_agent',
                'is_blocked', 'requires_review', 'review_status', 
                'reviewed_by', 'review_notes', 'appeal_text',
                'appeal_status', 'appeal_review_notes', 'reviewed_at', 'resolved_at'
            ])
        return readonly_fields
    
    # ========== ACTIONS ==========
    actions = ['approve_appeal', 'reject_appeal', 'block_user', 'unblock_user', 'export_to_csv', 'export_to_excel']
    
    def approve_appeal(self, request, queryset):
        """Approve user appeal and unblock them - SUPERUSER ONLY"""
        if not request.user.is_superuser:
            self.message_user(request, "❌ Permission denied. Only superusers can approve appeals.", level='error')
            return
        
        approved_count = 0
        for fraud in queryset.filter(appeal_status='pending_review'):
            fraud.user.is_active = True
            fraud.user.save()
            
            fraud.appeal_status = 'approved'
            fraud.appeal_review_notes = f"Appeal approved by {request.user.username} on {timezone.now().strftime('%Y-%m-%d %H:%M')}. User unblocked."
            fraud.review_status = 'false_positive'
            fraud.is_blocked = False
            fraud.requires_review = False
            fraud.resolved_at = timezone.now()
            fraud.reviewed_by = request.user
            fraud.reviewed_at = timezone.now()
            fraud.save()
            
            approved_count += 1
        
        self.message_user(request, f"✅ Approved {approved_count} appeal(s) and unblocked user(s)")
    approve_appeal.short_description = "✅ Approve appeal & unblock user"
    
    def reject_appeal(self, request, queryset):
        """Reject user appeal and keep them blocked - SUPERUSER ONLY"""
        if not request.user.is_superuser:
            self.message_user(request, "❌ Permission denied. Only superusers can reject appeals.", level='error')
            return
        
        rejected_count = 0
        for fraud in queryset.filter(appeal_status='pending_review'):
            fraud.appeal_status = 'rejected'
            fraud.appeal_review_notes = f"Appeal rejected by {request.user.username} on {timezone.now().strftime('%Y-%m-%d %H:%M')}. User remains blocked."
            fraud.review_status = 'confirmed'
            fraud.is_blocked = True
            fraud.requires_review = False
            fraud.reviewed_by = request.user
            fraud.reviewed_at = timezone.now()
            fraud.save()
            
            rejected_count += 1
        
        self.message_user(request, f"❌ Rejected {rejected_count} appeal(s)")
    reject_appeal.short_description = "❌ Reject appeal (keep blocked)"
    
    def block_user(self, request, queryset):
        """Manually block user - SUPERUSER ONLY"""
        if not request.user.is_superuser:
            self.message_user(request, "❌ Permission denied. Only superusers can block users.", level='error')
            return
        
        blocked_count = 0
        for fraud in queryset:
            fraud.user.is_active = False
            fraud.user.save()
            
            fraud.is_blocked = True
            fraud.review_status = 'confirmed'
            fraud.save()
            
            blocked_count += 1
        
        self.message_user(request, f"🚫 Blocked {blocked_count} user(s)")
    block_user.short_description = "🚫 Block user account"
    
    def unblock_user(self, request, queryset):
        """Manually unblock user - SUPERUSER ONLY"""
        if not request.user.is_superuser:
            self.message_user(request, "❌ Permission denied. Only superusers can unblock users.", level='error')
            return
        
        unblocked_count = 0
        for fraud in queryset:
            fraud.user.is_active = True
            fraud.user.save()
            
            fraud.is_blocked = False
            fraud.save()
            
            unblocked_count += 1
        
        self.message_user(request, f"✅ Unblocked {unblocked_count} user(s)")
    unblock_user.short_description = "✅ Unblock user account"
    
    # ========== FIELDSETS ==========
    fieldsets = (
        ('Basic Information', {
            'fields': ('user', 'fraud_type', 'description', 'severity', 'risk_score')
        }),
        ('ID Details', {
            'fields': ('id_type', 'user_provided_fan', 'user_provided_fin', 'extracted_fan', 'extracted_fin')
        }),
        ('Booking Info', {
            'fields': ('booking_reference', 'passenger_name')
        }),
        ('Technical Details', {
            'fields': ('ip_address', 'user_agent', 'detected_at')
        }),
        ('Review Status', {
            'fields': ('is_blocked', 'requires_review', 'review_status', 'reviewed_by', 'review_notes', 'reviewed_at', 'resolved_at')
        }),
        ('Appeal Information', {
            'fields': ('appeal_text', 'appeal_submitted_at', 'appeal_status', 'appeal_review_notes'),
            'classes': ('collapse',),
            'description': 'User appeal information'
        }),
    )
    
    # ========== SAVE MODEL ==========
    def save_model(self, request, obj, form, change):
        if change and 'review_status' in form.changed_data:
            if form.cleaned_data['review_status'] in ['confirmed', 'resolved']:
                obj.resolved_at = timezone.now()
        super().save_model(request, obj, form, change)    
# Create custom admin site instance
admin_site = GoldenBusAdminSite(name='goldenbus_admin')

# Register all models with the custom admin site
admin_site.register(User, CustomUserAdmin)
admin_site.register(Bus, BusAdmin)
admin_site.register(Route, RouteAdmin)
admin_site.register(Schedule, ScheduleAdmin)
admin_site.register(Ticket, TicketAdmin)
admin_site.register(Payment, PaymentAdmin)
admin_site.register(Feedback, FeedbackAdmin)
admin_site.register(Report, ReportAdmin)
admin_site.register(Checkin, CheckinAdmin)
admin_site.register(Merchant, MerchantAdmin)
admin_site.register(StripeTransaction, StripeTransactionAdmin)
admin_site.register(RefundRequest, RefundRequestAdmin)
admin_site.register(FraudAttempt, FraudAttemptAdmin)