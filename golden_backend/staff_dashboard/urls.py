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
    
    # NEW: Schedule Publishing URLs
    path('schedules/<int:pk>/publish/', views.schedule_publish, name='schedule_publish'),
    path('schedules/<int:pk>/unpublish/', views.schedule_unpublish, name='schedule_unpublish'),
    path('schedules/publish-next-7-days/', views.publish_next_7_days, name='publish_next_7_days'),
    
    # Tickets Management
    path('tickets/', views.ticket_list, name='ticket_list'),
    path('tickets/<int:ticket_id>/', views.ticket_detail, name='ticket_detail'),
    
    # Check-in Management
    path('checkin/', views.ticket_checkin, name='ticket_checkin'),
    path('checkins/', views.checkin_list, name='checkin_list'),
    
    # API Endpoints
    path('api/schedules/', views.schedule_list_api, name='schedule_list_api'),
    path('api/current-ethiopian-date/', views.current_ethiopian_date_api, name='current_ethiopian_date_api'),
    path('api/convert-ethiopian-date/', views.convert_ethiopian_date_api, name='convert_ethiopian_date_api'),
    path('api/bus-conflicts/', views.check_bus_conflicts_api, name='check_bus_conflicts'),

]