from django import forms
from core.models import Schedule, Bus, Route
from .utils.ethiopian_calendar import ethiopian_calendar
from django.utils import timezone
import datetime

class ScheduleForm(forms.ModelForm):
    # Hidden field to track which calendar system is being used
    calendar_system = forms.ChoiceField(
        choices=[
            ('ethiopian', 'Ethiopian'),
            ('gregorian', 'Gregorian')
        ],
        widget=forms.HiddenInput(),
        initial='ethiopian'
    )
    
    # Ethiopian date fields - NO LONGER REQUIRED
    ethiopian_year = forms.ChoiceField(
        required=False,
        label='ዓመት',
        choices=[
            ('2016/2017', '2016/2017'),
            ('2017/2018', '2017/2018'),
            ('2018/2019', '2018/2019'),
            ('2019/2020', '2019/2020'),
            ('2020/2021', '2020/2021'),
            ('2021/2022', '2021/2022'),
            ('2022/2023', '2022/2023'),
            ('2023/2024', '2023/2024'),
            ('2024/2025', '2024/2025'),
            ('2025/2026', '2025/2026'),
        ],
        initial='2019/2020',
        widget=forms.Select(attrs={'class': 'form-select'})
    )
    
    ethiopian_month = forms.IntegerField(
        required=False,
        label='ወር', 
        min_value=1, 
        max_value=13,
        widget=forms.NumberInput(attrs={
            'class': 'form-input',
            'placeholder': '1-13'
        })
    )
    
    ethiopian_day = forms.IntegerField(
        required=False,
        label='ቀን', 
        min_value=1, 
        max_value=30,
        widget=forms.NumberInput(attrs={
            'class': 'form-input',
            'placeholder': '1-30'
        })
    )
    
    # ETHIOPIAN TIME FIELDS - NO LONGER REQUIRED
    ethiopian_departure_period = forms.ChoiceField(
        required=False,
        label='የመነሻ ጊዜ',
        choices=[
            ('morning', 'ጠዋት'),
            ('afternoon', 'ቀን'),
            ('evening', 'ማታ'),
        ],
        initial='morning',
        widget=forms.RadioSelect()
    )
    
    ethiopian_departure_hour = forms.ChoiceField(
        required=False,
        label='መነሻ ሰዓት',
        choices=[
            ('12', '12:00'),
            ('1', '1:00'),
            ('2', '2:00'),
            ('3', '3:00'),
            ('4', '4:00'),
            ('5', '5:00'),
            ('6', '6:00'),
            ('7', '7:00'),
            ('8', '8:00'),
            ('9', '9:00'),
            ('10', '10:00'),
            ('11', '11:00'),
        ],
        initial='12',
        widget=forms.Select(attrs={'class': 'form-select'})
    )
    
    ethiopian_arrival_period = forms.ChoiceField(
        required=False,
        label='የመድረሻ ጊዜ',
        choices=[
            ('morning', 'ጠዋት'),
            ('afternoon', 'ቀን'),
            ('evening', 'ማታ'),
        ],
        initial='afternoon',
        widget=forms.RadioSelect()
    )
    
    ethiopian_arrival_hour = forms.ChoiceField(
        required=False,
        label='መድረሻ ሰዓት',
        choices=[
            ('12', '12:00'),
            ('1', '1:00'),
            ('2', '2:00'),
            ('3', '3:00'),
            ('4', '4:00'),
            ('5', '5:00'),
            ('6', '6:00'),
            ('7', '7:00'),
            ('8', '8:00'),
            ('9', '9:00'),
            ('10', '10:00'),
            ('11', '11:00'),
        ],
        initial='8',
        widget=forms.Select(attrs={'class': 'form-select'})
    )
    
    ethiopian_departure_minute = forms.IntegerField(
        required=False,
        label='ደቂቃ',
        min_value=0, 
        max_value=59,
        initial=0,
        widget=forms.NumberInput(attrs={
            'class': 'form-input',
            'placeholder': '00'
        })
    )
    
    ethiopian_arrival_minute = forms.IntegerField(
        required=False,
        label='ደቂቃ',
        min_value=0, 
        max_value=59,
        initial=0,
        widget=forms.NumberInput(attrs={
            'class': 'form-input',
            'placeholder': '00'
        })
    )
    
    # GREGORIAN CALENDAR FIELDS - NEW
    gregorian_year = forms.ChoiceField(
        required=False,
        label='Year',
        choices=[(str(year), str(year)) for year in range(2020, 2030)],
        widget=forms.Select(attrs={'class': 'form-select'})
    )
    
    gregorian_month = forms.ChoiceField(
        required=False,
        label='Month',
        choices=[
            ('1', 'January'),
            ('2', 'February'),
            ('3', 'March'),
            ('4', 'April'),
            ('5', 'May'),
            ('6', 'June'),
            ('7', 'July'),
            ('8', 'August'),
            ('9', 'September'),
            ('10', 'October'),
            ('11', 'November'),
            ('12', 'December'),
        ],
        widget=forms.Select(attrs={'class': 'form-select'})
    )
    
    gregorian_day = forms.ChoiceField(
        required=False,
        label='Day',
        choices=[(str(day), str(day)) for day in range(1, 32)],
        widget=forms.Select(attrs={'class': 'form-select'})
    )
    
    gregorian_departure_hour = forms.ChoiceField(
        required=False,
        label='Departure Hour',
        choices=[(str(hour).zfill(2), f'{hour:02d}:00') for hour in range(24)],
        initial='06',
        widget=forms.Select(attrs={'class': 'form-select'})
    )
    
    gregorian_departure_minute = forms.ChoiceField(
        required=False,
        label='Departure Minute',
        choices=[
            ('00', '00'),
            ('15', '15'),
            ('30', '30'),
            ('45', '45'),
        ],
        initial='00',
        widget=forms.Select(attrs={'class': 'form-select'})
    )
    
    gregorian_arrival_hour = forms.ChoiceField(
        required=False,
        label='Arrival Hour',
        choices=[(str(hour).zfill(2), f'{hour:02d}:00') for hour in range(24)],
        initial='20',
        widget=forms.Select(attrs={'class': 'form-select'})
    )
    
    gregorian_arrival_minute = forms.ChoiceField(
        required=False,
        label='Arrival Minute',
        choices=[
            ('00', '00'),
            ('15', '15'),
            ('30', '30'),
            ('45', '45'),
        ],
        initial='00',
        widget=forms.Select(attrs={'class': 'form-select'})
    )
    
    # Publish option
    publish_immediately = forms.BooleanField(
        required=False,
        label='Publish immediately'
    )
    
    class Meta:
        model = Schedule
        fields = ['bus', 'route', 'departure_time', 'arrival_time', 'price']
        widgets = {
            'bus': forms.Select(attrs={'class': 'form-select'}),
            'route': forms.Select(attrs={'class': 'form-select'}),
            'departure_time': forms.HiddenInput(),
            'arrival_time': forms.HiddenInput(),
            'price': forms.NumberInput(attrs={
                'class': 'form-input',
                'step': '0.01',
                'min': '0',
                'placeholder': '0.00'
            }),
        }
    
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # Hide the Gregorian datetime fields
        self.fields['departure_time'].required = False
        self.fields['arrival_time'].required = False
        
        # Set current Ethiopian date as default for Ethiopian calendar
        now = timezone.now()
        try:
            eth_date = ethiopian_calendar.gregorian_to_ethiopian(now.year, now.month, now.day)
            self.fields['ethiopian_month'].initial = eth_date['month']
            self.fields['ethiopian_day'].initial = eth_date['day']
            
            # Set year based on current Ethiopian year
            current_eth_year = f"{eth_date['year']}/{eth_date['year'] + 1}"
            if current_eth_year in dict(self.fields['ethiopian_year'].choices):
                self.fields['ethiopian_year'].initial = current_eth_year
        except:
            pass
        
        # Set current Gregorian date as default for Gregorian calendar
        self.fields['gregorian_year'].initial = str(now.year)
        self.fields['gregorian_month'].initial = str(now.month)
        self.fields['gregorian_day'].initial = str(now.day)
    
    def clean(self):
        print("=== DEBUG FORM CLEAN START ===")
        cleaned_data = super().clean()
        print(f"Form data after super().clean(): {cleaned_data}")
        
        # Print all POST data
        print(f"All POST data: {dict(self.data)}")
        
        calendar_system = cleaned_data.get('calendar_system', 'ethiopian')
        print(f"Calendar system detected: {calendar_system}")
        
        if calendar_system == 'ethiopian':
            print("Processing Ethiopian calendar...")
            return self._clean_ethiopian_calendar(cleaned_data)
        elif calendar_system == 'gregorian':
            print("Processing Gregorian calendar...")
            print(f"Gregorian fields: year={cleaned_data.get('gregorian_year')}, "
                  f"month={cleaned_data.get('gregorian_month')}, "
                  f"day={cleaned_data.get('gregorian_day')}, "
                  f"dep_hour={cleaned_data.get('gregorian_departure_hour')}, "
                  f"arr_hour={cleaned_data.get('gregorian_arrival_hour')}")
            return self._clean_gregorian_calendar(cleaned_data)
        else:
            raise forms.ValidationError("Please select a calendar system.")
    
    def _clean_ethiopian_calendar(self, cleaned_data):
        """Clean and validate Ethiopian calendar data"""
        print("=== DEBUG ETHIOPIAN CLEAN START ===")
        
        # Validate Ethiopian date fields
        eth_year = cleaned_data.get('ethiopian_year')
        eth_month = cleaned_data.get('ethiopian_month')
        eth_day = cleaned_data.get('ethiopian_day')
        
        # Time fields
        eth_departure_period = cleaned_data.get('ethiopian_departure_period')
        eth_departure_hour = cleaned_data.get('ethiopian_departure_hour')
        eth_departure_minute = cleaned_data.get('ethiopian_departure_minute')
        
        eth_arrival_period = cleaned_data.get('ethiopian_arrival_period')
        eth_arrival_hour = cleaned_data.get('ethiopian_arrival_hour')
        eth_arrival_minute = cleaned_data.get('ethiopian_arrival_minute')
        
        print(f"DEBUG Ethiopian fields: year={eth_year}, month={eth_month}, day={eth_day}")
        print(f"DEBUG Departure: period={eth_departure_period}, hour={eth_departure_hour}, minute={eth_departure_minute}")
        print(f"DEBUG Arrival: period={eth_arrival_period}, hour={eth_arrival_hour}, minute={eth_arrival_minute}")
        
        # Check if Ethiopian fields are provided
        required_eth_fields = {
            'ethiopian_year': 'ዓመት',
            'ethiopian_month': 'ወር',
            'ethiopian_day': 'ቀን',
            'ethiopian_departure_period': 'የመነሻ ጊዜ',
            'ethiopian_departure_hour': 'መነሻ ሰዓት',
            'ethiopian_departure_minute': 'መነሻ ደቂቃ',
            'ethiopian_arrival_period': 'የመድረሻ ጊዜ',
            'ethiopian_arrival_hour': 'መድረሻ ሰዓት',
            'ethiopian_arrival_minute': 'መድረሻ ደቂቃ',
        }
        
        missing_fields = []
        for field, label in required_eth_fields.items():
            value = cleaned_data.get(field)
            print(f"DEBUG Checking field {field}: value={value}")
            if value is None or value == '':
                missing_fields.append(label)
        
        if missing_fields:
            print(f"DEBUG Missing Ethiopian fields: {missing_fields}")
            raise forms.ValidationError(
                f"የኢትዮጵያ ቀን መቁጠሪያ መስኮች አስፈላጊ ናቸው: {', '.join(missing_fields)}"
            )
        
        # Convert Ethiopian to Gregorian and create datetime objects
        try:
            # Extract year from "2018/2019" format
            if isinstance(eth_year, str) and '/' in eth_year:
                eth_year_int = int(eth_year.split('/')[0])
            else:
                eth_year_int = int(eth_year)
            
            print(f"DEBUG Converted Ethiopian year: {eth_year_int}")
            
            # Validate Ethiopian date
            if eth_month == 13:  # Pagume
                leap_year = (eth_year_int + 1) % 4 == 0
                max_day = 6 if leap_year else 5
                if eth_day > max_day:
                    raise forms.ValidationError(
                        f"ለጳጉሜ (ወር 13)፣ ቀን መሆን ይገባል 1-{max_day}. እርስዎ ያስገቡት፡ {eth_day}"
                    )
            elif eth_day > 30:
                raise forms.ValidationError(
                    f"ለወር {eth_month}፣ ቀን መሆን ይገባል 1-30. እርስዎ ያስገቡት፡ {eth_day}"
                )
            
            # Validate minutes
            if not (0 <= eth_departure_minute <= 59):
                raise forms.ValidationError(
                    f"የመነሻ ደቂቃ መሆን ይገባል 0-59. እርስዎ ያስገቡት፡ {eth_departure_minute}"
                )
            
            if not (0 <= eth_arrival_minute <= 59):
                raise forms.ValidationError(
                    f"የመድረሻ ደቂቃ መሆን ይገባል 0-59. እርስዎ ያስገቡት፡ {eth_arrival_minute}"
                )
            
            # FIXED: Convert Ethiopian time to international time
            def ethiopian_to_international(eth_hour_str, period):
                eth_hour = int(eth_hour_str)
                print(f"DEBUG Converting Ethiopian hour {eth_hour} ({period}) to international...")
                
                if period == 'morning':  # ጠዋት (6:00 AM to 5:00 PM)
                    if eth_hour == 12:
                        result = 6  # 6:00 AM
                    elif 1 <= eth_hour <= 5:
                        result = eth_hour + 6  # 7:00 AM to 11:00 AM
                    else:  # 6-11
                        result = eth_hour + 6  # 12:00 PM to 5:00 PM
                
                elif period == 'afternoon':  # ቀን (6:00 PM to 5:00 AM next day)
                    if eth_hour == 12:
                        result = 18  # 6:00 PM
                    elif 1 <= eth_hour <= 5:
                        result = eth_hour + 18  # 7:00 PM to 11:00 PM
                    else:  # 6-11
                        result = eth_hour + 6  # 12:00 AM to 5:00 AM next day
                
                else:  # 'evening' ማታ (6:00 PM to 5:00 AM next day)
                    if eth_hour == 12:
                        result = 18  # 6:00 PM
                    elif 1 <= eth_hour <= 5:
                        result = eth_hour + 18  # 7:00 PM to 11:00 PM
                    else:  # 6-11
                        result = eth_hour + 6  # 12:00 AM to 5:00 AM next day
                
                print(f"DEBUG Converted {eth_hour} ({period}) -> {result}:00")
                return result
            
            # Convert times
            int_departure_hour = ethiopian_to_international(eth_departure_hour, eth_departure_period)
            int_arrival_hour = ethiopian_to_international(eth_arrival_hour, eth_arrival_period)
            
            print(f"DEBUG Converted hours - departure: {int_departure_hour}, arrival: {int_arrival_hour}")
            
            # Convert Ethiopian to Gregorian date
            print(f"DEBUG Converting Ethiopian date to Gregorian: {eth_year_int}-{eth_month}-{eth_day}")
            gregorian_date = ethiopian_calendar.ethiopian_to_gregorian(
                eth_year_int, eth_month, eth_day
            )
            print(f"DEBUG Converted to Gregorian: {gregorian_date}")
            
            # Create departure and arrival times
            departure_time = datetime.datetime(
                gregorian_date.year, gregorian_date.month, gregorian_date.day,
                int_departure_hour, eth_departure_minute
            )
            
            arrival_time = datetime.datetime(
                gregorian_date.year, gregorian_date.month, gregorian_date.day,
                int_arrival_hour, eth_arrival_minute
            )
            
            print(f"DEBUG Created times - departure: {departure_time}, arrival: {arrival_time}")
            
            # Adjust for next day if needed
            if arrival_time <= departure_time:
                arrival_time += datetime.timedelta(days=1)
                print(f"DEBUG Adjusted arrival to next day: {arrival_time}")
            
            # Make timezone aware
            departure_time = timezone.make_aware(departure_time)
            arrival_time = timezone.make_aware(arrival_time)
            
            # Validate arrival after departure
            if arrival_time <= departure_time:
                period_names = {
                    'morning': 'ጠዋት',
                    'afternoon': 'ቀን', 
                    'evening': 'ማታ'
                }
                
                departure_period_display = period_names.get(eth_departure_period, '')
                arrival_period_display = period_names.get(eth_arrival_period, '')
                
                raise forms.ValidationError(
                    f"የመድረሻ ጊዜ ({eth_arrival_hour}:{eth_arrival_minute:02d} {arrival_period_display}) "
                    f"ከመነሻ ጊዜ ({eth_departure_hour}:{eth_departure_minute:02d} {departure_period_display}) በኋላ መሆን አለበት።"
                )
            
            cleaned_data['departure_time'] = departure_time
            cleaned_data['arrival_time'] = arrival_time
            
            # Store display times
            period_names = {
                'morning': 'ጠዋት',
                'afternoon': 'ቀን',
                'evening': 'ማታ'
            }
            
            cleaned_data['ethiopian_departure_display'] = (
                f"{eth_departure_hour}:{eth_departure_minute:02d} "
                f"{period_names.get(eth_departure_period, '')}"
            )
            cleaned_data['ethiopian_arrival_display'] = (
                f"{eth_arrival_hour}:{eth_arrival_minute:02d} "
                f"{period_names.get(eth_arrival_period, '')}"
            )
            
            print(f"DEBUG Successfully created Ethiopian schedule")
            print(f"DEBUG departure_time: {departure_time}")
            print(f"DEBUG arrival_time: {arrival_time}")
            
        except Exception as e:
            print(f"DEBUG ERROR in Ethiopian processing: {str(e)}")
            import traceback
            traceback.print_exc()
            raise forms.ValidationError(f"የኢትዮጵያ ቀን ስህተት: {str(e)}")
        
        return cleaned_data
    
    def _clean_gregorian_calendar(self, cleaned_data):
        """Clean and validate Gregorian calendar data"""
        # Validate Gregorian date fields
        greg_year = cleaned_data.get('gregorian_year')
        greg_month = cleaned_data.get('gregorian_month')
        greg_day = cleaned_data.get('gregorian_day')
        
        greg_departure_hour = cleaned_data.get('gregorian_departure_hour')
        greg_departure_minute = cleaned_data.get('gregorian_departure_minute')
        greg_arrival_hour = cleaned_data.get('gregorian_arrival_hour')
        greg_arrival_minute = cleaned_data.get('gregorian_arrival_minute')
        
        print(f"DEBUG Gregorian fields: year={greg_year}, month={greg_month}, day={greg_day}")
        print(f"DEBUG Departure: hour={greg_departure_hour}, minute={greg_departure_minute}")
        print(f"DEBUG Arrival: hour={greg_arrival_hour}, minute={greg_arrival_minute}")
        
        # Check if Gregorian fields are provided
        required_greg_fields = {
            'gregorian_year': 'Year',
            'gregorian_month': 'Month',
            'gregorian_day': 'Day',
            'gregorian_departure_hour': 'Departure Hour',
            'gregorian_departure_minute': 'Departure Minute',
            'gregorian_arrival_hour': 'Arrival Hour',
            'gregorian_arrival_minute': 'Arrival Minute',
        }
        
        missing_fields = []
        for field, label in required_greg_fields.items():
            value = cleaned_data.get(field)
            if not value:
                missing_fields.append(label)
            elif field in ['gregorian_departure_hour', 'gregorian_arrival_hour']:
                # Ensure hour is in the correct format
                cleaned_data[field] = str(value).zfill(2)
        
        if missing_fields:
            error_msg = f"Gregorian calendar fields are required: {', '.join(missing_fields)}"
            print(f"DEBUG: {error_msg}")
            raise forms.ValidationError(error_msg)
        
        try:
            # Create Gregorian date
            year = int(greg_year)
            month = int(greg_month)
            day = int(greg_day)
            
            # Validate date
            try:
                datetime.datetime(year, month, day)
            except ValueError:
                error_msg = f"Invalid date: {year}-{month}-{day}"
                print(f"DEBUG: {error_msg}")
                raise forms.ValidationError(error_msg)
            
            # Validate day for month
            if month == 2:  # February
                is_leap = (year % 4 == 0 and year % 100 != 0) or (year % 400 == 0)
                max_day = 29 if is_leap else 28
                if day > max_day:
                    error_msg = f"February {year} has only {max_day} days. You entered: {day}"
                    print(f"DEBUG: {error_msg}")
                    raise forms.ValidationError(error_msg)
            elif month in [4, 6, 9, 11] and day > 30:
                error_msg = f"Month {month} has only 30 days. You entered: {day}"
                print(f"DEBUG: {error_msg}")
                raise forms.ValidationError(error_msg)
            
            # Ensure hours are in proper format
            departure_hour = int(str(greg_departure_hour).zfill(2))
            arrival_hour = int(str(greg_arrival_hour).zfill(2))
            departure_minute = int(greg_departure_minute)
            arrival_minute = int(greg_arrival_minute)
            
            # Validate hours
            if not (0 <= departure_hour <= 23):
                error_msg = f"Departure hour must be 0-23. Got: {departure_hour}"
                print(f"DEBUG: {error_msg}")
                raise forms.ValidationError(error_msg)
            if not (0 <= arrival_hour <= 23):
                error_msg = f"Arrival hour must be 0-23. Got: {arrival_hour}"
                print(f"DEBUG: {error_msg}")
                raise forms.ValidationError(error_msg)
            
            # Validate minutes
            if not (0 <= departure_minute <= 59):
                error_msg = f"Departure minute must be 0-59. Got: {departure_minute}"
                print(f"DEBUG: {error_msg}")
                raise forms.ValidationError(error_msg)
            if not (0 <= arrival_minute <= 59):
                error_msg = f"Arrival minute must be 0-59. Got: {arrival_minute}"
                print(f"DEBUG: {error_msg}")
                raise forms.ValidationError(error_msg)
            
            print(f"DEBUG: Creating datetime with year={year}, month={month}, day={day}")
            print(f"DEBUG: Departure - hour={departure_hour}, minute={departure_minute}")
            print(f"DEBUG: Arrival - hour={arrival_hour}, minute={arrival_minute}")
            
            # Create datetime objects
            departure_time = datetime.datetime(
                year, month, day,
                departure_hour, departure_minute
            )
            
            arrival_time = datetime.datetime(
                year, month, day,
                arrival_hour, arrival_minute
            )
            
            print(f"DEBUG: Raw departure_time: {departure_time}")
            print(f"DEBUG: Raw arrival_time: {arrival_time}")
            
            # Adjust for next day if needed
            if arrival_time <= departure_time:
                arrival_time += datetime.timedelta(days=1)
                print(f"DEBUG: Adjusted arrival_time (next day): {arrival_time}")
            
            # Make timezone aware
            departure_time = timezone.make_aware(departure_time)
            arrival_time = timezone.make_aware(arrival_time)
            
            # Validate arrival after departure
            if arrival_time <= departure_time:
                error_msg = (
                    f"Arrival time ({arrival_hour:02d}:{arrival_minute:02d}) "
                    f"must be after departure time ({departure_hour:02d}:{departure_minute:02d})."
                )
                print(f"DEBUG: {error_msg}")
                raise forms.ValidationError(error_msg)
            
            cleaned_data['departure_time'] = departure_time
            cleaned_data['arrival_time'] = arrival_time
            
            print(f"DEBUG: Successfully created departure_time: {departure_time}")
            print(f"DEBUG: Successfully created arrival_time: {arrival_time}")
            
        except Exception as e:
            print(f"DEBUG: Gregorian validation error: {str(e)}")
            import traceback
            traceback.print_exc()
            raise forms.ValidationError(f"Gregorian date error: {str(e)}")
        
        return cleaned_data
    
    def save(self, commit=True):
        """Save the schedule with appropriate times"""
        instance = super().save(commit=False)
        
        # Set times from cleaned_data
        if 'departure_time' in self.cleaned_data:
            instance.departure_time = self.cleaned_data['departure_time']
        
        if 'arrival_time' in self.cleaned_data:
            instance.arrival_time = self.cleaned_data['arrival_time']
        
        # Set available seats from bus capacity
        if instance.bus:
            instance.available_seats = instance.bus.capacity
        
        # Set published status
        if self.cleaned_data.get('publish_immediately'):
            instance.is_published = True
        
        if commit:
            instance.save()
        
        return instance
    
# Manual Schedule Refund Form   
from core.models import Schedule, RefundRequest
from django.utils import timezone

class ManualScheduleRefundForm(forms.Form):
    schedule = forms.ModelChoiceField(
        queryset=Schedule.objects.filter(
            departure_time__gte=timezone.now()
        ).select_related('route', 'bus'),
        widget=forms.Select(attrs={'class': 'form-select'}),
        label="Select Schedule to Cancel"
    )
    reason = forms.ChoiceField(
        choices=[
            ('company_cancelled', 'Company Cancelled Schedule'),
            ('holiday', 'Holiday Period'),
        ],
        widget=forms.Select(attrs={'class': 'form-select'}),
        label="Cancellation Reason"
    )
    notes = forms.CharField(
        required=False,
        widget=forms.Textarea(attrs={'class': 'form-textarea', 'rows': 3, 'placeholder': 'Add cancellation notes (optional)...'}),
        label="Cancellation Notes"
    )
    refund_non_refundable = forms.BooleanField(
        required=False,
        initial=False,
        label="Also refund non-refundable tickets?",
        help_text="Check to include non-refundable tickets in the refund (normally not refundable)"
    )

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # Format schedule choices with date and time
        self.fields['schedule'].label_from_instance = self.format_schedule
    
    def format_schedule(self, obj):
        """Format schedule display with ID, route, date, time, and bus"""
        date_str = obj.departure_time.strftime("%b %d, %Y %I:%M %p")
        return f"#{obj.id} - {obj.route.departure} to {obj.route.destination} - {date_str} - {obj.bus.plate_number}"

def clean_schedule(self):
    schedule = self.cleaned_data.get('schedule')
    if schedule:
        # Get all tickets for this schedule
        tickets = schedule.ticket_set.all()
        
        if tickets.count() == 0:
            raise forms.ValidationError("This schedule has no tickets to refund.")
            
        # Count tickets that already have refunds
        refunded_tickets = RefundRequest.objects.filter(ticket__in=tickets).count()
        
        # Only block if ALL tickets already have refunds
        if refunded_tickets >= tickets.count():
            raise forms.ValidationError(
                f"All tickets on this schedule already have refunds. "
                f"No tickets left to process."
            )
        return schedule