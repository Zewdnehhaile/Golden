# staff_dashboard/templatetags/schedule_filters.py
from django import template
from django.utils import timezone
from datetime import timedelta

register = template.Library()

@register.filter
def filter_has_conflicts(schedules):
    """Filter schedules that have bus conflicts"""
    from core.models import Schedule  # Import here to avoid circular imports
    
    conflict_schedules = []
    for schedule in schedules:
        # Use the method from models.py to check conflicts
        conflicts = Schedule.get_bus_conflicts(
            schedule.bus,
            schedule.departure_time,
            schedule.arrival_time,
            exclude_id=schedule.id
        )
        if conflicts.exists():
            conflict_schedules.append(schedule)
    
    return conflict_schedules

@register.filter
def get_conflicting_schedules(schedule):
    """Get actual conflicting schedules for a given schedule"""
    from core.models import Schedule
    
    conflicts = Schedule.get_bus_conflicts(
        schedule.bus,
        schedule.departure_time,
        schedule.arrival_time,
        exclude_id=schedule.id
    )
    return conflicts[:5]  # Return first 5 conflicts

@register.filter
def duration_format(minutes):
    """Format duration in minutes to hours and minutes"""
    if not minutes:
        return "N/A"
    
    hours = minutes // 60
    mins = minutes % 60
    
    if hours > 0 and mins > 0:
        return f"{hours}h {mins}m"
    elif hours > 0:
        return f"{hours}h"
    else:
        return f"{mins}m"