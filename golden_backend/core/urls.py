from django.contrib import admin
from django.urls import path, include
from core.admin import admin_site  
# Import the custom admin site

urlpatterns = [
    path('admin/', admin_site.urls),  # Use custom admin site
    path('staff/', include('staff_dashboard.urls')),
    # ... other URLs
]