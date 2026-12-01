from django.contrib.auth import get_user_model
from django.contrib.auth.backends import ModelBackend
from django.db.models import Q


class EmailOrUsernameModelBackend(ModelBackend):
    """Allow authentication via either username or email (case-insensitive)."""

    def authenticate(self, request, username=None, password=None, **kwargs):
        UserModel = get_user_model()
        identifier = (
            username
            or kwargs.get(UserModel.USERNAME_FIELD)
            or kwargs.get("email")
            or ""
        ).strip()

        if not identifier or not password:
            return None

        candidates = UserModel._default_manager.filter(
            Q(username__iexact=identifier) | Q(email__iexact=identifier)
        ).order_by("id")

        for user in candidates:
            if user.check_password(password) and self.user_can_authenticate(user):
                return user
        return None
