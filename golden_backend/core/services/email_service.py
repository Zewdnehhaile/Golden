# core/services/email_service.py - UPDATED WITH CORRECT TEMPLATE PATHS

from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string
from django.utils.html import strip_tags
from django.conf import settings
import smtplib
import logging

logger = logging.getLogger(__name__)

class EmailService:
    @staticmethod
    def send_booking_confirmation(booking_data, user_email, user_name):
        """
        Send booking confirmation email to CUSTOMER with enhanced error handling
        """
        try:
            print(f"🔍 DEBUG: user_email = {user_email}")
            print(f"🔍 DEBUG: user_name = {user_name}")
            print(f"🔍 DEBUG: booking_data keys = {booking_data.keys()}")
            
            logger.info(f"📧 Preparing booking confirmation for {user_email}")
            
            # Validate email
            if not user_email or '@' not in user_email:
                logger.error(f"❌ Invalid email address: {user_email}")
                return False
            
            subject = f"Golden Bus - Booking Confirmation #{booking_data['booking_details']['booking_id']}"
            
            # Extract and format departure time
            departure_time = booking_data['booking_details']['departure_time']
            if 'T' in departure_time:
                departure_time = departure_time.split('T')[1][:5]  # Get HH:MM
            
            # Enhanced context with all possible data
            context = {
                'user_name': user_name,
                'booking_id': booking_data['booking_details']['booking_id'],
                'route': booking_data['booking_details']['route'],
                'travel_date': booking_data['booking_details']['travel_date'],
                'departure_time': departure_time,
                'bus_number': booking_data['booking_details']['bus_number'],
                'bus_type': booking_data['booking_details']['bus_type'],
                'seats': ', '.join([str(ticket.get('seat_number', 'N/A')) for ticket in booking_data.get('tickets', [])]),
                'total_amount_etb': booking_data['booking_details']['total_amount_etb'],
                'support_email': getattr(settings, 'SUPPORT_EMAIL', 'busgolden00@gmail.com')
            }
            
            print(f"🔍 DEBUG: Email context prepared: {context}")
            print(f"🔍 DEBUG: Template path: email/booking_confirmation.html")
            
            # ✅ FIXED: Use correct template path 'email/' not 'emails/'
            html_content = render_to_string('email/booking_confirmation.html', context)
            text_content = strip_tags(html_content)
            
            logger.info(f"📋 Email content generated for booking {context['booking_id']}")
            
            # Create email
            email = EmailMultiAlternatives(
                subject=subject,
                body=text_content,
                from_email=settings.DEFAULT_FROM_EMAIL,
                to=[user_email],
                reply_to=[getattr(settings, 'SUPPORT_EMAIL', 'busgolden00@gmail.com')]
            )
            email.attach_alternative(html_content, "text/html")
            
            # Test SMTP connection first
            try:
                print("🔍 DEBUG: Testing SMTP connection...")
                import smtplib
                server = smtplib.SMTP(settings.EMAIL_HOST, settings.EMAIL_PORT, timeout=10)
                server.ehlo()
                server.starttls()
                server.login(settings.EMAIL_HOST_USER, settings.EMAIL_HOST_PASSWORD)
                server.quit()
                print("✅ SMTP connection successful")
            except Exception as smtp_error:
                print(f"❌ SMTP connection failed: {smtp_error}")
                return False
            
            # Send email
            print("🔍 DEBUG: Sending email...")
            email_sent = email.send(fail_silently=False)
            
            if email_sent:
                logger.info(f"✅ REAL Booking confirmation sent to: {user_email}")
                print(f"✅ Email sent successfully! Return value: {email_sent}")
                return True
            else:
                logger.error(f"❌ Email send returned 0 - no email sent")
                print(f"❌ Email send returned: {email_sent}")
                return False
                
        except smtplib.SMTPAuthenticationError as e:
            logger.error(f"❌ SMTP Authentication failed: {e}")
            print(f"❌ SMTP Authentication failed. Check your Gmail App Password in settings")
            print(f"❌ Make sure you've enabled 'Less secure app access' or created an App Password")
            return False
        except smtplib.SMTPException as e:
            logger.error(f"❌ SMTP error: {e}")
            print(f"❌ SMTP error: {e}")
            return False
        except Exception as e:
            logger.error(f"❌ Unexpected error sending email: {str(e)}")
            print(f"❌ Unexpected error: {str(e)}")
            import traceback
            traceback.print_exc()
            return False

    @staticmethod
    def send_booking_notification_to_admin(booking_data, user_name, customer_email):
        """
        Send notification to ADMIN about new booking
        """
        try:
            logger.info(f"📧 Sending admin notification for booking: {booking_data['booking_details']['booking_id']}")
            
            subject = f"New Booking - {booking_data['booking_details']['booking_id']}"
            
            context = {
                'booking_id': booking_data['booking_details']['booking_id'],
                'user_name': user_name,
                'customer_email': customer_email,
                'route': booking_data['booking_details']['route'],
                'seats': ', '.join([str(ticket.get('seat_number', 'N/A')) for ticket in booking_data.get('tickets', [])]),
                'amount': booking_data['booking_details']['total_amount_etb'],
            }
            
            # ✅ FIXED: Use correct template path 'email/' not 'emails/'
            html_content = render_to_string('email/admin_booking_notification.html', context)
            text_content = strip_tags(html_content)
            
            admin_email = getattr(settings, 'ADMIN_EMAIL', 'busgolden00@gmail.com')
            
            email = EmailMultiAlternatives(
                subject=subject,
                body=text_content,
                from_email=settings.DEFAULT_FROM_EMAIL,
                to=[admin_email],
            )
            email.attach_alternative(html_content, "text/html")
            
            email_sent = email.send(fail_silently=False)
            
            if email_sent:
                logger.info(f"✅ Admin notification sent to: {admin_email}")
                print(f"✅ Admin notification sent to: {admin_email}")
                return True
            else:
                logger.error("❌ Admin notification failed to send")
                print("❌ Admin notification failed to send")
                return False
                
        except Exception as e:
            logger.error(f"❌ Failed to send admin notification: {str(e)}")
            print(f"❌ Admin notification error: {str(e)}")
            import traceback
            traceback.print_exc()
            return False