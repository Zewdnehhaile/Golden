from django.urls import path
from . import views

urlpatterns = [
    # Authentication
    path('login/', views.staff_login, name='staff_login'),
    path('logout/', views.staff_logout, name='staff_logout'),
    
    # Dashboard
    path('', views.staff_home, name='staff_home'),
    
    # Schedules Management
    path('schedules/', views.schedule_list, name='schedule_list'),
    path('schedules/add/', views.schedule_add, name='schedule_add'),
    path('schedules/<int:pk>/edit/', views.schedule_edit, name='schedule_edit'),
    path('schedules/<int:pk>/delete/', views.schedule_delete, name='schedule_delete'),
    
    # Tickets Management
    path('tickets/', views.ticket_list, name='ticket_list'),
    path('tickets/<int:ticket_id>/', views.ticket_detail, name='ticket_detail'),
    
    # Check-in Management
    path('checkin/', views.ticket_checkin, name='ticket_checkin'),
    path('checkins/', views.checkin_list, name='checkin_list'),
    
    # API Endpoints
    path('api/schedules/', views.schedule_list_api, name='schedule_list_api'),
    
    # Notifications
    path('notifications/', views.notification_list, name='staff_notifications'),
    
    # Refund Management
    path('refunds/', views.refund_management, name='refund_management'),
    
    # Refund Processing
    path('refunds/<int:refund_id>/process/', views.process_refund, name='process_refund'),
    # Manual Refund Creation
    path('refunds/create/', views.create_manual_refund, name='create_manual_refund'),
]