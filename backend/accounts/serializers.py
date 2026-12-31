from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from .models import UserPreference

User = get_user_model()


class RegisterSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150, trim_whitespace=True)
    # Django's built-in User.username is limited to 150 characters. We use the
    # normalized email as username so the database's unique username constraint
    # also prevents duplicate normalized email addresses for this MVP.
    email = serializers.EmailField(max_length=150)
    password = serializers.CharField(write_only=True, min_length=8, trim_whitespace=False)
    confirm_password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_email(self, value):
        normalized_email = value.strip().lower()
        if User.objects.filter(username__iexact=normalized_email).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        if User.objects.filter(email__iexact=normalized_email).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return normalized_email

    def validate(self, attrs):
        if attrs["password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})

        try:
            validate_password(attrs["password"])
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)}) from exc

        attrs["full_name"] = attrs["full_name"].strip()
        if not attrs["full_name"]:
            raise serializers.ValidationError({"full_name": "This field may not be blank."})
        return attrs

    def create(self, validated_data):
        validated_data.pop("confirm_password")
        password = validated_data.pop("password")
        full_name = validated_data.pop("full_name")
        email = validated_data["email"]

        return User.objects.create_user(
            username=email,
            email=email,
            first_name=full_name,
            password=password,
        )


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=150)
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        email = attrs["email"].strip().lower()
        request = self.context.get("request")
        user = authenticate(request=request, username=email, password=attrs["password"])

        if user is None or not user.is_active:
            raise AuthenticationFailed("Invalid email or password.")

        attrs["user"] = user
        return attrs


class UserProfileSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(
        source="first_name",
        max_length=150,
        required=False,
    )
    email = serializers.EmailField(
        max_length=150,
        required=False,
    )

    class Meta:
        model = User
        fields = ("id", "full_name", "email", "date_joined")
        read_only_fields = ("id", "date_joined")

    def validate_full_name(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError("Full name may not be blank.")

        return value

    def validate_email(self, value):
        normalized_email = value.strip().lower()

        existing_username = User.objects.filter(
            username__iexact=normalized_email
        ).exclude(pk=self.instance.pk)

        existing_email = User.objects.filter(
            email__iexact=normalized_email
        ).exclude(pk=self.instance.pk)

        if existing_username.exists() or existing_email.exists():
            raise serializers.ValidationError(
                "An account with this email already exists."
            )

        return normalized_email

    def update(self, instance, validated_data):
        email = validated_data.get("email")

        if email:
            validated_data["username"] = email

        return super().update(instance, validated_data)

class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(
        write_only=True,
        trim_whitespace=False,
    )
    new_password = serializers.CharField(
        write_only=True,
        min_length=8,
        trim_whitespace=False,
    )
    confirm_new_password = serializers.CharField(
        write_only=True,
        trim_whitespace=False,
    )

    def validate(self, attrs):
        user = self.instance

        if not user.check_password(attrs["old_password"]):
            raise serializers.ValidationError({
                "old_password": "Current password is incorrect."
            })

        if attrs["new_password"] != attrs["confirm_new_password"]:
            raise serializers.ValidationError({
                "confirm_new_password": "Passwords do not match."
            })

        try:
            validate_password(attrs["new_password"], user=user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({
                "new_password": list(exc.messages)
            }) from exc

        return attrs

    def update(self, instance, validated_data):
        instance.set_password(validated_data["new_password"])
        instance.save(update_fields=["password"])
        return instance

class UserPreferenceSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserPreference
        fields = (
            "in_app_notifications_enabled",
            "task_email_reminders_enabled",
            "document_email_reminders_enabled",
            "updated_at",
        )
        read_only_fields = ("updated_at",)