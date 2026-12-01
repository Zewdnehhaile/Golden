from django.urls import path
from .views import customer_register, customer_login, schedule_detail, occupied_seats, create_booking
from . import views
from .views import get_user_bookings
urlpatterns = [
    # Authentication & Profile
    path('customer_register/', views.customer_register, name='customer_register'),
    path('customer_login/', views.customer_login, name='customer_login'),
    path('auth/login/', views.customer_login, name='auth_login'),
    path('auth/logout/', views.logout_view, name='auth_logout'),
    path('logout/', views.logout_view, name='logout'),
    path('auth/me/', views.auth_me, name='auth_me'),
    path('auth/change-password/', views.change_password, name='change_password'),
    path('send_otp/', views.send_otp, name='send_otp'),
    path('send-otp/', views.send_otp, name='send_otp_hyphen'),
    path('reset_password/', views.reset_password, name='reset_password'),
    path('reset-password/', views.reset_password, name='reset_password_hyphen'),
    path('update_name/', views.update_name, name='update_name'),
    
    # API endpoints for frontend
    path('schedules/', views.schedule_list, name='api_schedule_list'),
    path('schedules/<int:pk>/', views.schedule_detail, name='api_schedule_detail'),
    path('schedules/<int:schedule_id>/occupied-seats/', views.occupied_seats, name='occupied_seats'),
    path('schedules/<int:schedule_id>/seats/', views.schedule_seats, name='schedule_seats'),
    path('bookings/', views.create_booking, name='create_booking'),
    path('schedules/<int:schedule_id>/user-ticket-count/', views.get_user_ticket_count, name='user_ticket_count'),
    # Stripe-related endpoints
    path('test-stripe/', views.test_stripe_config, name='test_stripe'),
    path('create-merchant/', views.create_merchant_account, name='create_merchant'),  
    path('create-payment-intent/', views.create_payment_intent, name='create_payment_intent'),
    path('create-booking-payment/', views.create_booking_payment, name='create_booking_payment'),
    path('confirm-payment/', views.confirm_payment, name='confirm_payment'),
    
    # Booking availability check
    path('check-booking-availability/', views.check_booking_availability, name='check_booking_availability'),
    path('my-bookings/', views.get_user_bookings, name='get_user_bookings'),
    
    # PDF download endpoints
    path('download/ticket/<int:ticket_id>/', views.download_ticket_pdf, name='download_ticket_pdf'),
    path('download/booking/<int:schedule_id>/', views.download_booking_pdf, name='download_booking_pdf'),
    
    # Refund endpoints
    path('request-refund/', views.request_refund, name='request_refund'),
    path('tickets/<int:ticket_id>/refund-options/', views.get_refund_options, name='get_refund_options'),
    path('cancel-booking/<int:booking_id>/', views.cancel_booking, name='cancel_booking'),
    path('test-api/', views.test_api, name='test_api'),
    path('set-language/', views.set_language_api, name='set_language_api'),
    path('popular-routes/', views.popular_routes, name='popular_routes'), 
    # ID Verification endpoints
    path('verify-id/', views.verify_id, name='verify_id'),
    path('check-id-status/', views.check_id_status, name='check_id_status'),

    # User Status & Admin Appeals / Staff Management
    path('auth/user-status/', views.check_user_status, name='check_user_status'),
    path('submit-unblock-appeal/', views.submit_unblock_appeal, name='submit_unblock_appeal'),
    path('admin/pending-appeals/', views.get_pending_appeals, name='get_pending_appeals'),
    path('admin/appeals/<int:fraud_id>/review/', views.admin_review_appeal, name='admin_review_appeal'),
    path('admin/staff/', views.admin_staff_list_create, name='admin_staff_list_create'),
    path('admin/staff/<int:user_id>/', views.admin_staff_detail, name='admin_staff_detail'),
    path('admin/staff/<int:user_id>/reset-password/', views.admin_staff_reset_password, name='admin_staff_reset_password'),

    # Staff Operations API
    path('staff/overview/', views.staff_overview_api, name='staff_overview_api'),
    path('staff/schedules/', views.staff_schedules_api, name='staff_schedules_api'),
    path('staff/schedules/<int:pk>/', views.staff_schedule_detail_api, name='staff_schedule_detail_api'),
    path('staff/tickets/', views.staff_tickets_api, name='staff_tickets_api'),
    path('staff/checkin/', views.staff_checkin_api, name='staff_checkin_api'),
    path('staff/refunds/', views.staff_refunds_api, name='staff_refunds_api'),
]
