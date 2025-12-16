from django.db import models
from django.contrib.auth.models import AbstractUser
from datetime import datetime, timedelta # Import datetime and timedelta for conversion and conflicts

# ========== CUSTOM USER MODEL ==========
class User(AbstractUser):
    USER_TYPE_CHOICES = [
        ('customer', 'Customer'),
        ('staff', 'Staff'),
        ('admin', 'Admin'),
    ]
    user_type = models.CharField(max_length=10, choices=USER_TYPE_CHOICES)
    phone = models.CharField(max_length=20, blank=True)
    address = models.CharField(max_length=100, blank=True)
    otp = models.CharField(max_length=6, blank=True, null=True)
    otp_created_at = models.DateTimeField(blank=True, null=True)
    otp_attempts_today = models.IntegerField(default=0)
    otp_last_request_date = models.DateField(blank=True, null=True)
    def __str__(self):
        return f"{self.username} ({self.user_type})"

# ========== BUS MODEL ==========
class Bus(models.Model):
    plate_number = models.CharField(max_length=20)
    bus_type = models.CharField(max_length=50)
    capacity = models.PositiveIntegerField()

    def __str__(self):
        return self.plate_number

# ========== ROUTE MODEL ==========
class Route(models.Model):
    departure = models.CharField(max_length=100)
    destination = models.CharField(max_length=100)
    distance_km = models.FloatField()

    def __str__(self):
        return f"{self.departure} to {self.destination}"

# ========== SCHEDULE MODEL ==========
class Schedule(models.Model):
    bus = models.ForeignKey(Bus, on_delete=models.CASCADE)
    route = models.ForeignKey(Route, on_delete=models.CASCADE)
    departure_time = models.DateTimeField()
    arrival_time = models.DateTimeField()
    price = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    available_seats = models.IntegerField(default=0)
    is_published = models.BooleanField(default=False, verbose_name="Published to Customers")
    published_at = models.DateTimeField(null=True, blank=True)
    
    def __str__(self):
        return f"{self.bus} - {self.route}"

    # In core/models.py - Add to Schedule model
    # Note: The original code had two identical methods: get_ethiopian_departure_time. 
    # The first one is kept as a robust version using the external calendar utility.

    def get_ethiopian_departure_time(self):
        """Convert departure time to Ethiopian format in Amharic"""
        try:
            # Assumes the utility is available, better than hard-coded logic
            from .utils.ethiopian_calendar import ethiopian_calendar
            return ethiopian_calendar.get_full_ethiopian_datetime(self.departure_time)['full_datetime']
        except ImportError:
            # Fallback to the internal, less-accurate conversion
            return self._convert_to_ethiopian_datetime_amharic(self.departure_time)

    # Note: The second get_ethiopian_departure_time method was redundant and has been removed.

    def get_ethiopian_arrival_time(self):
        """Convert arrival time to Ethiopian format in Amharic"""
        return self._convert_to_ethiopian_datetime_amharic(self.arrival_time)

    def _convert_to_ethiopian_datetime_amharic(self, datetime_obj):
        """Convert Western datetime to Ethiopian datetime format with Amharic"""
        # Note: This is an internal, simple conversion logic. 
        # For production, using a proper library like the imported 'ethiopian_calendar' is recommended.
        
        gregorian_date = datetime_obj.date()
        
        # Ethiopian calendar starts 7-8 years behind Gregorian
        ethiopian_year = gregorian_date.year - 8
        if gregorian_date.month < 9 or (gregorian_date.month == 9 and gregorian_date.day < 11):
            ethiopian_year -= 1
        
        # Ethiopian months in Amharic
        ethiopian_months = [
            "መስከረም", "ጥቅምት", "ኅዳር", "ታኅሣሥ", "ጥር", "የካቲት", 
            "መጋቢት", "ሚያዝያ", "ግንቦት", "ሰኔ", "ሐምሌ", "ነሐሴ", "ጳጉሜ"
        ]
        
        # Calculate Ethiopian month and day (Simple logic, not a full library replacement)
        new_year_day = 12 if gregorian_date.year % 4 == 0 else 11
        # Use September 11/12 as the start of the Ethiopian New Year
        new_year = datetime(gregorian_date.year, 9, new_year_day)
        
        if gregorian_date >= new_year.date():
            # After Ethiopian New Year
            days_since_new_year = (gregorian_date - new_year.date()).days
        else:
            # Before Ethiopian New Year (previous Ethiopian year)
            prev_year = gregorian_date.year - 1
            prev_new_year_day = 12 if prev_year % 4 == 0 else 11
            prev_new_year = datetime(prev_year, 9, prev_new_year_day).date()
            
            # The number of days in the previous Western year
            days_in_prev_year = 366 if (prev_year % 4 == 0 and prev_year % 100 != 0) or (prev_year % 400 == 0) else 365
            
            # Days from prev_new_year to end of prev_Western_year + days from start of current Western year to gregorian_date
            days_since_new_year = days_in_prev_year - (prev_new_year - datetime(prev_year, 1, 1).date()).days + (gregorian_date - datetime(gregorian_date.year, 1, 1).date()).days
            
        ethiopian_month = (days_since_new_year // 30) + 1
        ethiopian_day = (days_since_new_year % 30) + 1
        
        # Pagume month correction (Month 13)
        if ethiopian_month > 12:
            ethiopian_month = 13
            ethiopian_day = days_since_new_year - 360 # Days 1-6 in Pagume
        
        # Time conversion - FIXED Ethiopian time calculation
        hour = datetime_obj.hour
        minute = datetime_obj.minute
        
        # CORRECT Ethiopian time conversion:
        # 6:00 AM Western = 12:00 ቀን (start of Ethiopian day)
        # 6:00 PM Western = 12:00 ሌሊት (start of Ethiopian night)
        eth_hour = ((hour - 6) % 12)
        if eth_hour == 0:
            eth_hour = 12
        
        # Determine day period in Amharic
        if 6 <= hour < 18:  # 6:00 AM - 5:59 PM Western = ቀን (day)
            period = "ቀን"
        else:  # 6:00 PM - 5:59 AM Western = ሌሊት (night)
            period = "ሌሊት"
        
        return f"{ethiopian_day} {ethiopian_months[ethiopian_month-1]} {ethiopian_year} {eth_hour}:{minute:02d} {period}"

    def get_dual_time_display(self):
        """Return both Western and Ethiopian times with Amharic"""
        western_departure = self.departure_time.strftime("%H:%M")
        western_arrival = self.arrival_time.strftime("%H:%M")
        ethio_departure = self.get_ethiopian_departure_time()
        ethio_arrival = self.get_ethiopian_arrival_time()
        
        return {
            'departure': f"{western_departure} ({ethio_departure})",
            'arrival': f"{western_arrival} ({ethio_arrival})"
        }

    @classmethod
    def get_bus_conflicts(cls, bus, departure_time, arrival_time, exclude_id=None):
        """
        Check if a bus has scheduling conflicts
        Returns: QuerySet of conflicting schedules
        """
        # Allow 1 hour buffer before and after each schedule for bus preparation
        # Note: You need to ensure 'timedelta' is imported (added import above)
        buffer_time = timedelta(hours=1)
        
        # Find schedules where the bus is already booked during this time
        conflicts = cls.objects.filter(
            bus=bus,
            # Conflict if existing schedule ends AFTER new one starts (with buffer)
            departure_time__lt=arrival_time + buffer_time, 
            # AND existing schedule starts BEFORE new one ends (with buffer)
            arrival_time__gt=departure_time - buffer_time 
        )
        
        if exclude_id:
            conflicts = conflicts.exclude(id=exclude_id)
            
        return conflicts
    
    @property
    def has_bus_conflict(self):
        """Check if this schedule has bus conflicts"""
        if not self.id:  # New schedule not saved yet
            return Schedule.get_bus_conflicts(
                self.bus, 
                self.departure_time, 
                self.arrival_time
            ).exists()
        return Schedule.get_bus_conflicts(
            self.bus, 
            self.departure_time, 
            self.arrival_time,
            exclude_id=self.id
        ).exists()
        
    is_holiday_period = models.BooleanField(
        default=False,
        help_text="Check if this schedule falls on Ethiopian holiday period"
    )
# ========== TICKET MODEL ==========
# In models.py - UPDATE THE TICKET MODEL
class Ticket(models.Model):
    customer = models.ForeignKey(User, on_delete=models.CASCADE, limit_choices_to={'user_type': 'customer'})
    schedule = models.ForeignKey(Schedule, on_delete=models.CASCADE)
    seat_number = models.CharField(max_length=10)
    booking_date = models.DateTimeField(auto_now_add=True)
    refund_price_premium = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    refundable = models.BooleanField(default=False)
    is_refund_requested = models.BooleanField(default=False)
    status = models.CharField(
        max_length=20,
        choices=[
            ('confirmed', 'Confirmed'),
            ('cancelled', 'Cancelled'),
            ('checked_in', 'Checked In'),
            ('completed', 'Completed'),
            ('no_show', 'No Show')
        ],
        default='confirmed'
    )
    def __str__(self):
        return f"Ticket #{self.id} - Seat {self.seat_number}"

    class Meta:
        unique_together = ['schedule', 'seat_number']

    ticket_type = models.CharField(
        max_length=20,
        choices=[
            ('refundable', 'Refundable (+15%)'),
            ('non_refundable', 'Non-Refundable')
        ],
        default='non_refundable'
    )
    refund_status = models.CharField(
        max_length=20,
        choices=[
            ('none', 'No Refund'),
            ('requested', 'Refund Requested'),
            ('approved', 'Refund Approved'),
            ('processed', 'Refund Processed'),
            ('rejected', 'Refund Rejected')
        ],
        default='none'
    )
    refund_amount = models.DecimalField(
        max_digits=10, 
        decimal_places=2, 
        default=0.00
    )
    refund_requested_at = models.DateTimeField(null=True, blank=True)
    refund_processed_at = models.DateTimeField(null=True, blank=True)
    
    # Add this method to calculate if refund is possible
    def can_request_refund(self):
        """Check if ticket is eligible for refund"""
        from django.utils import timezone
        
        # Check if schedule hasn't departed yet
        if self.schedule.departure_time <= timezone.now():
            return False, "Departure time has passed"
        
        # Check ticket type
        if self.ticket_type == 'non_refundable':
            return False, "Non-refundable ticket"
        
        # Check if already refunded
        if self.refund_status in ['processed', 'approved']:
            return False, "Refund already processed"
        
        return True, "Eligible for refund"
    
    def get_refund_status(self):
        refund_request = self.refund_requests.filter(
            status__in=['pending', 'requested', 'approved', 'rejected']
        ).first()
        return refund_request.status if refund_request else None
# ========== PAYMENT MODEL ==========
class Payment(models.Model):
    PAYMENT_STATUS = (
        ('pending', 'Pending'),
        ('completed', 'Completed'),
        ('failed', 'Failed'),
        ('refunded', 'Refunded'),
    )
    
    # FIX: Change to ForeignKey to allow multiple tickets per payment
    ticket = models.ForeignKey(Ticket, on_delete=models.CASCADE, related_name='payments')
    amount = models.DecimalField(max_digits=8, decimal_places=2)
    currency = models.CharField(max_length=3, default='ETB')
    payment_date = models.DateTimeField(auto_now_add=True)
    payment_method = models.CharField(max_length=50)
    
    usd_amount = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    status = models.CharField(max_length=20, choices=PAYMENT_STATUS, default='completed')
    # Add this field if you want to track multiple seats in one payment
    seats_in_transaction = models.IntegerField(default=1)
    
    # Optional: Link to StripeTransaction
    stripe_transaction = models.ForeignKey(
        'StripeTransaction', 
        on_delete=models.SET_NULL, 
        null=True, 
        blank=True,
        related_name='payments'
    )

    def __str__(self):
         return f"Payment #{self.id} - {self.amount} {self.currency}"

    class Meta:
        ordering = ['-payment_date']
# ========== CHECK-IN MODEL ==========
class Checkin(models.Model):
    ticket = models.ForeignKey(Ticket, on_delete=models.CASCADE)
    staff = models.ForeignKey(User, on_delete=models.CASCADE, limit_choices_to={'user_type': 'staff'})
    checkin_time = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Check-in #{self.id} for Ticket {self.ticket.id}"

# ========== FEEDBACK MODEL ==========
class Feedback(models.Model):
    customer = models.ForeignKey(User, on_delete=models.CASCADE, limit_choices_to={'user_type': 'customer'})
    message = models.TextField()
    date_sent = models.DateTimeField(auto_now_add=True)
    is_resolved = models.BooleanField(default=False)
    
    def __str__(self):
        return f"Feedback from {self.customer.username}"

# ========== REPORT MODEL ==========
class Report(models.Model):
    title = models.CharField(max_length=100)
    description = models.TextField()
    created_on = models.DateTimeField(auto_now_add=True)
    staff = models.ForeignKey(User, on_delete=models.CASCADE, limit_choices_to={'user_type': 'staff'})
    
    def __str__(self):
        return f"{self.title} by {self.staff.username}"


# ========== STRIPE MERCHANT MODEL ==========
class Merchant(models.Model):
    name = models.CharField(max_length=100)
    stripe_account_id = models.CharField(max_length=100)
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name

# ========== STRIPE TRANSACTION MODEL ==========
class StripeTransaction(models.Model):
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('success', 'Success'),
        ('failed', 'Failed'),
        ('refunded', 'Refunded'),
    ]
    
    merchant = models.ForeignKey(Merchant, on_delete=models.CASCADE)
    user = models.ForeignKey(User, on_delete=models.CASCADE, limit_choices_to={'user_type': 'customer'})
    stripe_payment_intent_id = models.CharField(max_length=100, unique=True)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    currency = models.CharField(max_length=3, default='usd')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    ticket = models.ForeignKey('Ticket', on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    error_message = models.TextField(blank=True, null=True)
    usd_amount = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    local_amount = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    local_currency = models.CharField(max_length=3, default='ETB')
    
    def __str__(self):
        return f"Stripe Transaction {self.id} - {self.status} - ${self.amount}"
    
# ========== REFUND REQUEST MODEL ==========
class RefundRequest(models.Model):
    """Tracks all refund requests for auditing"""
    ticket = models.ForeignKey(Ticket, on_delete=models.CASCADE, related_name='refund_requests')
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='refund_requests')
    
    # Request details
    requested_amount = models.DecimalField(max_digits=10, decimal_places=2)
    approved_amount = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    hours_until_departure = models.FloatField(null=True, blank=True, 
                                            help_text='Hours until departure at request time')
    
    # Medical proof fields
    medical_certificate = models.FileField(
        upload_to='medical_certificates/%Y/%m/%d/', 
        null=True, 
        blank=True,
        help_text='Medical certificate from doctor/hospital'
    )
    
    id_proof_front = models.FileField(
        upload_to='id_proofs/%Y/%m/%d/', 
        null=True, 
        blank=True,
        help_text='ID Proof Front Side (National ID/Passport/Driver License)'
    )
    
    id_proof_back = models.FileField(
        upload_to='id_proofs/%Y/%m/%d/', 
        null=True, 
        blank=True,
        help_text='ID Proof Back Side (for National ID only)'
    )
    
    id_proof_type = models.CharField(
        max_length=20, 
        choices=[
            ('national_id', 'National ID'),
            ('passport', 'Passport'),
            ('drivers_license', 'Driver\'s License'),
        ],
        null=True, 
        blank=True,
        help_text='Type of ID document provided'
    )
    
    # Status tracking
    status = models.CharField(
        max_length=20,
        choices=[
            ('pending', 'Pending Review'),
            ('approved', 'Approved'),
            ('rejected', 'Rejected'),
            ('processed', 'Processed to Payment Gateway'),
            ('completed', 'Completed'),
            ('failed', 'Failed')
        ],
        default='pending'
    )
    
    # Reason & notes
    reason = models.CharField(
        max_length=50,
        choices=[
            ('change_of_plans', 'Change of Plans'),
            ('medical', 'Medical Emergency'),
            ('schedule_conflict', 'Schedule Conflict'),
            ('company_cancelled', 'Company Cancelled Schedule'),
            ('holiday_period', 'Ethiopian Holiday Period'),
            ('other', 'Other')
        ],
        default='change_of_plans'
    )
    
    notes = models.TextField(blank=True)
    is_holiday_refund = models.BooleanField(
        default=False,
        help_text="Refund requested during Ethiopian holiday period"
    )
    
    refund_percentage = models.IntegerField(
        default=0,
        help_text="Percentage refunded (80% or 50% based on holiday rules)"
    )
    
    # Stripe integration
    stripe_refund_id = models.CharField(max_length=100, blank=True)
    stripe_fee = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    
    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    processed_at = models.DateTimeField(null=True, blank=True)
    
    # Admin tracking
    processed_by = models.ForeignKey(
        User, 
        on_delete=models.SET_NULL, 
        null=True, 
        blank=True,
        related_name='processed_refunds'
    )
    admin_notes = models.TextField(blank=True)
    
    class Meta:
        ordering = ['-created_at']
    
    def __str__(self):
        return f"Refund {self.id} - {self.ticket.seat_number} - {self.status}"
    
    def calculate_refund_amount(self):
        """Calculate refund based on Ethiopian policy"""
        from django.utils import timezone
        
        schedule = self.ticket.schedule
        ticket_price = schedule.price
        hours_before = (schedule.departure_time - timezone.now()).total_seconds() / 3600
        
        # Company cancellation = 100% refund
        if self.reason == 'company_cancelled':
            return ticket_price
        
        # Holiday period = 100% refund
        if self.reason == 'holiday_period' or schedule.is_holiday_period:
            return ticket_price
        
        # Medical emergency = 90% refund (requires medical certificate + ID proof)
        if self.reason == 'medical':
            if self.medical_certificate and self.id_proof_front:
                return ticket_price * 0.90  # 90% refund with proof
            return ticket_price * 0.50  # 50% without proof (fallback)
        
        # Standard refund rules
        if hours_before > 6:
            return ticket_price * 0.80  # 80% refund
        elif hours_before > 0:
            return ticket_price * 0.50  # 50% refund
        else:
            return 0  # No refund after departure
    
    def get_required_documents(self):
        """Get list of required documents based on reason"""
        if self.reason == 'medical':
            docs = ['Medical Certificate']
            if self.id_proof_type == 'national_id':
                docs.append('National ID Front Side')
                docs.append('National ID Back Side')
            elif self.id_proof_type:
                docs.append(f'{self.get_id_proof_type_display()} Document')
            return docs
        return []
    
    def is_processed(self):
        return self.status == 'processed' and bool(self.stripe_refund_id)
    
    def has_complete_medical_proof(self):
        """Check if medical refund has all required documents"""
        if self.reason != 'medical':
            return False
        
        # Must have medical certificate
        if not self.medical_certificate:
            return False
        
        # Must have ID proof
        if not self.id_proof_front or not self.id_proof_type:
            return False
        
        # National ID requires both sides
        if self.id_proof_type == 'national_id' and not self.id_proof_back:
            return False
        
        return True
    
    def get_proof_files(self):
        """Get all proof files as list"""
        files = []
        if self.medical_certificate:
            files.append({
                'type': 'Medical Certificate',
                'file': self.medical_certificate,
                'url': self.medical_certificate.url if self.medical_certificate else None
            })
        if self.id_proof_front:
            files.append({
                'type': f'{self.get_id_proof_type_display()} Front',
                'file': self.id_proof_front,
                'url': self.id_proof_front.url if self.id_proof_front else None
            })
        if self.id_proof_back:
            files.append({
                'type': f'{self.get_id_proof_type_display()} Back',
                'file': self.id_proof_back,
                'url': self.id_proof_back.url if self.id_proof_back else None
            })
        return files
        
# ========== NOTIFICATION MODEL ==========
class Notification(models.Model):
    NOTIFICATION_TYPES = [
        ('refund_request', 'New Refund Request'),
        ('refund_approved', 'Refund Approved'),
        ('refund_rejected', 'Refund Rejected'),
        ('refund_processed', 'Refund Processed'),
        ('system_alert', 'System Alert'),
    ]
    
    user = models.ForeignKey(User, on_delete=models.CASCADE, limit_choices_to={'user_type': 'staff'})
    notification_type = models.CharField(max_length=20, choices=NOTIFICATION_TYPES)
    title = models.CharField(max_length=200)
    message = models.TextField()
    related_refund = models.ForeignKey(RefundRequest, on_delete=models.CASCADE, null=True, blank=True)
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['-created_at']
    
    def __str__(self):
        return f"{self.notification_type} - {self.user.username} ({'read' if self.is_read else 'unread'})"