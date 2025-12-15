"""
Refund Calculator Service for Ethiopian Golden Bus
Implements Ethiopian transport refund policies
"""

from datetime import datetime, timedelta
from django.utils import timezone
import pytz

class RefundCalculator:
    """Calculate refund amounts based on Ethiopian transport policy"""
    
    # Ethiopian public holidays (example - you should expand this)
    ETHIOPIAN_HOLIDAYS = [
        # 2024-2025 Ethiopian Holidays
        '2024-09-11',  # Ethiopian New Year
        '2024-09-27',  # Meskel
        '2025-01-07',  # Ethiopian Christmas
        '2025-01-19',  # Timket
        '2025-03-02',  # Adwa Victory Day
        '2025-04-20',  # Ethiopian Good Friday
        '2025-04-22',  # Ethiopian Easter
        '2025-05-01',  # Labour Day
        '2025-05-05',  # Patriots' Victory Day
        '2025-05-28',  # Downfall of Derg
    ]
    
    @staticmethod
    def is_ethiopian_holiday(date_obj):
        """Check if a date is an Ethiopian holiday"""
        date_str = date_obj.strftime('%Y-%m-%d')
        return date_str in RefundCalculator.ETHIOPIAN_HOLIDAYS
    
    @staticmethod
    def calculate_refund_amount(ticket, reason='change_of_plans', proof_uploaded=False):
        """
        Calculate refund based on Ethiopian transport policy
        
        Args:
            ticket: Ticket object
            reason: 'change_of_plans', 'medical', 'company_cancelled', 'holiday_period', 'other'
            proof_uploaded: Whether medical proof is uploaded
        
        Returns:
            tuple: (eligible: bool, amount: float, message: str, percentage: int)
        """
        
        print(f"\n{'='*60}")
        print("🧮 REFUND CALCULATOR - ETHIOPIAN POLICY")
        print(f"Ticket ID: {ticket.id}")
        print(f"Ticket Type: {ticket.ticket_type}")
        print(f"Departure: {ticket.schedule.departure_time}")
        print(f"Reason: {reason}")
        print(f"{'='*60}")
        
        # Get current time in Ethiopia timezone
        addis_tz = pytz.timezone('Africa/Addis_Ababa')
        now_ethiopia = timezone.now().astimezone(addis_tz)
        departure_time = ticket.schedule.departure_time.astimezone(addis_tz)
        
        # Calculate hours before departure
        hours_before = (departure_time - now_ethiopia).total_seconds() / 3600
        ticket_price = float(ticket.schedule.price)
        
        print(f"📍 Ethiopia Time: {now_ethiopia.strftime('%Y-%m-%d %H:%M')}")
        print(f"🚌 Departure Time: {departure_time.strftime('%Y-%m-%d %H:%M')}")
        print(f"⏰ Hours before departure: {hours_before:.1f}")
        print(f"💰 Ticket Price: {ticket_price} ETB")
        
        # CHECK 1: Has departure already passed?
        if hours_before < 0:
            message = "Departure time has already passed. Refund not available."
            print(f"❌ {message}")
            return False, 0.0, message, 0
        
        # CHECK 2: Non-refundable ticket rules
        if ticket.ticket_type == 'non_refundable':
            # Non-refundable tickets ONLY refunded in special cases
            if reason == 'company_cancelled':
                message = "100% refund: Company cancelled the schedule"
                refund_amount = ticket_price
                print(f"✅ {message}")
                return True, refund_amount, message, 100
            
            elif reason == 'holiday_period' or RefundCalculator.is_ethiopian_holiday(departure_time):
                message = "100% refund: Ethiopian holiday period"
                refund_amount = ticket_price
                print(f"✅ {message}")
                return True, refund_amount, message, 100
            
            else:
                message = "Non-refundable ticket. Only refunded if company cancels or during holidays."
                print(f"❌ {message}")
                return False, 0.0, message, 0
        
        # CHECK 3: Refundable tickets - check special cases first
        if reason == 'company_cancelled':
            message = "100% refund: Company cancelled the schedule"
            refund_amount = ticket_price
            print(f"✅ {message}")
            return True, refund_amount, message, 100
        
        elif reason == 'medical' and proof_uploaded:
            message = "100% refund: Medical emergency with proof"
            refund_amount = ticket_price
            print(f"✅ {message}")
            return True, refund_amount, message, 100
        
        elif reason == 'holiday_period' or RefundCalculator.is_ethiopian_holiday(departure_time):
            message = "100% refund: Ethiopian holiday period"
            refund_amount = ticket_price
            print(f"✅ {message}")
            return True, refund_amount, message, 100
        
        # CHECK 4: Standard refund rules for refundable tickets
        if hours_before > 6:
            # More than 6 hours before departure: 80% refund
            refund_percentage = 80
            refund_amount = ticket_price * 0.80
            message = f"80% refund: Cancelled more than 6 hours before departure"
            print(f"✅ {message}")
            return True, round(refund_amount, 2), message, refund_percentage
        
        elif hours_before > 0:
            # Less than 6 hours but before departure: 50% refund
            refund_percentage = 50
            refund_amount = ticket_price * 0.50
            message = f"50% refund: Cancelled less than 6 hours before departure"
            print(f"✅ {message}")
            return True, round(refund_amount, 2), message, refund_percentage
        
        # Should not reach here (already checked hours_before < 0)
        message = "Refund calculation error"
        print(f"❌ {message}")
        return False, 0.0, message, 0
    
    @staticmethod
    def can_request_refund(ticket):
        """
        Check if a ticket is eligible for refund request
        
        Returns:
            tuple: (eligible: bool, message: str)
        """
        print(f"\n🔍 CHECKING REFUND ELIGIBILITY - Ticket {ticket.id}")
        
        # Check if already refunded
        if ticket.refund_status in ['processed', 'approved']:
            message = "Refund already processed for this ticket"
            print(f"❌ {message}")
            return False, message
        
        if ticket.refund_status == 'requested':
            message = "Refund already requested for this ticket"
            print(f"❌ {message}")
            return False, message
        
        # Check departure time
        addis_tz = pytz.timezone('Africa/Addis_Ababa')
        now_ethiopia = timezone.now().astimezone(addis_tz)
        departure_time = ticket.schedule.departure_time.astimezone(addis_tz)
        hours_before = (departure_time - now_ethiopia).total_seconds() / 3600
        
        if hours_before < 0:
            message = "Departure time has already passed"
            print(f"❌ {message}")
            return False, message
        
        # All checks passed
        message = "Ticket is eligible for refund"
        print(f"✅ {message}")
        return True, message
    
    @staticmethod
    def get_refund_options(ticket):
        """
        Get all possible refund options for a ticket
        
        Returns:
            dict: Refund options with amounts and messages
        """
        options = []
        
        # Check if eligible first
        eligible, message = RefundCalculator.can_request_refund(ticket)
        if not eligible:
            return {
                'eligible': False,
                'message': message,
                'options': []
            }
        
        # Standard reasons
        reasons = [
            ('change_of_plans', 'Change of Plans'),
            ('schedule_conflict', 'Schedule Conflict'),
            ('other', 'Other Personal Reason'),
        ]
        
        # Add medical if ticket is refundable
        if ticket.ticket_type == 'refundable':
            reasons.append(('medical', 'Medical Emergency (with proof)'))
        
        # Calculate refund for each reason
        for reason_code, reason_display in reasons:
            eligible, amount, message, percentage = RefundCalculator.calculate_refund_amount(
                ticket, reason_code, proof_uploaded=(reason_code == 'medical')
            )
            
            if eligible:
                options.append({
                    'reason_code': reason_code,
                    'reason_display': reason_display,
                    'amount': amount,
                    'percentage': percentage,
                    'message': message,
                    'requires_proof': reason_code == 'medical'
                })
        
        # Always include company cancellation (for display purposes)
        eligible, amount, message, percentage = RefundCalculator.calculate_refund_amount(
            ticket, 'company_cancelled'
        )
        options.append({
            'reason_code': 'company_cancelled',
            'reason_display': 'Company Cancelled Schedule',
            'amount': amount,
            'percentage': percentage,
            'message': message,
            'requires_proof': False,
            'special_case': True
        })
        
        # Check holiday period
        addis_tz = pytz.timezone('Africa/Addis_Ababa')
        departure_time = ticket.schedule.departure_time.astimezone(addis_tz)
        
        if RefundCalculator.is_ethiopian_holiday(departure_time):
            eligible, amount, message, percentage = RefundCalculator.calculate_refund_amount(
                ticket, 'holiday_period'
            )
            options.append({
                'reason_code': 'holiday_period',
                'reason_display': 'Ethiopian Holiday Period',
                'amount': amount,
                'percentage': percentage,
                'message': message,
                'requires_proof': False,
                'special_case': True
            })
        
        return {
            'eligible': True,
            'message': 'Refund options available',
            'ticket_id': ticket.id,
            'ticket_type': ticket.ticket_type,
            'departure_time': ticket.schedule.departure_time.isoformat(),
            'ticket_price': float(ticket.schedule.price),
            'options': options
        }