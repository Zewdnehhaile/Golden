from django.db import migrations, models
import django.db.models.deletion

class Migration(migrations.Migration):

    dependencies = [
        ('core', '0011_fix_payment_columns'),
    ]

    operations = [
        # Only add stripe_transaction field
        # usd_amount already exists
        migrations.AddField(
            model_name='payment',
            name='stripe_transaction',
            field=models.BigIntegerField(blank=True, null=True),
        ),
    ]