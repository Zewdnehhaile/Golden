from django.apps import AppConfig


class StaffDashboardConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'staff_dashboard'
def ready(self):
        import staff_dashboard.templatetags.schedule_filters