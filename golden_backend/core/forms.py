from django import forms
from django.utils import timezone
from django.core.exceptions import ValidationError
from .models import Schedule

class ScheduleAdminForm(forms.ModelForm):
    class Meta:
        model = Schedule
        fields = ['bus', 'route', 'departure_time', 'arrival_time', 'price', 'available_seats']
        widgets = {
            'departure_time': forms.DateTimeInput(attrs={
                'type': 'datetime-local',
            }),
            'arrival_time': forms.DateTimeInput(attrs={
                'type': 'datetime-local',
            }),
        }
    
    def clean_departure_time(self):
        departure_time = self.cleaned_data.get('departure_time')
        if departure_time and departure_time < timezone.now():
            raise ValidationError("የመነሻ ጊዜ ያለፈ ሊሆን አይችልም! የጉዞ መርሃ ግብር ለወደፊቱ መሆን አለበት።")
        return departure_time
    
    def clean_arrival_time(self):
        arrival_time = self.cleaned_data.get('arrival_time')
        departure_time = self.cleaned_data.get('departure_time')
        
        if arrival_time and arrival_time < timezone.now():
            raise ValidationError("የመድረሻ ጊዜ ያለፈ ሊሆን አይችልም!")
        
        # FIXED: Allow same-day arrivals, only check if arrival is strictly after departure
        if departure_time and arrival_time and arrival_time <= departure_time:
            raise ValidationError("የመድረሻ ጊዜ ከመነሻ ጊዜ በኋላ ሊሆን ይገባል!")
        
        return arrival_time
    
    def clean(self):
        cleaned_data = super().clean()
        
        # Additional validation that requires multiple fields
        departure_time = cleaned_data.get('departure_time')
        arrival_time = cleaned_data.get('arrival_time')
        bus = cleaned_data.get('bus')
        
        if all([departure_time, arrival_time, bus]):
            # Check for bus conflicts (you can move your bus conflict logic here)
            from django.db.models import Q
            from datetime import timedelta
            
            conflicts = Schedule.objects.filter(
                Q(bus=bus) & (
                    Q(departure_time__lt=arrival_time) & 
                    Q(arrival_time__gt=departure_time)
                )
            )
            
            if self.instance and self.instance.pk:
                conflicts = conflicts.exclude(id=self.instance.pk)
            
            if conflicts.exists():
                conflict = conflicts.first()
                raise ValidationError({
                    'bus': f"አውቶቡስ {bus.plate_number} ቀድሞውኑ በተመሳሳይ ጊዜ ተዘጋጅቷል - {conflict.route.departure} → {conflict.route.destination}"
                })
        
        return cleaned_data