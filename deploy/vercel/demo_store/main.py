"""The data service: `python -m uvicorn demo_store.main:app --port 8900`, for the storefront's server alone."""

import hmac
import os

from fastapi import FastAPI

from mock_django import clock
from mock_django.main import SHOP, create_app
from mock_django.state import State

from .cart import RecordedCarts, RecordedOrders
from .catalogue import RecordedCatalogue
from .memory import SharedMemory
from .offers import RecordedPromotions
from .people import RecordedIdentity, RecordedLoyalty, RecordedMessages, RecordedPeople
from .photographs import router as photographs
from .store import RecordedBlog, RecordedPages, RecordedShipping, RecordedStore


class RecordedState(State):
    """The demo store as it was recorded, and what visitors have done since this process started."""

    def __init__(self) -> None:
        self.store = RecordedStore()
        self.people = RecordedPeople()
        self.identity = RecordedIdentity(self.people)
        self.messages = RecordedMessages(self.people)
        self.catalogue = RecordedCatalogue(self.people)
        self.promotions = RecordedPromotions(self.catalogue)
        self.shipping = RecordedShipping()
        self.loyalty = RecordedLoyalty()
        self.carts = RecordedCarts(self.people, self.catalogue, self.promotions, self.shipping, self.loyalty)
        self.orders = RecordedOrders(self.carts, messages=self.messages)
        self.blog = RecordedBlog(self.people)
        self.builders = {"demo": RecordedPages()}


def create_service() -> FastAPI:
    # The same for every copy of the shop, as the ids it makes are.
    secret = os.environ.get("APP_SECRET", "").encode()
    clock.go_live(hmac.digest(secret, b"ids", "sha256") if secret else b"")
    # Without the routes of the page builder's editor: whoever could open it would change the shop for everybody.
    service = create_app(RecordedState, SHOP, (photographs,))
    if memory := os.environ.get("MEMORY_URL"):
        service.add_middleware(SharedMemory, state=service.state.mock, address=memory, secret=secret)
    return service


app = create_service()
