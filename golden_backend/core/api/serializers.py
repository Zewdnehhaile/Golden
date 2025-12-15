from rest_framework import serializers
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password

User = get_user_model()

class CustomerRegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=True, validators=[validate_password])
    password2 = serializers.CharField(write_only=True, required=True, source='confirmPassword')
  # directly accept password2
    fullName = serializers.CharField(write_only=True, required=True)  # keep React field

    class Meta:
        model = User
        fields = ('username', 'email', 'fullName', 'password', 'password2')

    def validate(self, attrs):
        if attrs['password'] != attrs['confirmPassword']:
            raise serializers.ValidationError({"password": "Passwords do not match."})
        if User.objects.filter(email__iexact=attrs['email']).exists():
            raise serializers.ValidationError({"email": "A user with that email already exists."})
        return attrs

    def create(self, validated_data):
        validated_data.pop('confirmPassword', None)
        pwd = validated_data.pop('password')
        full_name = validated_data.pop('fullName')  # keep it locally

        user = User(
            username=validated_data.get('username'),
            email=validated_data.get('email'),
            user_type='customer',  # set role
        )
        user.set_password(pwd)
        # optionally store full name in first_name/last_name
        if " " in full_name:
            user.first_name, user.last_name = full_name.split(" ", 1)
        else:
            user.first_name = full_name
            user.last_name = ""
        user.save()
        return user


class CustomerSerializer(serializers.ModelSerializer):
    fullName = serializers.SerializerMethodField()
    
    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'fullName', 'user_type')

    def get_fullName(self, obj):
        return f"{obj.first_name} {obj.last_name}".strip()
