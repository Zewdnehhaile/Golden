from django.db import migrations

def noop(apps, schema_editor):
    pass

class Migration(migrations.Migration):

    dependencies = [
        ('core', '0010_alter_payment_options_and_more'),
    ]

    operations = [
        migrations.RunPython(noop, noop),
    ]