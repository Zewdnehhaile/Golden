from django.contrib import admin
from django.urls import path, include
from core.admin import admin_site
from core.models import Notification
urlpatterns = [
    path('admin/', admin_site.urls),
    
    # Staff Dashboard URLs - Template based
    path('staff/', include('staff_dashboard.api.urls')),
    
    # API URLs - All API endpoints under /api/
    path('api/', include('core.api.urls')),
    
    # Core URLs (if you have any template views)
   # path('', include('core.urls')),
]