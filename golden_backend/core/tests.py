import os
from datetime import timedelta
from io import StringIO
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient

from core.models import Bus, FraudAttempt, Route, Schedule, Ticket

User = get_user_model()


class RecoverSuperAdminCommandTests(TestCase):
    def test_creates_superadmin_when_missing(self):
        out = StringIO()
        with patch.dict(os.environ, {'SUPERADMIN_RECOVERY_PASSWORD': 'GoldenBus!StrongPass99'}):
            call_command('recover_superadmin', '--noinput', stdout=out)

        users = User.objects.filter(email__iexact='nehzewdd@gmail.com')
        self.assertEqual(users.count(), 1)
        admin_user = users.first()
        self.assertTrue(admin_user.is_active)
        self.assertTrue(admin_user.is_staff)
        self.assertTrue(admin_user.is_superuser)
        self.assertEqual(admin_user.user_type, 'admin')
        self.assertTrue(admin_user.check_password('GoldenBus!StrongPass99'))

    def test_recovers_existing_superadmin_without_duplicate_and_preserves_relations(self):
        existing = User.objects.create_user(
            username='zewdneh_super',
            email='NehZewdd@gmail.com',
            password='OldPassword!123',
            user_type='staff',
            is_staff=False,
            is_superuser=False,
            is_active=False,
        )
        old_token = Token.objects.create(user=existing)
        bus = Bus.objects.create(plate_number='AA-1001', bus_type='VIP', capacity=45)
        route = Route.objects.create(departure='Addis Ababa', destination='Bahir Dar', distance_km=560)
        schedule = Schedule.objects.create(
            bus=bus,
            route=route,
            departure_time=timezone.now() + timedelta(days=1),
            arrival_time=timezone.now() + timedelta(days=1, hours=8),
            price=1200,
            available_seats=45,
            is_published=True,
        )
        ticket = Ticket.objects.create(customer=existing, schedule=schedule, seat_number='A1')

        out = StringIO()
        with patch.dict(os.environ, {'SUPERADMIN_RECOVERY_PASSWORD': 'NewRecovered!Pass2026'}):
            call_command('recover_superadmin', '--noinput', stdout=out)

        self.assertEqual(User.objects.filter(email__iexact='nehzewdd@gmail.com').count(), 1)
        recovered = User.objects.get(pk=existing.pk)
        self.assertEqual(recovered.username, 'zewdneh_super')
        self.assertTrue(recovered.is_active)
        self.assertTrue(recovered.is_staff)
        self.assertTrue(recovered.is_superuser)
        self.assertEqual(recovered.user_type, 'admin')
        self.assertTrue(recovered.check_password('NewRecovered!Pass2026'))
        self.assertFalse(Token.objects.filter(key=old_token.key).exists())
        self.assertEqual(Ticket.objects.get(pk=ticket.pk).customer_id, existing.pk)


class AuthAndRbacTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.password = 'GoldenTest!Pass123'
        self.superadmin = User.objects.create_superuser(
            username='superadmin',
            email='nehzewdd@gmail.com',
            password=self.password,
            user_type='admin',
        )
        self.admin_user = User.objects.create_user(
            username='adminuser',
            email='admin@goldenbus.et',
            password=self.password,
            user_type='admin',
            is_staff=True,
            is_active=True,
        )
        self.staff_user = User.objects.create_user(
            username='staffuser',
            email='staff@goldenbus.et',
            password=self.password,
            user_type='staff',
            is_staff=True,
            is_active=True,
        )
        self.customer_user = User.objects.create_user(
            username='custuser',
            email='customer@goldenbus.et',
            password=self.password,
            user_type='customer',
            is_active=True,
        )

    def _token_for(self, user):
        token, _ = Token.objects.get_or_create(user=user)
        return token.key

    def test_login_logout_auth_me_and_token_revocation(self):
        res = self.client.post(
            '/api/customer_login/',
            {'email': 'NEHZEWDD@GMAIL.COM', 'password': self.password},
            format='json',
        )
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(data['success'])
        self.assertTrue(data['user']['is_superuser'])
        self.assertTrue(data['user']['permissions']['can_access_admin_panel'])
        token = data['token']

        self.client.credentials(HTTP_AUTHORIZATION=f'Token {token}')
        me_res = self.client.get('/api/auth/me/')
        self.assertEqual(me_res.status_code, 200)
        self.assertEqual(me_res.json()['user']['email'], 'nehzewdd@gmail.com')

        logout_res = self.client.post('/api/auth/logout/')
        self.assertEqual(logout_res.status_code, 200)
        self.assertFalse(Token.objects.filter(key=token).exists())

        me_after = self.client.get('/api/auth/me/')
        self.assertEqual(me_after.status_code, 401)

    def test_deactivated_user_rejected_on_login_and_api(self):
        token = self._token_for(self.staff_user)
        self.staff_user.is_active = False
        self.staff_user.save()

        login_res = self.client.post(
            '/api/customer_login/',
            {'email': self.staff_user.email, 'password': self.password},
            format='json',
        )
        self.assertEqual(login_res.status_code, 403)
        self.assertIn('deactivated', login_res.json()['message'].lower())

        self.client.credentials(HTTP_AUTHORIZATION=f'Token {token}')
        self.assertIn(self.client.get('/api/staff/overview/').status_code, (401, 403))

    def test_change_password_rotates_token(self):
        token = self._token_for(self.staff_user)
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {token}')

        res = self.client.post(
            '/api/auth/change-password/',
            {'current_password': self.password, 'new_password': 'Updated!StaffPass789'},
            format='json',
        )
        self.assertEqual(res.status_code, 200)
        new_token = res.json()['token']
        self.assertNotEqual(token, new_token)
        self.assertFalse(Token.objects.filter(key=token).exists())

        self.client.credentials(HTTP_AUTHORIZATION=f'Token {new_token}')
        self.assertEqual(self.client.get('/api/auth/me/').status_code, 200)

    def test_rbac_boundaries_for_customer_staff_admin_and_superadmin(self):
        # Customer blocked from staff and admin endpoints
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self._token_for(self.customer_user)}')
        self.assertEqual(self.client.get('/api/staff/overview/').status_code, 403)
        self.assertEqual(self.client.get('/api/admin/staff/').status_code, 403)
        self.assertEqual(self.client.get('/api/admin/pending-appeals/').status_code, 403)

        # Staff allowed on staff endpoints, blocked from admin endpoints
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self._token_for(self.staff_user)}')
        self.assertEqual(self.client.get('/api/staff/overview/').status_code, 200)
        self.assertEqual(self.client.get('/api/admin/staff/').status_code, 403)
        self.assertEqual(self.client.get('/api/admin/pending-appeals/').status_code, 403)

        # Regular admin can create staff, cannot create admin/superuser or touch superuser
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self._token_for(self.admin_user)}')
        create_staff_res = self.client.post(
            '/api/admin/staff/',
            {
                'username': 'newstaff1',
                'email': 'newstaff1@goldenbus.et',
                'password': 'Staff!Password2026',
                'user_type': 'staff',
                'first_name': 'Abebe',
                'last_name': 'Kebede',
            },
            format='json',
        )
        self.assertEqual(create_staff_res.status_code, 201)
        created_staff_id = create_staff_res.json()['user']['id']

        escalate_res = self.client.post(
            '/api/admin/staff/',
            {
                'username': 'badadmin',
                'email': 'badadmin@goldenbus.et',
                'password': 'Staff!Password2026',
                'user_type': 'admin',
            },
            format='json',
        )
        self.assertEqual(escalate_res.status_code, 403)

        touch_super_res = self.client.patch(
            f'/api/admin/staff/{self.superadmin.id}/',
            {'is_active': False},
            format='json',
        )
        self.assertEqual(touch_super_res.status_code, 403)

        # Superadmin can create admin and deactivate staff (which revokes staff token)
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self._token_for(self.superadmin)}')
        create_admin_res = self.client.post(
            '/api/admin/staff/',
            {
                'username': 'newadmin1',
                'email': 'newadmin1@goldenbus.et',
                'password': 'Admin!Password2026',
                'user_type': 'admin',
            },
            format='json',
        )
        self.assertEqual(create_admin_res.status_code, 201)

        new_staff_obj = User.objects.get(pk=created_staff_id)
        staff_token = self._token_for(new_staff_obj)
        deact_res = self.client.patch(
            f'/api/admin/staff/{created_staff_id}/',
            {'is_active': False},
            format='json',
        )
        self.assertEqual(deact_res.status_code, 200)
        self.assertFalse(Token.objects.filter(key=staff_token).exists())

    def test_admin_appeal_review_and_staff_operations(self):
        fraud = FraudAttempt.objects.create(
            user=self.customer_user,
            fraud_type='name_mismatch',
            description='Test mismatch',
            is_blocked=True,
            requires_review=True,
            review_status='pending',
            appeal_status='pending_review',
            appeal_text='Please unblock my account.',
        )
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self._token_for(self.superadmin)}')
        appeals_res = self.client.get('/api/admin/pending-appeals/')
        self.assertEqual(appeals_res.status_code, 200)
        self.assertEqual(appeals_res.json()['pending_appeals_count'], 1)

        approve_res = self.client.post(
            f'/api/admin/appeals/{fraud.id}/review/',
            {'action': 'approve', 'admin_notes': 'Verified manually'},
            format='json',
        )
        self.assertEqual(approve_res.status_code, 200)
        fraud.refresh_from_db()
        self.assertFalse(fraud.is_blocked)
        self.assertEqual(fraud.appeal_status, 'approved')

        # Staff schedule creation & passenger check-in
        bus = Bus.objects.create(plate_number='ETH-9090', bus_type='Luxury', capacity=40)
        route = Route.objects.create(departure='Addis Ababa', destination='Hawassa', distance_km=275)
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self._token_for(self.staff_user)}')
        sched_res = self.client.post(
            '/api/staff/schedules/',
            {
                'bus_id': bus.id,
                'route_id': route.id,
                'departure_time': (timezone.now() + timedelta(days=2)).isoformat(),
                'arrival_time': (timezone.now() + timedelta(days=2, hours=5)).isoformat(),
                'price': 850,
                'is_published': True,
            },
            format='json',
        )
        self.assertEqual(sched_res.status_code, 201)
        sched = Schedule.objects.get(pk=sched_res.json()['schedule_id'])
        ticket = Ticket.objects.create(customer=self.customer_user, schedule=sched, seat_number='B2')

        checkin_res = self.client.post('/api/staff/checkin/', {'ticket_id': ticket.id}, format='json')
        self.assertEqual(checkin_res.status_code, 200)
        ticket.refresh_from_db()
        self.assertEqual(ticket.status, 'checked_in')

    def test_staff_portal_django_view_allows_admin_and_blocks_customer(self):
        self.client.logout()
        res_cust = self.client.post(
            reverse('staff_login'),
            {'username': self.customer_user.username, 'password': self.password},
        )
        self.assertEqual(res_cust.status_code, 200)
        self.assertNotIn('_auth_user_id', self.client.session)

        res_admin = self.client.post(
            reverse('staff_login'),
            {'username': self.superadmin.email, 'password': self.password},
        )
        self.assertEqual(res_admin.status_code, 302)
        self.assertEqual(self.client.get(reverse('staff_home')).status_code, 200)

        self.client.logout()
        django_admin_login = self.client.post(
            '/admin/login/',
            {'username': self.superadmin.email, 'password': self.password, 'next': '/admin/'},
        )
        self.assertEqual(django_admin_login.status_code, 302)
        self.assertEqual(self.client.get('/admin/').status_code, 200)
