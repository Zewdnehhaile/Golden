import getpass
import os
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import (
    UserAttributeSimilarityValidator,
    get_default_password_validators,
    validate_password,
)
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from rest_framework.authtoken.models import Token


class Command(BaseCommand):
    help = (
        "Safely recover or create the Super Admin account (default: nehzewdd@gmail.com) "
        "without creating duplicate accounts or hardcoding credentials."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--email",
            default="nehzewdd@gmail.com",
            help="Email of the Super Admin account to recover (default: nehzewdd@gmail.com)",
        )
        parser.add_argument(
            "--username",
            default=None,
            help="Optional username if creating a new account (ignored if account already exists)",
        )
        parser.add_argument(
            "--noinput",
            action="store_true",
            help="Read password from SUPERADMIN_RECOVERY_PASSWORD environment variable without prompting",
        )
        parser.add_argument(
            "--allow-similar",
            action="store_true",
            help="Allow password containing part of the existing username/email while keeping length, common, and numeric checks",
        )

    def _validate(self, password: str, user, allow_similar: bool):
        validators = None
        if allow_similar:
            validators = [
                v for v in get_default_password_validators()
                if not isinstance(v, UserAttributeSimilarityValidator)
            ]
        validate_password(password, user=user, password_validators=validators)

    def _get_password(self, user, noinput: bool, allow_similar: bool) -> str:
        if noinput:
            password = os.getenv("SUPERADMIN_RECOVERY_PASSWORD", "")
            if not password:
                raise CommandError(
                    "SUPERADMIN_RECOVERY_PASSWORD environment variable must be set when using --noinput."
                )
            self._validate(password, user, allow_similar)
            return password

        while True:
            password = getpass.getpass("New Super Admin password: ")
            if not password:
                self.stderr.write(self.style.ERROR("Password cannot be empty."))
                continue
            confirm = getpass.getpass("Confirm Super Admin password: ")
            if password != confirm:
                self.stderr.write(self.style.ERROR("Passwords do not match. Please try again."))
                continue
            try:
                self._validate(password, user, allow_similar)
                return password
            except ValidationError as exc:
                for msg in exc.messages:
                    self.stderr.write(self.style.ERROR(f"  - {msg}"))

    def _unique_username(self, UserModel, base_username: str) -> str:
        candidate = "".join(ch for ch in base_username if ch.isalnum() or ch in ("_", ".", "-"))[:30]
        if not candidate:
            candidate = "superadmin"
        if not UserModel.objects.filter(username__iexact=candidate).exists():
            return candidate
        suffix = 1
        while UserModel.objects.filter(username__iexact=f"{candidate}_{suffix}").exists():
            suffix += 1
        return f"{candidate}_{suffix}"

    @transaction.atomic
    def handle(self, *args, **options):
        UserModel = get_user_model()
        email = (options["email"] or "").strip()
        if not email or "@" not in email:
            raise CommandError("A valid email address is required.")

        noinput = bool(options["noinput"])
        allow_similar = bool(options["allow_similar"])
        matches = UserModel.objects.filter(email__iexact=email).order_by("id")
        match_count = matches.count()

        if match_count > 1:
            self.stderr.write(
                self.style.WARNING(
                    f"Warning: Found {match_count} accounts matching '{email}'. "
                    f"Updating primary account ID={matches.first().id} without creating duplicates."
                )
            )

        existing_user = matches.first()

        if existing_user is not None:
            self.stdout.write(
                f"Existing account found (ID={existing_user.id}, username='{existing_user.username}', "
                f"current user_type='{existing_user.user_type}'). Preserving account and all relationships."
            )
            password = self._get_password(existing_user, noinput, allow_similar)
            existing_user.is_active = True
            existing_user.is_staff = True
            existing_user.is_superuser = True
            existing_user.user_type = "admin"
            existing_user.set_password(password)
            existing_user.save()

            # Revoke any previously issued DRF tokens so stale tokens cannot be reused
            deleted_tokens, _ = Token.objects.filter(user=existing_user).delete()
            self.stdout.write(
                self.style.SUCCESS(
                    f"Super Admin account '{existing_user.email}' restored successfully "
                    f"(is_active=True, is_staff=True, is_superuser=True, user_type='admin', "
                    f"revoked_tokens={deleted_tokens})."
                )
            )
            return

        desired_username = options["username"] or email.split("@", 1)[0]
        username = self._unique_username(UserModel, desired_username)
        new_user = UserModel(
            username=username,
            email=email,
            user_type="admin",
            is_active=True,
            is_staff=True,
            is_superuser=True,
        )
        password = self._get_password(new_user, noinput, allow_similar)
        new_user.set_password(password)
        new_user.save()

        self.stdout.write(
            self.style.SUCCESS(
                f"Super Admin account '{new_user.email}' created successfully "
                f"(ID={new_user.id}, username='{new_user.username}', "
                f"is_active=True, is_staff=True, is_superuser=True, user_type='admin')."
            )
        )
