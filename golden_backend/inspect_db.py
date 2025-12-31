# inspect_db.py
import os
import django
import sys

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'golden_backend.settings')
django.setup()

from django.db import connection

# Check Payment table columns
with connection.cursor() as cursor:
    cursor.execute("SHOW COLUMNS FROM core_payment")
    columns = cursor.fetchall()
    print("Payment table columns:")
    for col in columns:
        print(f"  {col[0]} - {col[1]}")

print("\n" + "="*50 + "\n")

# Check foreign keys
with connection.cursor() as cursor:
    cursor.execute("""
        SELECT 
            CONSTRAINT_NAME,
            COLUMN_NAME,
            REFERENCED_TABLE_NAME,
            REFERENCED_COLUMN_NAME
        FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
        WHERE TABLE_NAME = 'core_payment'
        AND CONSTRAINT_SCHEMA = DATABASE()
    """)
    fks = cursor.fetchall()
    print("Foreign keys on Payment table:")
    for fk in fks:
        print(f"  {fk[0]}: {fk[1]} -> {fk[2]}.{fk[3]}")