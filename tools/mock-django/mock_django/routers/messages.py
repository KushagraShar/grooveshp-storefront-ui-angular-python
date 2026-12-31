"""Notifications, subscriptions, the newsletter and what email a user takes."""

from fastapi import APIRouter, Request, Response

from ..clock import next_number, now
from ..context import Body, Caller, Query
from ..http import ApiError, find, paginated

router = APIRouter()
CONFIRM_TOKEN = "demo-newsletter"


@router.get("/notification/user/unseen_count")
async def unseen_count(caller: Caller):
    mine = caller.state.messages.notifications_of(caller.signed_in())
    return {"count": sum(not row["seen"] for row in mine)}


@router.post("/notification/user/mark_all_as_seen")
async def mark_all_as_seen(caller: Caller):
    caller.state.messages.mark(caller.signed_in(), seen=True)
    return {"success": True}


@router.post("/notification/user/mark_all_as_unseen")
async def mark_all_as_unseen(caller: Caller):
    caller.state.messages.mark(caller.signed_in(), seen=False)
    return {"success": True}


@router.post("/notification/user/mark_as_seen")
async def mark_as_seen(body: Body, caller: Caller):
    caller.state.messages.mark(caller.signed_in(), True, body["notificationUserIds"])
    return {"success": True}


@router.post("/notification/user/mark_as_unseen")
async def mark_as_unseen(body: Body, caller: Caller):
    caller.state.messages.mark(caller.signed_in(), False, body["notificationUserIds"])
    return {"success": True}


@router.get("/notification/user/{number}")
async def notification(number: int, caller: Caller):
    messages = caller.state.messages
    mine = messages.notifications_of(caller.signed_in())
    return messages.notification(find(mine, lambda row: row["id"] == number))


@router.delete("/notification/user/{number}", status_code=204)
async def delete_notification(number: int, caller: Caller):
    messages = caller.state.messages
    mine = messages.notifications_of(caller.signed_in())
    messages.notifications.remove(find(mine, lambda row: row["id"] == number))


# Push: the mock keeps the list of devices and sends to none of them.


@router.post("/notification/push/devices")
async def push_devices(body: Body, caller: Caller):
    user = caller.signed_in()
    shown = ("id", "family", "language", "created", "lastDelivered")
    current = body.get("endpoint")
    return [
        {**{name: row[name] for name in shown}, "current": bool(current) and row["endpoint"] == current}
        for row in caller.state.messages.devices
        if row["user"] == user
    ]


@router.delete("/notification/push/devices/{number}", status_code=204)
async def remove_push_device(number: int, caller: Caller):
    user, devices = caller.signed_in(), caller.state.messages.devices
    devices.remove(find(devices, lambda row: row["id"] == number and row["user"] == user))


@router.post("/notification/push/subscribe", status_code=204)
async def subscribe_device(body: Body, caller: Caller):
    user, devices = caller.signed_in(), caller.state.messages.devices
    number = next_number(row["id"] for row in devices)
    device = {"id": number, "user": user, "family": "Firefox, Linux", "language": body["language"]}
    devices.append({**device, "endpoint": body["endpoint"], "created": now(), "lastDelivered": None})


@router.post("/notification/push/unsubscribe", status_code=204)
async def unsubscribe_device(body: Body, caller: Caller):
    messages = caller.state.messages
    messages.devices = [row for row in messages.devices if row["endpoint"] != body["endpoint"]]


# Subscriptions


@router.get("/user/subscription/newsletter")
async def newsletter(caller: Caller):
    name = caller.state.messages.topic(1)["translations"][caller.locale]["name"]
    return {"available": True, "name": name}


@router.post("/user/subscription/newsletter", status_code=202)
async def join_newsletter(body: Body, caller: Caller):
    detail = "Check your email to confirm." if caller.locale == "en" else "Δες το email σου για να επιβεβαιώσεις."
    return {"detail": detail, "status": "pending_confirmation"}


@router.post("/user/subscription/confirm/{token}")
async def confirm_subscription(token: str, caller: Caller):
    if token != CONFIRM_TOKEN:
        raise ApiError(400, "This link is not valid.", "invalid_token")
    topic = caller.state.messages.topic(1)
    return {"status": "confirmed", "topic": topic["translations"][caller.locale]["name"]}


@router.get("/user/subscription/topic")
async def topics(request: Request, caller: Caller):
    return paginated(request, caller.state.messages.topics)


@router.post("/user/subscription/topic/{number}/subscribe")
async def subscribe(number: int, caller: Caller, response: Response):
    messages, user = caller.state.messages, caller.signed_in()
    known = len(messages.subscriptions)
    row = messages.subscribe(user, number)
    response.status_code = 201 if len(messages.subscriptions) > known else 200
    return messages.subscription(row)


@router.get("/user/subscription")
async def subscriptions(request: Request, caller: Caller, params: Query):
    messages, user = caller.state.messages, caller.signed_in()
    rows = [row for row in messages.subscriptions if row["user"] == user]
    if status := params.text("status"):
        rows = [row for row in rows if row["status"] == status]
    return paginated(request, [messages.subscription(row) for row in rows])


@router.get("/user/subscription/{number}")
async def subscription(number: int, caller: Caller):
    messages = caller.state.messages
    return messages.subscription(messages.own_subscription(caller.signed_in(), number))


@router.delete("/user/subscription/{number}", status_code=204)
async def unsubscribe(number: int, caller: Caller):
    messages = caller.state.messages
    messages.subscriptions.remove(messages.own_subscription(caller.signed_in(), number))


@router.get("/user/email-preferences")
async def email_preferences(caller: Caller):
    return caller.state.messages.email_preferences(caller.signed_in(), caller.locale)


@router.patch("/user/email-preferences")
async def choose_email(body: Body, caller: Caller):
    user, messages = caller.signed_in(), caller.state.messages
    messages.choose_email(user, {row["key"]: row["enabled"] for row in body.get("types", [])})
    return messages.email_preferences(user, caller.locale)
