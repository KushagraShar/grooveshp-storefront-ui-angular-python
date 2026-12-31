"""Everything the mock remembers. One state serves all hosts: the stores differ in design, not in what they sell."""

from .domain.blog import Blog
from .domain.builder import Builder
from .domain.cart import Carts
from .domain.catalogue import Catalogue
from .domain.identity import Identity
from .domain.loyalty import Loyalty
from .domain.messages import Messages
from .domain.orders import Orders
from .domain.people import People
from .domain.promotions import Promotions
from .domain.shipping import Shipping
from .domain.store import Store


class State:
    """The store as the seed data describes it, and what visitors have done since."""

    def __init__(self) -> None:
        self.store = Store()
        self.people = People()
        self.identity = Identity(self.people)
        self.messages = Messages(self.people)
        self.catalogue = Catalogue(self.people)
        self.promotions = Promotions(self.catalogue)
        self.shipping = Shipping()
        self.loyalty = Loyalty()
        self.carts = Carts(self.people, self.catalogue, self.promotions, self.shipping, self.loyalty)
        self.orders = Orders(self.carts)
        self.blog = Blog(self.people)
        # A design draws documents of its own, so each store has its builder.
        self.builders = {tenant["schemaName"]: Builder() for tenant in self.store.tenants.values()}
