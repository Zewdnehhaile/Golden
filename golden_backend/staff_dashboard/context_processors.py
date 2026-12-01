from core.models import Notification

def notifications_context(request):
    if (
        request.user.is_authenticated
        and request.user.is_active
        and (request.user.is_superuser or getattr(request.user, 'user_type', None) in ('staff', 'admin'))
    ):
        unread_count = Notification.objects.filter(
            user=request.user,
            is_read=False
        ).count()
        
        recent_notifications = Notification.objects.filter(
            user=request.user,
            is_read=False
        ).order_by('-created_at')[:5]
        
        return {
            'unread_count': unread_count,
            'recent_notifications': recent_notifications,
        }
    return {'unread_count': 0, 'recent_notifications': []}