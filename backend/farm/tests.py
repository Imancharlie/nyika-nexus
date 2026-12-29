import hashlib
import hmac
import io
import json
import tempfile
import time
import zipfile
from datetime import timedelta
from unittest import mock

from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone
from PIL import Image
from rest_framework.test import APIClient

from accounts.models import User
from integrations.models import IntegrationSetting, PushSubscription
from market.models import Payment, PaymentMethod

from . import orders
from .models import AppSettings, Campaign, Farm, Notification, ServicePackage, ServiceRequest, SprayProduct, TripGroup

SECRET = "whsec_test_value"


@override_settings(PRIVATE_ROOT=tempfile.mkdtemp())
class Base(TestCase):
    def setUp(self):
        call_command("setup_app", stdout=io.StringIO())
        ServicePackage.objects.filter(pk="wadudu-magonjwa").update(price=15000)
        rules = AppSettings.load()
        rules.transport = 30000
        rules.save()
        self.lipa = PaymentMethod.objects.create(kind="lipa", name="M-Pesa", number="123456", account_name="Nyika Venture")
        self.farmer = User.objects.create_user(username="asha", phone="+255712000001", password="x", region="Morogoro",
                                               first_name="Asha")
        self.other = User.objects.create_user(username="juma", phone="+255712000002", password="x", region="Morogoro")
        self.boss = User.objects.create_user(username="boss", phone="+255712000003", password="x", is_staff=True,
                                             role="manager")
        self.product = SprayProduct.objects.create(name="P", use="pest", treats="Viwavi", price=12000, active=True)
        self.day = timezone.localdate() + timedelta(days=10)
        self.api, self.admin = self.as_user(self.farmer), self.as_user(self.boss)

    def as_user(self, user):
        client = APIClient()
        client.force_authenticate(user)
        return client

    def order(self, client=None, **extra):
        body = {"packageId": "wadudu-magonjwa", "farmLocation": "Dumila", "acres": 12, "cropType": "Mahindi",
                "productId": self.product.pk, "preferredDate": str(self.day), **extra}
        r = (client or self.api).post("/api/service-requests/", body, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        return ServiceRequest.objects.get(pk=r.data["pk"])

    def quote(self, order, **extra):
        return self.admin.post(f"/api/admin/service-requests/{order.pk}/quote/", {
            "preferredDate": str(self.day), "workCost": 180000, "productCost": 144000, "transportCost": 30000,
            **extra}, format="json")

    def snippe(self):
        s = IntegrationSetting.get("payment")
        s.config = {"business_email": "pay@example.com", "callback_url": "https://example.com/api/payments/webhook/"}
        s.set_secrets({"api_key": "snp_test_value", "webhook_secret": SECRET})
        s.enabled = True
        s.save()

    def hook(self, data, *, kind="payment.completed", secret=SECRET, stamp=None):
        raw = json.dumps({"id": "e1", "type": kind, "data": data}).encode()
        stamp = str(stamp or int(time.time()))
        sign = hmac.new(secret.encode(), f"{stamp}.".encode() + raw, hashlib.sha256).hexdigest()
        return APIClient().post("/api/payments/webhook/", raw, content_type="application/json",
                                headers={"X-Webhook-Timestamp": stamp, "X-Webhook-Signature": sign})


class OrderTests(Base):
    def test_price_is_decided_by_the_server(self):
        order = self.order(price=1)
        self.assertEqual((order.work_cost, order.product_cost, order.transport_cost, order.price),
                         (180000, 0, 30000, 210000))
        self.assertTrue(Notification.objects.filter(user=self.boss, link=f"/admin/oda/{order.pk}").exists())

    def test_unknown_prices_are_not_shown_as_zero(self):
        ServicePackage.objects.filter(pk="wadudu-magonjwa").update(price=0)
        self.assertIsNone(self.order().work_cost)

    def test_campaign_makes_transport_free_only_on_its_days(self):
        Campaign.objects.create(id="k", name="Dumila", region="Morogoro", starts_on=self.day, ends_on=self.day,
                                live=True)
        self.assertEqual(self.order().transport_cost, 0)
        later = self.order(preferredDate=str(self.day + timedelta(days=5)))
        self.assertEqual(later.transport_cost, 30000)

    def test_come_just_to_me_ignores_the_campaign_even_on_its_days(self):
        Campaign.objects.create(id="k", name="Dumila", region="Morogoro", starts_on=self.day, ends_on=self.day,
                                live=True)
        solo = self.order(soloVisit=True)
        self.assertIsNone(solo.campaign)
        self.assertEqual(solo.transport_cost, 30000)

    def test_a_sent_price_cannot_be_sent_again_and_shows_when_the_farmer_saw_it(self):
        order = self.order()
        orders.send_quote(order)
        order.refresh_from_db()
        self.assertIsNone(order.quote_seen_at)
        self.api.get(f"/api/service-requests/{order.pk}/")
        order.refresh_from_db()
        self.assertIsNotNone(order.quote_seen_at)
        self.assertEqual(self.quote(order).status_code, 400)

    def test_campaign_far_from_the_field_is_not_used(self):
        camp = Campaign.objects.create(id="k", name="Mbarali", region="Mbeya", starts_on=self.day, ends_on=self.day,
                                       live=True, lat=-8.65, lng=34.4)
        self.assertIsNone(self.order(lat=-6.8, lng=37.6, campaignId=camp.pk).campaign)

    def test_small_farms_share_a_trip_and_team_hears_when_full(self):
        group = TripGroup.objects.create(place="Dumila", day=self.day, goal_acres=10, status="open")
        plan = self.api.post("/api/service-requests/plan/", {
            "packageId": "wadudu-magonjwa", "farmLocation": "Dumila", "acres": 5}, format="json")
        self.assertEqual([g["id"] for g in plan.data["groups"]], [group.pk])
        order = self.order(acres=5, tripMode="join", groupId=group.pk)
        self.assertEqual((order.group, order.transport_cost), (group, 0))
        self.order(self.as_user(self.other), acres=6, tripMode="join", groupId=group.pk)
        self.assertTrue(Notification.objects.filter(user=self.boss, title__contains="limejaa").exists())

    def test_farm_of_someone_else_is_refused(self):
        farm = Farm.objects.create(user=self.other, name="S", acres=3)
        r = self.api.post("/api/service-requests/", {"packageId": "mbolea", "farmId": farm.pk, "acres": 3,
                                                     "cropType": "Mahindi", "needsAdvice": True,
                                                     "preferredDate": str(self.day)}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_orders_are_private(self):
        order = self.order()
        self.assertEqual(self.as_user(self.other).get(f"/api/service-requests/{order.pk}/").status_code, 404)

    def test_farmer_cannot_pay_before_the_price_is_confirmed_or_after_it_expires(self):
        order = self.order()
        body = {"method": "lipa", "code": "ABC12345", "payerName": "Asha Juma"}
        self.assertEqual(self.api.post(f"/api/service-requests/{order.pk}/pay/", body).status_code, 400)
        self.assertEqual(self.quote(order).status_code, 200)
        ServiceRequest.objects.filter(pk=order.pk).update(hold_until=timezone.now() - timedelta(hours=1))
        self.assertEqual(self.api.post(f"/api/service-requests/{order.pk}/pay/", body).status_code, 400)

    def test_extra_cost_needs_a_reason(self):
        self.assertEqual(self.quote(self.order(), extraCost=5000).status_code, 400)

    def test_whole_order_to_report(self):
        order = self.order()
        self.quote(order)
        r = self.api.post(f"/api/service-requests/{order.pk}/pay/", {"method": "lipa", "code": "abc 12345", "payerName": "Asha Juma"})
        self.assertEqual((r.status_code, r.data["gateway"]), (201, "manual"))
        again = self.api.post(f"/api/service-requests/{order.pk}/pay/", {"method": "lipa", "code": "ABC12345", "payerName": "Asha Juma"})
        self.assertEqual(again.status_code, 400)
        pay = Payment.objects.get()
        r = self.admin.post(f"/api/admin/payments/{pay.pk}/mark-paid/")
        self.assertEqual(r.status_code, 200, r.content)
        order.refresh_from_db()
        self.assertEqual(order.status, "imepangwa")
        self.assertEqual(self.api.post(f"/api/service-requests/{order.pk}/cancel/").status_code, 400)
        self.assertEqual(self.admin.post(f"/api/admin/service-requests/{order.pk}/visited/").status_code, 200)
        r = self.admin.post("/api/admin/reports/", {
            "requestId": order.pk, "kind": "spray", "title": "Ripoti", "results": "[]",
            "file": SimpleUploadedFile("r.pdf", b"%PDF-1.4 x", "application/pdf")}, format="multipart")
        self.assertEqual(r.status_code, 201, r.content)
        order.refresh_from_db()
        self.assertEqual(order.status, "imekamilika")
        url = f"/api/reports/{r.data['id']}/file/"
        self.assertEqual(self.api.get(url).status_code, 200)
        self.assertEqual(self.as_user(self.other).get(url).status_code, 404)
        self.assertEqual(APIClient().get(url).status_code, 401)
        self.assertNotIn("/media/", json.dumps(r.data, default=str))


class ProofTests(Base):
    def confirmed(self):
        order = self.order()
        orders.send_quote(order)
        return order

    def test_lipa_needs_the_name_or_a_screenshot(self):
        order = self.confirmed()
        r = self.api.post(f"/api/service-requests/{order.pk}/pay/", {"method": "lipa"})
        self.assertEqual(r.status_code, 400)
        r = self.api.post(f"/api/service-requests/{order.pk}/pay/", {"method": "lipa", "payerName": "Asha Juma"})
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(r.data["payment"]["payerName"], "Asha Juma")

    def test_a_screenshot_is_enough_and_only_the_team_can_open_it(self):
        PaymentMethod.objects.create(kind="bank", name="CRDB Bank", number="0150000000")
        order = self.confirmed()
        buf = io.BytesIO()
        Image.new("RGB", (20, 20), "white").save(buf, "PNG")
        shot = SimpleUploadedFile("shot.png", buf.getvalue(), content_type="image/png")
        with tempfile.TemporaryDirectory() as tmp, override_settings(PRIVATE_ROOT=tmp):
            r = self.api.post(f"/api/service-requests/{order.pk}/pay/", {"method": "bank", "proof": shot}, format="multipart")
            self.assertEqual(r.status_code, 201, r.content)
            self.assertTrue(r.data["payment"]["hasProof"])
            pid = r.data["payment"]["id"]
            self.assertEqual(self.admin.get(f"/api/admin/payments/{pid}/proof/").status_code, 200)
            self.assertNotEqual(self.api.get(f"/api/admin/payments/{pid}/proof/").status_code, 200)


class PaymentMethodTests(Base):
    URL = "/api/admin/payment-methods/"

    def logo(self):
        buf = io.BytesIO()
        Image.new("RGB", (40, 40), "green").save(buf, "PNG")
        return SimpleUploadedFile("crdb.png", buf.getvalue(), content_type="image/png")

    def test_manager_adds_a_bank_with_a_logo_and_farmers_see_it(self):
        with tempfile.TemporaryDirectory() as tmp, override_settings(MEDIA_ROOT=tmp):
            r = self.admin.post(self.URL, {"kind": "bank", "name": "CRDB Bank", "number": "0150", "accountName": "Nyika"}, format="json")
            self.assertEqual(r.status_code, 201, r.content)
            r = self.admin.patch(f"{self.URL}{r.data['id']}/", {"logoFile": self.logo()}, format="multipart")
            self.assertEqual(r.status_code, 200, r.content)
            methods = APIClient().get("/api/config/").data["methods"]
        self.assertEqual([m["name"] for m in methods], ["M-Pesa", "CRDB Bank"])  # mobile money has no keys yet
        self.assertIn("/media/payment-logos/", methods[1]["logo"])
        self.assertEqual(methods[1]["accountName"], "Nyika")

    def test_only_a_manager_can_change_where_money_goes(self):
        finance = User.objects.create_user(username="fin", phone="+255712000009", password="x", is_staff=True, role="finance")
        for client in (self.api, APIClient(), self.as_user(finance)):
            r = client.patch(f"{self.URL}{self.lipa.pk}/", {"number": "999"}, format="json")
            self.assertIn(r.status_code, (401, 403))
        self.lipa.refresh_from_db()
        self.assertEqual(self.lipa.number, "123456")

    def test_number_is_required_and_mobile_money_stays(self):
        self.assertEqual(self.admin.post(self.URL, {"kind": "bank", "name": "NMB"}, format="json").status_code, 400)
        self.assertEqual(self.admin.patch(f"{self.URL}{self.lipa.pk}/", {"number": ""}, format="json").status_code, 400)
        self.assertEqual(self.admin.post(self.URL, {"kind": "mobile", "name": "X"}, format="json").status_code, 400)
        mobile = PaymentMethod.objects.get(kind="mobile")
        self.assertEqual(self.admin.delete(f"{self.URL}{mobile.pk}/").status_code, 400)
        self.assertEqual(self.admin.patch(f"{self.URL}{mobile.pk}/", {"name": "Pesa ya simu"}, format="json").status_code, 200)

    def test_reorder(self):
        ids = [m.pk for m in PaymentMethod.objects.all()][::-1]
        r = self.admin.post(f"{self.URL}reorder/", {"ids": ids}, format="json")
        self.assertEqual([m["id"] for m in r.data], ids)
        self.assertEqual(self.admin.post(f"{self.URL}reorder/", {"ids": ids[:1]}, format="json").status_code, 400)

    def test_payment_remembers_the_chosen_account_and_hidden_ones_are_refused(self):
        airtel = PaymentMethod.objects.create(kind="lipa", name="Airtel Money", number="777", sort_order=9)
        order = self.order()
        orders.send_quote(order)
        url = f"/api/service-requests/{order.pk}/pay/"
        r = self.api.post(url, {"method": "lipa", "methodId": airtel.pk, "payerName": "Asha Juma"})
        self.assertEqual(r.status_code, 201, r.content)
        PaymentMethod.objects.filter(pk=airtel.pk).update(number="888")
        self.assertEqual(Payment.objects.get().paid_to, "Airtel Money, 777")
        PaymentMethod.objects.filter(pk=airtel.pk).update(active=False)
        self.assertEqual(self.api.post(url, {"method": "lipa", "methodId": airtel.pk, "payerName": "Asha Juma"}).status_code, 400)


class ProfileTests(Base):
    def test_team_can_open_a_farmers_profile_but_farmers_cannot(self):
        self.order()
        r = self.admin.get(f"/api/admin/users/{self.farmer.pk}/profile/")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.data["ordersCount"], 1)
        self.assertEqual(r.data["user"]["phone"], self.farmer.phone)
        self.assertNotEqual(self.api.get(f"/api/admin/users/{self.farmer.pk}/profile/").status_code, 200)


class SmsLinkTests(Base):
    @override_settings(PUBLIC_APP_URL="https://app.example.tz")
    def test_sms_ends_with_the_page_address_and_stays_short(self):
        from integrations.deliver import sms_text
        text = sms_text("Oda AGR-000003: tarehe 31 Desemba.", "/oda/3")
        self.assertTrue(text.endswith("\nhttps://app.example.tz/oda/3"))
        self.assertLessEqual(len(sms_text("x" * 900, "/oda/3")), 320)
        self.assertTrue(sms_text("x" * 900, "/oda/3").endswith("/oda/3"))
        self.assertNotIn("http", sms_text("Habari", ""))


class SmsTests(Base):
    """Every step of an order tells the right person by SMS: the team when something needs them, the farmer when we answer."""

    def run_flow(self):
        sent = []
        with mock.patch("integrations.deliver.run_later", lambda work: work()), \
             mock.patch("integrations.deliver.send_push"), \
             mock.patch("integrations.deliver.send_sms", side_effect=lambda phones, text, **kw: sent.append((phones, text))):
            order = self.order()
            after_order = list(sent)
            self.quote(order)
            after_quote = list(sent)
            self.api.post(f"/api/service-requests/{order.pk}/pay/", {"method": "lipa", "code": "abc 12345", "payerName": "Asha Juma"})
            self.admin.post(f"/api/admin/payments/{Payment.objects.get().pk}/mark-paid/")
            after_paid = list(sent)
            self.admin.post(f"/api/admin/service-requests/{order.pk}/visited/")
        return after_order, after_quote, after_paid, sent

    def test_team_is_told_when_an_order_arrives_and_the_farmer_when_it_is_received(self):
        after_order, *_ = self.run_flow()
        who = [p[0] for p, _ in after_order]
        self.assertIn(self.boss.phone, who)
        self.assertIn(self.farmer.phone, who)

    def test_farmer_is_told_when_the_day_and_price_are_confirmed(self):
        _, after_quote, *_ = self.run_flow()
        texts = [t for p, t in after_quote if p[0] == self.farmer.phone]
        self.assertTrue(any("180" in t or "354" in t or "TSh" in t for t in texts), texts)

    def test_both_are_told_when_money_arrives_and_when_work_is_done(self):
        _, _, after_paid, sent = self.run_flow()
        paid = [p[0] for p, _ in after_paid[len(after_paid) - 2:]]
        self.assertEqual(set(paid), {self.farmer.phone, self.boss.phone})
        self.assertGreater(len(sent), len(after_paid))  # the farmer hears that the field work is done

    def test_team_is_told_when_the_farmer_cancels(self):
        sent = []
        with mock.patch("integrations.deliver.run_later", lambda work: work()), \
             mock.patch("integrations.deliver.send_push"), \
             mock.patch("integrations.deliver.send_sms", side_effect=lambda phones, text, **kw: sent.append((phones, text))):
            order = self.order()
            sent.clear()
            self.api.post(f"/api/service-requests/{order.pk}/cancel/", {"reason": "Mvua"})
        self.assertIn(self.boss.phone, [p[0] for p, _ in sent])


class SnippeTests(Base):
    def start(self):
        self.snippe()
        order = self.order()
        self.quote(order)
        answer = mock.Mock(status_code=201, json=lambda: {"status": "success", "data": {
            "reference": "ref-1", "status": "pending"}})
        with mock.patch("integrations.payments.requests.request", return_value=answer) as call:
            r = self.api.post(f"/api/service-requests/{order.pk}/pay/", {"method": "mobile", "phone": "0712345678"})
            twice = self.api.post(f"/api/service-requests/{order.pk}/pay/", {"method": "mobile", "phone": "0712345678"})
        self.assertEqual(r.data["gateway"], "pending_confirmation", r.data)
        self.assertEqual(twice.data["payment"]["id"], r.data["payment"]["id"])
        self.assertEqual(call.call_count, 1)
        sent = call.call_args.kwargs
        self.assertEqual(sent["json"]["phone_number"], "255712345678")
        self.assertEqual(sent["json"]["details"], {"amount": 354000, "currency": "TZS"})
        return order, Payment.objects.get()

    def done(self, pay, value=354000):
        return {"reference": "another-format", "status": "completed", "amount": {"value": value, "currency": "TZS"},
                "metadata": {"payment": pay.reference}}

    def test_signed_message_marks_paid_once(self):
        order, pay = self.start()
        self.assertEqual(self.hook(self.done(pay)).status_code, 200)
        self.assertEqual(self.hook(self.done(pay)).status_code, 200)
        order.refresh_from_db()
        self.assertEqual(order.status, "imepangwa")
        self.assertEqual(Notification.objects.filter(user=self.farmer, title="Malipo yamepokelewa").count(), 1)

    def test_bad_signature_old_message_and_wrong_amount_do_nothing(self):
        order, pay = self.start()
        self.assertEqual(self.hook(self.done(pay), secret="wrong").status_code, 403)
        self.assertEqual(self.hook(self.done(pay), stamp=int(time.time()) - 900).status_code, 403)
        self.assertEqual(self.hook(self.done(pay, 500)).status_code, 200)
        order.refresh_from_db()
        self.assertEqual(order.status, "imethibitishwa")

    def test_failed_payment_can_be_tried_again(self):
        order, pay = self.start()
        self.hook({**self.done(pay), "status": "failed", "failure_reason": "declined"}, kind="payment.failed")
        pay.refresh_from_db()
        self.assertEqual(pay.status, "imeshindikana")
        order.refresh_from_db()
        self.assertEqual(order.status, "imethibitishwa")

    def test_waiting_screen_asks_snippe(self):
        order, pay = self.start()
        answer = mock.Mock(status_code=200, json=lambda: {"data": self.done(pay)})
        with mock.patch("integrations.payments.requests.request", return_value=answer):
            r = self.api.post(f"/api/payments/{pay.pk}/check/")
        self.assertEqual(r.data["status"], "imelipwa")
        self.assertEqual(self.as_user(self.other).post(f"/api/payments/{pay.pk}/check/").status_code, 404)

    def test_money_for_a_cancelled_order_is_flagged(self):
        order, pay = self.start()
        self.api.post(f"/api/service-requests/{order.pk}/cancel/")
        self.hook(self.done(pay))
        order.refresh_from_db()
        self.assertEqual(order.status, "imeghairiwa")
        self.assertTrue(Notification.objects.filter(user=self.boss, title__contains="kuangaliwa").exists())


class PushAndChatTests(Base):
    def test_only_real_push_services(self):
        body = {"p256dh": "a", "auth": "b"}
        for url, code in [("https://fcm.googleapis.com/fcm/send/x", 201), ("https://127.0.0.1/x", 400),
                          ("https://evil.example.com/x", 400), ("http://fcm.googleapis.com/x", 400)]:
            r = self.api.post("/api/push/subscribe/", {**body, "endpoint": url}, format="json")
            self.assertEqual(r.status_code, code, url)

    def test_public_config_has_key_but_no_secret(self):
        r = APIClient().get("/api/config/")
        self.assertEqual(len(r.data["pushKey"]), 87)
        self.assertNotIn(IntegrationSetting.get("push").value("private_key"), json.dumps(r.data))

    def test_push_is_really_encrypted_and_dead_phones_are_removed(self):
        import base64

        from cryptography.hazmat.primitives import serialization
        from cryptography.hazmat.primitives.asymmetric import ec

        point = ec.generate_private_key(ec.SECP256R1()).public_key().public_bytes(
            serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
        PushSubscription.objects.create(
            user=self.farmer, endpoint="https://fcm.googleapis.com/fcm/send/x",
            p256dh=base64.urlsafe_b64encode(point).rstrip(b"=").decode(),
            auth=base64.urlsafe_b64encode(b"0" * 16).rstrip(b"=").decode())
        from integrations.push import send_push

        with mock.patch("pywebpush.requests.post", return_value=mock.Mock(status_code=201)) as post:
            self.assertEqual(send_push([self.farmer.pk], "T", "Siri"), 1)
        self.assertNotIn(b"Siri", post.call_args.kwargs["data"])
        gone = mock.Mock(status_code=410, reason="Gone", text="")
        with mock.patch("pywebpush.requests.post", return_value=gone):
            send_push([self.farmer.pk], "T", "B")
        self.assertFalse(PushSubscription.objects.exists())

    def test_chat_knows_products_and_reads_the_answer(self):
        s = IntegrationSetting.get("ai")
        s.set_secrets({"api_key": "test"})
        s.enabled = True
        s.save()
        text = mock.Mock(type="text", text=json.dumps({"reply": "Habari", "suggestions": ["A"], "language": "sw"}))
        answer = mock.Mock(stop_reason="end_turn", content=[text])
        with mock.patch("farm.advisor.anthropic.Anthropic") as client:
            client.return_value.beta.messages.create.return_value = answer
            r = self.api.post("/api/advisor/messages/", {"content": "Viwavi kwenye mahindi"}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        sent = client.return_value.beta.messages.create.call_args.kwargs
        self.assertEqual(sent["model"], "claude-sonnet-5-5")
        self.assertIn("does not supply", sent["system"])
        self.assertIn("Habari", r.content.decode())


class TeamTests(Base):
    def test_roles(self):
        pilot = User.objects.create_user(username="p", phone="+255712000009", password="x", is_staff=True, role="pilot")
        api = self.as_user(pilot)
        order = self.order()
        self.assertEqual(api.get("/api/admin/service-requests/").status_code, 200)
        self.assertEqual(api.post(f"/api/admin/service-requests/{order.pk}/quote/", {}).status_code, 403)
        self.assertEqual(api.get("/api/admin/integrations/").status_code, 403)
        self.assertEqual(api.patch("/api/admin/settings/", {"transport": 1}).status_code, 403)
        self.assertEqual(self.api.get("/api/admin/work/").status_code, 403)
        self.assertEqual(self.admin.get("/api/admin/work/").data["orders"], 1)

    def test_article_needs_a_check_before_farmers_see_it(self):
        from .models import LearningCategory

        LearningCategory.objects.create(id="afya", name="Afya")
        body = {"title": "Viwavi", "categoryId": "afya", "sections": [{"title": "a", "body": "b"}], "published": True}
        self.assertEqual(self.admin.post("/api/admin/articles/", body, format="json").status_code, 400)
        r = self.admin.post("/api/admin/articles/", {**body, "checked": True}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.admin.patch(f"/api/admin/articles/{r.data['id']}/", {"title": "Viwavi 2"}, format="json")
        self.assertEqual(Notification.objects.filter(user=self.farmer, type="mafunzo").count(), 1)

    def test_word_file_becomes_parts(self):
        ns = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
        p = "<w:p>{}<w:r><w:t>{}</w:t></w:r></w:p>"
        head = '<w:pPr><w:pStyle w:val="Heading1"/></w:pPr>'
        xml = f"<w:document {ns}><w:body>{p.format(head, 'Kichwa')}{p.format(head, 'Sehemu')}" \
              f"{p.format('', 'Maelezo')}</w:body></w:document>"
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w") as z:
            z.writestr("word/document.xml", xml)
        r = self.admin.post("/api/admin/articles/extract/", {"file": SimpleUploadedFile("a.docx", buf.getvalue())})
        self.assertEqual(r.data, {"title": "Kichwa", "sections": [{"title": "Sehemu", "body": "Maelezo"}]})

    @override_settings(MEDIA_ROOT=tempfile.mkdtemp())
    def test_profile_photo_is_made_square_and_small(self):
        buf = io.BytesIO()
        Image.new("RGB", (1600, 900), "green").save(buf, "PNG")
        r = self.api.patch("/api/auth/me/", {"avatar": SimpleUploadedFile("x.png", buf.getvalue(), "image/png")},
                           format="multipart")
        self.assertEqual(r.status_code, 200, r.content)
        self.farmer.refresh_from_db()
        self.assertEqual(Image.open(self.farmer.avatar).size, (512, 512))


class WebsiteTests(Base):
    def test_open_to_everyone_and_names_nobody(self):
        Campaign.objects.create(id="k", name="Kilosa", region="Morogoro", starts_on=self.day, ends_on=self.day,
                                live=True)
        r = APIClient().get("/api/site/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(len(r.data["services"]), 4)
        self.assertNotIn("groups", r.data["campaigns"][0])
        self.assertEqual((r.data["numbers"]["customers"], r.data["testimonials"]), (53, []))

    def test_a_story_needs_finished_work_permission_and_the_team(self):
        order, public = self.order(), APIClient()
        url, body = f"/api/service-requests/{order.pk}/story/", {"text": "Kazi nzuri sana", "consent": False}
        self.assertEqual(self.api.post(url, body, format="json").status_code, 400)
        ServiceRequest.objects.filter(pk=order.pk).update(status="imekamilika")
        r = self.api.post(url, body, format="json")
        self.assertEqual((r.status_code, r.data["hasStory"]), (201, True))
        self.assertEqual(self.api.post(url, body, format="json").status_code, 400)
        self.assertEqual(public.get("/api/site/").data["testimonials"], [])
        one = f"/api/admin/testimonials/{self.admin.get('/api/admin/testimonials/').data[0]['id']}/"
        self.assertEqual(self.admin.patch(one, {"status": "published"}, format="json").status_code, 400)
        self.assertEqual(self.admin.patch(one, {"status": "published", "consent": True}, format="json").status_code, 200)
        self.assertEqual(public.get("/api/site/").data["testimonials"][0]["name"], "Asha")
        self.assertEqual(self.api.get("/api/admin/testimonials/").status_code, 403)

    def test_numbers_are_the_teams_and_survive_setup(self):
        self.admin.patch("/api/admin/settings/", {"site": {"customers": 60, "acres": "x", "evil": 1}}, format="json")
        call_command("setup_app", stdout=io.StringIO())
        self.assertEqual(APIClient().get("/api/site/").data["numbers"],
                         {"customers": 60, "acres": None, "regions": None, "hours": "", "hoursEn": ""})


class FieldFeatureTests(Base):
    def png(self, name="a.png"):
        buf = io.BytesIO()
        Image.new("RGB", (40, 40), "green").save(buf, "PNG")
        return SimpleUploadedFile(name, buf.getvalue(), content_type="image/png")

    @mock.patch("farm.places.requests.get")
    def test_place_search_gives_short_names_and_never_breaks_the_form(self, get):
        get.return_value.json.return_value = [{"place_id": 7, "lat": "-6.8", "lon": "37.66", "name": "Mahenge",
                                               "address": {"village": "Mahenge", "state_district": "Morogoro Rural", "state": "Morogoro"}}]
        r = self.api.get("/api/places/", {"q": "Mahenge"})
        self.assertEqual(r.data[0]["name"], "Mahenge")
        self.assertEqual(r.data[0]["lat"], -6.8)
        self.assertIn("Morogoro", r.data[0]["line"])
        self.assertEqual(self.api.get("/api/places/", {"q": "ma"}).data, [])  # too short, nothing is asked
        import requests
        get.side_effect = requests.ConnectionError()
        self.assertEqual(self.api.get("/api/places/", {"q": "Dumila Kilosa"}).data, [])  # search is down: type it yourself
        self.assertEqual(self.client.get("/api/places/", {"q": "Mahenge"}).status_code, 401)

    def test_no_booking_for_today_or_tomorrow(self):
        body = {"packageId": "wadudu-magonjwa", "farmLocation": "Dumila", "acres": 3, "cropType": "Mahindi"}
        today = timezone.localdate()
        for days, status in ((0, 400), (1, 400), (2, 201)):
            day = str(today + timedelta(days=days))
            res = self.api.post("/api/service-requests/", {**body, "preferredDate": day}, format="json")
            self.assertEqual(res.status_code, status, f"today + {days}")

    def test_spray_needs_no_product(self):
        body = {"packageId": "wadudu-magonjwa", "farmLocation": "Dumila", "acres": 3, "cropType": "Mahindi", "bring": "have",
                "preferredDate": str(self.day)}
        self.assertEqual(self.api.post("/api/service-requests/", body, format="json").status_code, 201)
        body.pop("bring")  # the form no longer asks: our expert picks the product
        self.assertEqual(self.api.post("/api/service-requests/", body, format="json").status_code, 201)

    def test_team_sees_who_cancelled_and_why(self):
        order = self.order()
        self.assertEqual(self.api.post(f"/api/service-requests/{order.pk}/cancel/", {"reason": "Mvua kubwa"}, format="json").status_code, 200)
        listed = self.admin.get("/api/admin/service-requests/", {"status": "imeghairiwa"}).data
        rows = listed["results"] if isinstance(listed, dict) else listed
        self.assertEqual([r["pk"] for r in rows], [order.pk])
        self.assertEqual((rows[0]["cancelledBy"], rows[0]["cancelReason"]), ("farmer", "Mvua kubwa"))
        work = self.admin.get("/api/admin/work/").data
        self.assertEqual((work["cancelled"], work["farmers"] >= 2, work["activeOrders"]), (1, True, 0))

    def test_report_goes_to_a_chosen_farmer_with_advice(self):
        r = self.admin.post("/api/admin/reports/", {"kind": "health", "title": "Mahindi", "meaning": "Viwavi kidogo", "advice": "Nyunyizia wiki hii",
                                                    "userId": self.farmer.pk, "results": json.dumps([{"k": "Tatizo", "v": "Viwavi"}])})
        self.assertEqual(r.status_code, 201, r.content)
        mine = self.api.get("/api/reports/").data
        rows = mine["results"] if isinstance(mine, dict) else mine
        self.assertEqual(rows[0]["advice"], "Nyunyizia wiki hii")
        self.assertEqual(self.admin.post("/api/admin/reports/", {"kind": "soil", "title": "x"}).status_code, 400)  # no farmer

    def test_spray_product_picture_and_article_picture(self):
        r = self.admin.patch(f"/api/admin/spray-products/{self.product.pk}/", {"imageFile": self.png()}, format="multipart")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertTrue(r.data["image"])
        up = self.admin.post("/api/admin/pictures/", {"image": self.png("b.png")}, format="multipart")
        self.assertEqual(up.status_code, 200, up.content)
        self.assertIn("/media/articles/inside/", up.data["url"])
        bad = self.admin.post("/api/admin/pictures/", {"image": SimpleUploadedFile("x.png", b"not a picture")}, format="multipart")
        self.assertEqual(bad.status_code, 400)
        self.assertEqual(self.api.post("/api/admin/pictures/", {"image": self.png()}, format="multipart").status_code, 403)

    def test_post_with_a_youtube_link(self):
        ok = self.api.post("/api/posts/", {"text": "", "videoUrl": "https://youtu.be/dQw4w9WgXcQ?t=5"}, format="json")
        self.assertEqual(ok.status_code, 201, ok.content)
        self.assertEqual(ok.data["videoUrl"], "https://www.youtube.com/watch?v=dQw4w9WgXcQ")
        self.assertEqual(self.api.post("/api/posts/", {"text": "x", "videoUrl": "https://example.com/v"}, format="json").status_code, 400)
        self.assertEqual(self.api.post("/api/posts/", {"text": ""}, format="json").status_code, 400)

    def test_nobody_changes_their_own_role(self):
        r = self.admin.patch(f"/api/admin/users/{self.boss.pk}/", {"isStaff": True, "role": "pilot"}, format="json")
        self.assertEqual(r.status_code, 400)
