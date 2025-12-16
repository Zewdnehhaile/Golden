from django.contrib import admin
from django.urls import path, include
from core.admin import admin_site
from core.models import Notification
from django.conf import settings
from django.conf.urls.static import static
urlpatterns = [
    path('admin/', admin_site.urls),
    
    # Staff Dashboard URLs - Template based
    path('staff/', include('staff_dashboard.api.urls')),
    
    # API URLs - All API endpoints under /api/
    path('api/', include('core.api.urls')),
    
    # Core URLs (if you have any template views)
   # path('', include('core.urls')),
]

# Serve media files in development
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)