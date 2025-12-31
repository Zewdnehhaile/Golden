from django.db import migrations

def add_missing_columns(apps, schema_editor):
    """Add only the columns that don't exist"""
    with schema_editor.connection.cursor() as cursor:
        # Check what columns exist
        cursor.execute("SHOW COLUMNS FROM core_payment")
        existing_columns = [row[0] for row in cursor.fetchall()]
        
        print("🔍 Checking existing columns...")
        print(f"Existing: {existing_columns}")
        
        # Only add usd_amount if it doesn't exist
        if 'usd_amount' not in existing_columns:
            print("➕ Adding usd_amount column...")
            cursor.execute("""
                ALTER TABLE core_payment 
                ADD COLUMN usd_amount DECIMAL(10,2) NULL
            """)
        else:
            print("✅ usd_amount already exists")
        
        # Only add stripe_transaction_id if it doesn't exist
        if 'stripe_transaction_id' not in existing_columns:
            print("➕ Adding stripe_transaction_id column...")
            cursor.execute("""
                ALTER TABLE core_payment 
                ADD COLUMN stripe_transaction_id BIGINT NULL
            """)
            
            # Try to add foreign key
            try:
                print("🔗 Adding foreign key constraint...")
                cursor.execute("""
                    ALTER TABLE core_payment 
                    ADD CONSTRAINT fk_payment_stripe_transaction 
                    FOREIGN KEY (stripe_transaction_id) 
                    REFERENCES core_stripetransaction(id) 
                    ON DELETE SET NULL
                """)
            except Exception as e:
                print(f"⚠️ Could not add foreign key: {e}")
        else:
            print("✅ stripe_transaction_id already exists")

def noop(apps, schema_editor):
    """Do nothing for reverse migration"""
    pass

class Migration(migrations.Migration):
    dependencies = [
        ('core', '0010_alter_payment_options_and_more'),
    ]

    operations = [
        migrations.RunPython(add_missing_columns, noop),
    ]