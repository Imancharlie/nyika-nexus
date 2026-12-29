from unittest import mock

import requests
from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.test import TestCase
from rest_framework.test import APIClient

from integrations.models import IntegrationSetting, SmsLog
from market.models import Product

from .models import PhoneOTP, User
from .phone import normalize_tz_phone

PHONE = "0712 345 678"
DETAILS = {"firstName": "Juma", "lastName": "Hassan", "password": "Shamba#2026"}


def enable_sms():
    s = IntegrationSetting.get("sms")
    s.config = {"sender_id": "AGRIMIKA"}
    s.set_secrets({"api_key": "key123456", "secret_key": "secret123456"})
    s.enabled = True
    s.save()


class PhoneTests(TestCase):
    def test_formats(self):
        for raw in ["0712345678", "712 345 678", "255712345678", "+255 712-345-678", "0612345678"]:
            self.assertTrue(normalize_tz_phone(raw).startswith("+255"))
        self.assertEqual(normalize_tz_phone("0712 345 678"), "+255712345678")

    def test_rejects_invalid(self):
        for raw in ["0812345678", "07123", "abc", "+254712345678"]:
            with self.assertRaises(ValidationError):
                normalize_tz_phone(raw)


class AuthFlowTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()

    def post(self, path, **data):
        return self.client.post(f"/api/auth/{path}/", data, format="json")

    def test_signup_without_sms_skips_the_code(self):
        start = self.post("signup/request", phone=PHONE)
        self.assertEqual(start.status_code, 200, start.content)
        self.assertFalse(start.data["codeSent"])
        r = self.post("register", ticket=start.data["ticket"], language="en", **DETAILS)
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(r.data["user"]["phone"], "+255712345678")
        self.assertEqual(r.data["user"]["language"], "en")
        self.assertFalse(r.data["user"]["phoneVerified"])
        for identifier in [r.data["user"]["username"].upper(), PHONE, "+255712345678"]:
            self.assertEqual(self.post("login", identifier=identifier, password=DETAILS["password"]).status_code, 200)
        self.assertEqual(self.post("login", identifier=PHONE, password="wrong").status_code, 400)

    @mock.patch("integrations.sms._beem_send", return_value=(True, '{"successful":true}'))
    def test_signup_with_code(self, beem):
        enable_sms()
        self.assertEqual(self.post("signup/request", phone="0812").status_code, 400)
        start = self.post("signup/request", phone=PHONE)
        self.assertTrue(start.data["codeSent"])
        self.assertNotIn("ticket", start.data)
        self.assertFalse(User.objects.exists())
        text = beem.call_args[0][2]
        code = text.split("ni ")[1][:6]
        self.assertNotIn("Agrimika", text)
        self.assertNotIn("@", text)
        self.assertTrue(text.endswith("/jisajili"))
        self.assertLessEqual(len(text), 160)
        self.assertNotIn(code, SmsLog.objects.get().message)

        # Asking again at once does not send a second SMS, and the first code still works.
        self.post("signup/request", phone=PHONE)
        self.assertEqual(beem.call_count, 1)

        wrong = "111111" if code != "111111" else "222222"
        self.assertEqual(self.post("signup/confirm", phone=PHONE, code=wrong).status_code, 400)
        self.assertEqual(self.post("signup/confirm", phone="0754000111", code=code).status_code, 400)
        ticket = self.post("signup/confirm", phone=PHONE, code=code).data["ticket"]
        self.assertEqual(self.post("signup/confirm", phone=PHONE, code=code).status_code, 400)

        weak = self.post("register", ticket=ticket, **{**DETAILS, "password": "0712345678"})
        self.assertIn("password", weak.data)
        # A phone number sent beside the ticket is ignored.
        r = self.post("register", ticket=ticket, phone="0754000111", **{**DETAILS, "lastName": ""})
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(r.data["user"]["phone"], "+255712345678")
        self.assertTrue(r.data["user"]["phoneVerified"])
        self.assertTrue(r.data["user"]["username"].startswith("juma"))
        self.assertEqual(self.post("register", ticket=ticket, **DETAILS).status_code, 409)
        self.assertEqual(self.post("signup/request", phone=PHONE).data["code"], "has_account")

    @mock.patch("integrations.sms._beem_send", return_value=(True, '{"successful":true}'))
    def test_welcome_text(self, beem):
        from .views import welcome_sms
        enable_sms()
        user = User.objects.create_user("zuri", phone="0712999888", password="x", first_name="Zuri Mushi")
        with self.captureOnCommitCallbacks(execute=True):
            welcome_sms(user)
        text = beem.call_args[0][2]
        self.assertTrue(text.startswith("Karibu Zuri!"))
        self.assertIn("/huduma", text)
        self.assertLessEqual(len(text), 160)

    def test_login_with_a_name(self):
        def person(n, first, last, password):
            return User.objects.create_user(f"u{n}", phone=f"07120000{n:02d}", password=password,
                                            first_name=first, last_name=last)

        def login(name, password):
            cache.clear()
            return self.post("login", identifier=name, password=password)

        one, two = person(1, "Juma", "Hassan", "Shamba#2026"), person(2, "Juma", "Ally", "Mahindi#2026")
        self.assertEqual(login("juma  hassan ", "Shamba#2026").data["user"]["id"], one.pk)
        self.assertEqual(login("Juma", "Mahindi#2026").data["user"]["id"], two.pk)
        self.assertEqual(login("Juma Hassan", "Mahindi#2026").status_code, 400)
        self.assertEqual(login("Hassan", "Shamba#2026").status_code, 400)
        # Same name and same password: nobody is guessed.
        person(3, "Juma", "Said", "Shamba#2026")
        self.assertEqual(login("Juma", "Shamba#2026").data["code"], "use_phone")
        self.assertEqual(login("0712000001", "Shamba#2026").data["user"]["id"], one.pk)
        for n in range(4, 8):
            person(n, "Juma", "", "Other#2026")
        self.assertEqual(login("Juma", "Mahindi#2026").data["code"], "use_phone")

    def test_register_needs_a_real_ticket(self):
        for ticket in ["", "made-up", None]:
            r = self.post("register", ticket=ticket, phone=PHONE, **DETAILS)
            self.assertEqual(r.data["code"], "start_again")
        unverified = self.post("signup/request", phone=PHONE).data["ticket"]
        enable_sms()
        self.assertEqual(self.post("register", ticket=unverified, **DETAILS).data["code"], "start_again")
        self.assertFalse(User.objects.exists())

    @mock.patch("integrations.sms._beem_send", return_value=(False, "no balance"))
    def test_failed_sms_can_be_tried_again_at_once(self, beem):
        enable_sms()
        self.assertEqual(self.post("signup/request", phone=PHONE).status_code, 503)
        self.assertEqual(self.post("signup/request", phone=PHONE).status_code, 503)
        self.assertEqual(beem.call_count, 2)

    @mock.patch("integrations.sms._beem_send", return_value=(True, "{}"))
    def test_codes_per_phone_are_limited(self, beem):
        enable_sms()
        with self.settings(OTP_RESEND_SECONDS=0):
            answers = [self.post("signup/request", phone=PHONE).status_code for _ in range(6)]
        self.assertEqual(answers, [200] * 5 + [429])

    @mock.patch("integrations.sms._beem_send", return_value=(True, "{}"))
    def test_old_account_confirms_at_login(self, beem):
        User.objects.create_user("juma_h", phone=PHONE, password="Shamba#2026")
        enable_sms()
        login = self.post("login", identifier="juma_h", password="Shamba#2026")
        self.assertEqual(login.status_code, 403)
        self.assertEqual(login.data["code"], "phone_unverified")
        code = beem.call_args[0][2].split("ni ")[1][:6]
        ok = self.post("verify/confirm", phone=PHONE, code=code)
        self.assertTrue(ok.data["user"]["phoneVerified"])

    @mock.patch("integrations.sms._beem_send", return_value=(True, "{}"))
    def test_password_reset(self, beem):
        User.objects.create_user("amina", phone="0754000111", password="OldPass#2026")
        self.assertEqual(self.post("password-reset/request", phone="0754000111").status_code, 503)
        enable_sms()
        self.post("password-reset/request", phone="0754000111")
        code = beem.call_args[0][2].split("ni ")[1][:6]
        wrong = "111111" if code != "111111" else "222222"
        self.assertEqual(self.post("password-reset/verify", phone="0754000111", code=wrong).status_code, 400)
        # The code alone is not enough to set a password.
        self.assertEqual(self.post("password-reset/confirm", ticket="x", password="NewPass#2026",
                                   passwordConfirm="NewPass#2026").data["code"], "start_again")
        ticket = self.post("password-reset/verify", phone="0754000111", code=code).data["ticket"]
        mismatch = self.post("password-reset/confirm", ticket=ticket, password="NewPass#2026", passwordConfirm="Other#2026")
        self.assertIn("passwordConfirm", mismatch.data)
        r = self.post("password-reset/confirm", ticket=ticket, password="NewPass#2026", passwordConfirm="NewPass#2026")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertTrue(User.objects.get(username="amina").check_password("NewPass#2026"))
        # A used ticket does nothing a second time.
        again = self.post("password-reset/confirm", ticket=ticket, password="Third#2026x", passwordConfirm="Third#2026x")
        self.assertEqual(again.data["code"], "start_again")
        self.assertTrue(User.objects.get(username="amina").check_password("NewPass#2026"))

    def test_otp_attempt_limit(self):
        user = User.objects.create_user("x", phone="0700000001", password="p")
        code = PhoneOTP.issue(user, "verify")
        for _ in range(5):
            PhoneOTP.verify_code(user, "verify", "999999" if code != "999999" else "000000")
        self.assertFalse(PhoneOTP.verify_code(user, "verify", code))


class IntegrationAndAdminTests(TestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser("boss", phone="0700000009", password="Admin#2026")
        self.farmer = User.objects.create_user("farmer", phone="0700000010", password="Farm#2026")
        self.client = APIClient()

    def sms(self, names, balance=73, code=200, **body):
        """Save SMS settings while Beem answers with these sender names."""
        answers = {"sender-names": (code, {"data": [{"senderid": n, "status": s} for n, s in names.items()]}),
                   "vendors/balance": (200, {"data": {"credit_balance": balance}})}
        self.client.force_authenticate(self.admin)
        with mock.patch("integrations.sms._beem_info", side_effect=lambda s, path: answers[path]):
            return self.client.put("/api/admin/integrations/sms/", body, format="json")

    def test_sms_settings_are_checked_with_beem(self):
        keys = {"secrets": {"api_key": "abcdef123456", "secret_key": "zzz999zzz"}}
        names = {"Agrimika": "active", "Old": "rejected", "New": "pending"}
        # Wrong capital letters are corrected.
        r = self.sms(names, config={"sender_id": "agrimika"}, enabled=True, **keys)
        self.assertEqual(r.status_code, 200, r.content)
        self.assertTrue(r.data["check"]["ok"])
        self.assertIn("73", r.data["check"]["detail"])
        self.assertEqual(IntegrationSetting.get("sms").value("sender_id"), "Agrimika")
        # A name Beem does not know is explained, and SMS cannot be switched on with it.
        r = self.sms(names, config={"sender_id": "SHAMBA"}, enabled=False)
        self.assertEqual(r.status_code, 200)
        self.assertIn("Agrimika", r.data["check"]["detail"])
        for sender in ["SHAMBA", "Old", "New"]:
            r = self.sms(names, config={"sender_id": sender}, enabled=True)
            self.assertEqual(r.status_code, 400)
            self.assertFalse(r.data["check"]["ok"])
            self.assertFalse(IntegrationSetting.get("sms").enabled)
        r = self.sms({}, code=401, enabled=True)
        self.assertIn("API key", r.data["check"]["detailEn"])
        r = self.sms(names, balance=0, config={"sender_id": "Agrimika"}, enabled=True)
        self.assertEqual(r.status_code, 200)
        self.assertFalse(r.data["check"]["ok"])

    @mock.patch("integrations.sms._beem_info", side_effect=requests.ConnectionError)
    def test_secrets_are_encrypted_and_masked(self, beem):
        self.client.force_authenticate(self.admin)
        r = self.client.put("/api/admin/integrations/sms/", {
            "config": {"sender_id": "AGRIMIKA"}, "secrets": {"api_key": "abcdef123456", "secret_key": "zzz999zzz"},
            "enabled": True}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertTrue(r.data["ready"])
        self.assertNotIn("abcdef123456", str(r.data))
        raw = IntegrationSetting.objects.get(kind="sms").secrets_encrypted
        self.assertNotIn("abcdef123456", raw)
        self.assertEqual(IntegrationSetting.get("sms").value("api_key"), "abcdef123456")
        r = self.client.put("/api/admin/integrations/sms/", {"secrets": {"api_key": ""}}, format="json")
        self.assertEqual(IntegrationSetting.get("sms").value("api_key"), "abcdef123456")

    def test_admin_requires_staff(self):
        self.client.force_authenticate(self.farmer)
        self.assertEqual(self.client.get("/api/admin/metrics/").status_code, 403)
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.get("/api/admin/metrics/").status_code, 200)

    def test_order_and_manual_payment(self):
        product = Product.objects.create(name="DAP", category="mbolea", price=85000, unit="50kg", stock=3)
        self.client.force_authenticate(self.farmer)
        r = self.client.post("/api/orders/", {"items": [{"productId": product.id, "quantity": 2}],
                                              "deliveryLocation": "Morogoro"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(r.data["total"], 170000)
        too_many = self.client.post("/api/orders/", {"items": [{"productId": product.id, "quantity": 5}],
                                                     "deliveryLocation": "Morogoro"}, format="json")
        self.assertEqual(too_many.status_code, 400)
        pay = self.client.post(f"/api/orders/{r.data['id']}/pay/", {}, format="json")
        self.assertEqual(pay.data["gateway"], "manual")

        self.client.force_authenticate(self.admin)
        self.client.post(f"/api/admin/payments/{pay.data['payment']['id']}/mark-paid/")
        self.client.force_authenticate(self.farmer)
        order = self.client.get(f"/api/orders/{r.data['id']}/").data
        self.assertEqual(order["paymentStatus"], "imelipwa")
