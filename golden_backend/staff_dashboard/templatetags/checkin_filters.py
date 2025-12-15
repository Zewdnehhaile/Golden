from django import template
from django.utils import timezone
from django.db.models import Count

register = template.Library()

@register.filter
def count_today_checkins(checkins):
    """Count today's checkins directly"""
    today = timezone.now().date()
    return checkins.filter(checkin_time__date=today).count()

@register.filter
def distinct_staff_count(checkins):
    """Count distinct staff members who performed checkins"""
    return checkins.values('staff').distinct().count()

@register.filter
def filter_checkins_today(checkins):
    """Filter checkins to only include today's records"""
    today = timezone.now().date()
    return checkins.filter(checkin_time__date=today)