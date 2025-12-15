"""
Ethiopian Calendar Utility for GoldenBus
Provides conversion between Gregorian and Ethiopian calendars
"""

from datetime import datetime, timedelta
from django.utils import timezone

class EthiopianCalendar:
    """
    Ethiopian calendar utility class
    Handles conversion between Gregorian and Ethiopian calendars
    """
    
    # Ethiopian months in Amharic and English
    ETHIOPIAN_MONTHS = [
        {'number': 1, 'amharic': 'መስከረም', 'english': 'Meskerem'},
        {'number': 2, 'amharic': 'ጥቅምት', 'english': 'Tikimit'},
        {'number': 3, 'amharic': 'ኅዳር', 'english': 'Hidar'},
        {'number': 4, 'amharic': 'ታኅሣሥ', 'english': 'Tahsas'},
        {'number': 5, 'amharic': 'ጥር', 'english': 'Tir'},
        {'number': 6, 'amharic': 'የካቲት', 'english': 'Yekatit'},
        {'number': 7, 'amharic': 'መጋቢት', 'english': 'Megabit'},
        {'number': 8, 'amharic': 'ሚያዝያ', 'english': 'Miazia'},
        {'number': 9, 'amharic': 'ግንቦት', 'english': 'Ginbot'},
        {'number': 10, 'amharic': 'ሰኔ', 'english': 'Sene'},
        {'number': 11, 'amharic': 'ሐምሌ', 'english': 'Hamle'},
        {'number': 12, 'amharic': 'ነሐሴ', 'english': 'Nehase'},
        {'number': 13, 'amharic': 'ጳጉሜ', 'english': 'Pagume'},
    ]
    
    def gregorian_to_ethiopian(self, gregorian_date):
        """
        Convert Gregorian date to Ethiopian date
        """
        if isinstance(gregorian_date, datetime):
            gregorian_date = gregorian_date.date()
        
        # Ethiopian calendar starts 7-8 years behind Gregorian
        ethiopian_year = gregorian_date.year - 8
        if gregorian_date.month < 9 or (gregorian_date.month == 9 and gregorian_date.day < 11):
            ethiopian_year -= 1
        
        # Calculate day of year in Ethiopian calendar
        day_of_year = gregorian_date.timetuple().tm_yday
        ethiopian_day_of_year = (day_of_year + 112) % 365
        
        ethiopian_month = (ethiopian_day_of_year // 30) + 1
        ethiopian_day = (ethiopian_day_of_year % 30) + 1
        
        if ethiopian_month > 13:
            ethiopian_month = 13
            ethiopian_day = ethiopian_day_of_year - 360
        
        month_info = self.ETHIOPIAN_MONTHS[ethiopian_month - 1]
        
        return {
            'year': ethiopian_year,
            'month': ethiopian_month,
            'day': ethiopian_day,
            'month_name': month_info['english'],
            'month_name_amharic': month_info['amharic'],
            'full_date': f"{ethiopian_day} {month_info['english']} {ethiopian_year}",
            'full_date_amharic': f"{ethiopian_day} {month_info['amharic']} {ethiopian_year}"
        }
    
    def get_ethiopian_date(self, gregorian_date=None):
        """
        Get current Ethiopian date or convert given Gregorian date
        """
        if gregorian_date is None:
            gregorian_date = timezone.now().date()
        
        return self.gregorian_to_ethiopian(gregorian_date)
    
    def get_ethiopian_time(self, datetime_obj):
        """
        Convert Western time to Ethiopian time format with Amharic
        """
        hour = datetime_obj.hour
        minute = datetime_obj.minute
        
        # Ethiopian time conversion: 6:00 AM Western = 12:00 ቀን
        eth_hour = (hour + 18) % 12
        if eth_hour == 0:
            eth_hour = 12
            
        # Determine day period in Amharic
        if 6 <= hour < 18:  # 6:00 AM - 5:59 PM Western
            period = "ቀን"
        else:  # 6:00 PM - 5:59 AM Western  
            period = "ሌሊት"
            
        return f"{eth_hour}:{minute:02d} {period}"
    
    def get_full_ethiopian_datetime(self, datetime_obj):
        """
        Get complete Ethiopian date and time
        """
        eth_date = self.get_ethiopian_date(datetime_obj.date())
        eth_time = self.get_ethiopian_time(datetime_obj)
        
        return {
            'date': f"{eth_date['day']} {eth_date['month_name_amharic']} {eth_date['year']}",
            'time': eth_time,
            'full_datetime': f"{eth_date['day']} {eth_date['month_name_amharic']} {eth_date['year']} {eth_time}"
        }

# Create singleton instance
ethiopian_calendar = EthiopianCalendar()