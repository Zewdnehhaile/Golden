# core/services/payment_service.py - UPDATED VERSION

from django.db import transaction
from core.models import StripeTransaction, Payment, Ticket, Schedule, Merchant
from django.utils import timezone

class PaymentService:
    """
    Service to handle payment processing and storage in both StripeTransaction and Payment models
    """
    
    @staticmethod
    @transaction.atomic
    def process_successful_payment(stripe_payment_intent, user, schedule_id, seat_numbers,ticket_type='non_refundable'):
        """
        Process successful payment and store in both StripeTransaction and Payment models
        Creates ONE Payment record per ticket (or one for all if you prefer)
        """
        print("=" * 80)
        print("🔄 PAYMENT SERVICE - FIXED DATABASE STORAGE")
        print(f"User: {user.email if user else 'No user'}")
        print(f"Schedule ID: {schedule_id}")
        print(f"Seat Numbers: {seat_numbers}")
        print(f"Ticket Type: {ticket_type}")
        print(f"Stripe Intent: {stripe_payment_intent['id']}")
        print("=" * 80)
        
        try:
            # Get schedule
            schedule = Schedule.objects.get(id=schedule_id)
            
            # CHECK: Ensure schedule is published
            if not schedule.is_published:
                raise Exception('Cannot process payment for an unpublished schedule.')
            
            print(f"✅ Schedule found: {schedule.route.departure} → {schedule.route.destination}")
            
            # Get metadata from Stripe
            metadata = stripe_payment_intent.get('metadata', {})
            
            # Parse original TOTAL amount (not per person)
            original_total_amount_etb = 0
            if metadata.get('original_amount_etb'):
                try:
                    original_total_amount_etb = float(metadata['original_amount_etb'])
                    print(f"✅ Got original amount from metadata: {original_total_amount_etb} ETB")
                except (ValueError, TypeError):
                    print(f"⚠️ Could not parse original_amount_etb: {metadata['original_amount_etb']}")
                    # Fallback: calculate from USD amount
                    conversion_rate = float(metadata.get('conversion_rate', 0.0065))
                    original_total_amount_etb = stripe_payment_intent['amount'] / 100 / conversion_rate
            else:
                # Calculate from USD amount
                conversion_rate = float(metadata.get('conversion_rate', 0.0065))
                original_total_amount_etb = stripe_payment_intent['amount'] / 100 / conversion_rate
            
            # Calculate USD amount that was actually charged
            usd_amount_charged = stripe_payment_intent['amount'] / 100  # Convert from cents to dollars
            
            # Calculate amount per seat
            seats_count = len(seat_numbers)
            amount_per_seat_etb = original_total_amount_etb / seats_count if seats_count > 0 else original_total_amount_etb
            amount_per_seat_usd = usd_amount_charged / seats_count if seats_count > 0 else usd_amount_charged
            
            print(f"💰 TOTAL Amount: {original_total_amount_etb} ETB = {usd_amount_charged} USD")
            print(f"📊 Per seat: {amount_per_seat_etb} ETB = {amount_per_seat_usd} USD")
            print(f"🎟️ Number of seats: {seats_count}")
            
            # Get merchant (use existing or create if needed)
            merchant = Merchant.objects.first()
            if not merchant:
                merchant = Merchant.objects.create(
                    name="Golden Bus",
                    user=user,
                    stripe_account_id=None
                )
                print(f"✅ Created merchant: {merchant.name}")
            
            # Check seat availability one final time
            print("🔍 Final seat availability check...")
            occupied_seats = []
            for seat_number in seat_numbers:
                existing_ticket = Ticket.objects.filter(
                    schedule=schedule, 
                    seat_number=seat_number
                ).first()
                
                if existing_ticket:
                    occupied_seats.append(seat_number)
                    print(f"❌ Seat {seat_number} is already taken by ticket #{existing_ticket.id}")
            
            if occupied_seats:
                raise Exception(f'Seats {occupied_seats} were taken while processing payment.')
            
            print("✅ All seats are available!")
            
            # Update or create StripeTransaction record
            try:
                stripe_transaction = StripeTransaction.objects.get(
                    stripe_payment_intent_id=stripe_payment_intent['id']
                )
                print(f"✅ Found existing StripeTransaction: {stripe_transaction.id}")
            except StripeTransaction.DoesNotExist:
                # Create new one if doesn't exist
                stripe_transaction = StripeTransaction.objects.create(
                    merchant=merchant,
                    user=user,
                    stripe_payment_intent_id=stripe_payment_intent['id'],
                    amount=original_total_amount_etb,
                    currency='ETB',
                    status='pending'
                )
                print(f"✅ Created new StripeTransaction: {stripe_transaction.id}")
            
            # Create tickets
            created_tickets = []
            print("🎫 Creating tickets...")
            for seat_number in seat_numbers:
                # Create ticket
                ticket = Ticket.objects.create(
                    customer=user,
                    schedule=schedule,
                    seat_number=seat_number,
                    ticket_type=ticket_type,
                    booking_date=timezone.now()
                )
                created_tickets.append(ticket)
                print(f"✅ Created {ticket_type} ticket {ticket.id} for seat {seat_number}")
            
            # Link first ticket to stripe transaction
            if created_tickets:
                stripe_transaction.ticket = created_tickets[0]
            
            # Update StripeTransaction with actual amounts and status
            stripe_transaction.status = 'success'
            stripe_transaction.usd_amount = usd_amount_charged
            stripe_transaction.local_amount = original_total_amount_etb
            stripe_transaction.local_currency = 'ETB'
            stripe_transaction.amount = original_total_amount_etb
            stripe_transaction.updated_at = timezone.now()
            stripe_transaction.save()
            
            print(f"✅ Updated StripeTransaction {stripe_transaction.id}")
            
            # CREATE PAYMENT RECORDS (One per ticket)
            created_payments = []
            print("💰 Creating payment records...")
            
            for i, ticket in enumerate(created_tickets):
                # Create payment for each ticket
                payment_data = {
                    'ticket': ticket,
                    'amount': amount_per_seat_etb,
                    'currency': 'ETB',
                    'payment_method': 'stripe',
                    'usd_amount': amount_per_seat_usd,
                    'status': 'completed',
                    'seats_in_transaction': seats_count,
                    'stripe_transaction_id': stripe_transaction.id,
                }
                
                payment = Payment.objects.create(**payment_data)
                created_payments.append(payment)
                print(f"✅ Created payment {payment.id} for ticket {ticket.id}")
            
            print(f"✅ Created {len(created_payments)} payment records")
            print(f"✅ Total amount stored in payments: {sum(p.amount for p in created_payments)} ETB")
            
            return {
                'stripe_transaction': stripe_transaction,
                'payments': created_payments,
                'tickets': created_tickets,
                'total_amount': original_total_amount_etb,
                'total_usd': usd_amount_charged
            }
            
        except Exception as e:
            print(f"❌ ERROR in process_successful_payment: {str(e)}")
            import traceback
            traceback.print_exc()
            raise e