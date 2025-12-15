from core.models import Notification

def notifications_context(request):
    if request.user.is_authenticated and request.user.user_type == 'staff':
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