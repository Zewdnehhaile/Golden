# In staff_dashboard/utils/ethiopian_calendar.py
from datetime import datetime
import math

class EthiopianCalendar:
    """Utility class for Ethiopian calendar conversions"""
    
    # Month names in Amharic
    MONTH_NAMES = {
        1: 'መስከረም', 2: 'ጥቅምት', 3: 'ኅዳር', 4: 'ታኅሳስ',
        5: 'ጥር', 6: 'የካቲት', 7: 'መጋቢት', 8: 'ሚያዝያ',
        9: 'ግንቦት', 10: 'ሰኔ', 11: 'ሐምሌ', 12: 'ነሐሴ', 13: 'ጳጉሜ'
    }
    
    def get_current_ethiopian_date(self):
        """Get current date in Ethiopian calendar"""
        now = datetime.now()
        eth_date = self.gregorian_to_ethiopian(now.year, now.month, now.day)
        
        # Calculate Ethiopian year display (e.g., 2017/2018)
        eth_year_display = f"{eth_date['year']}/{eth_date['year'] + 1}"
        
        return {
            'year': eth_date['year'],
            'year_display': eth_year_display,
            'month': eth_date['month'],
            'month_name': self.MONTH_NAMES.get(eth_date['month'], str(eth_date['month'])),
            'day': eth_date['day']
        }
    
    def gregorian_to_ethiopian(self, g_year, g_month, g_day):
        """Convert Gregorian date to Ethiopian date"""
        # Offset between Gregorian and Ethiopian calendars
        # Ethiopian year starts on September 11/12 in Gregorian calendar
        
        # Calculate days since epoch
        jdn = self._gregorian_to_jdn(g_year, g_month, g_day)
        
        # Calculate Ethiopian date from JDN
        eth_jdn_offset = 1723856
        n = jdn - eth_jdn_offset
        
        eth_year = math.floor((4 * n + 3) / 1461)
        eth_day_of_year = n - (365 * eth_year + math.floor(eth_year / 4))
        
        if eth_day_of_year < 0:
            eth_year -= 1
            eth_day_of_year = n - (365 * eth_year + math.floor(eth_year / 4))
        
        eth_month = math.floor(eth_day_of_year / 30) + 1
        eth_day = (eth_day_of_year % 30) + 1
        
        # Adjust for Pagume (13th month has 5-6 days)
        if eth_month > 13:
            eth_month = 13
            # Last month has 5 days in non-leap years, 6 in leap years
            leap_year = (eth_year + 1) % 4 == 0
            max_day = 6 if leap_year else 5
            if eth_day > max_day:
                eth_day = max_day
        
        return {
            'year': eth_year,
            'month': eth_month,
            'day': eth_day
        }
    
    def ethiopian_to_gregorian(self, eth_year, eth_month, eth_day):
        """Convert Ethiopian date to Gregorian date"""
        # Calculate JDN for Ethiopian date
        eth_jdn_offset = 1723856
        n = 365 * eth_year + math.floor(eth_year / 4) + (eth_month - 1) * 30 + eth_day - 1
        jdn = n + eth_jdn_offset
        
        # Convert JDN to Gregorian
        return self._jdn_to_gregorian(jdn)
    
    def _gregorian_to_jdn(self, year, month, day):
        """Convert Gregorian date to Julian Day Number"""
        a = math.floor((14 - month) / 12)
        y = year + 4800 - a
        m = month + 12 * a - 3
        
        jdn = day + math.floor((153 * m + 2) / 5) + 365 * y + math.floor(y / 4) - math.floor(y / 100) + math.floor(y / 400) - 32045
        return jdn
    
    def _jdn_to_gregorian(self, jdn):
        """Convert Julian Day Number to Gregorian date"""
        f = jdn + 1401 + math.floor((math.floor((4 * jdn + 274277) / 146097) * 3) / 4) - 38
        e = 4 * f + 3
        g = math.floor((e % 1461) / 4)
        h = 5 * g + 2
        
        day = math.floor((h % 153) / 5) + 1
        month = (math.floor(h / 153) + 2) % 12 + 1
        year = math.floor(e / 1461) - 4716 + math.floor((14 - month) / 12)
        
        return datetime(year, month, day)

# Create a singleton instance
ethiopian_calendar = EthiopianCalendar()