from rest_framework import serializers
from core.models import Schedule

class ScheduleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Schedule
        fields = [
            'id', 
            'bus', 
            'route', 
            'departure_time', 
            'arrival_time',
            'price',  # Add this
            'available_seats',  # Add this
            'is_published'  # Add this
        ]
        depth = 1  # This will include related bus and route info