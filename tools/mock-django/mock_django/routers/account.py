"""A user's account: details, addresses, and what they own or have written."""

import json

from fastapi import APIRouter, Request, Response

from ..context import Body, Caller, Query
from ..http import find, invalid, ordered, paginated

router = APIRouter(prefix="/user")


@router.get("/account/{number}")
async def account(number: int, caller: Caller):
    return caller.state.people.details(caller.only(number))


@router.put("/account/{number}")
@router.patch("/account/{number}")
async def change_account(number: int, body: Body, caller: Caller):
    return caller.state.people.change(caller.only(number), body)


@router.post("/account/{number}/change_username")
async def change_username(number: int, body: Body, caller: Caller):
    caller.state.people.rename(caller.only(number), body["username"])
    return {"detail": "Username updated."}


@router.post("/account/{number}/delete_account", status_code=202)
async def delete_account(number: int, body: Body, caller: Caller):
    """Accepted and not done: the demo accounts have to be there for the next visitor."""
    caller.only(number)
    if body.get("confirmation") != "DELETE":
        raise invalid("confirmation", "Type DELETE to confirm.")
    return {"detail": "The account will be deleted."}


@router.get("/account/{number}/favourite_products")
async def favourite_products(number: int, request: Request, caller: Caller):
    user, catalogue = caller.only(number), caller.state.catalogue
    mine = [row for row in catalogue.favourites if row["user"] == user]
    return paginated(request, [catalogue.favourite(row, caller.locale) for row in mine])


@router.get("/account/{number}/liked_blog_posts")
async def liked_blog_posts(number: int, request: Request, caller: Caller):
    user, blog = caller.only(number), caller.state.blog
    return paginated(
        request, [blog.card(post) for post in blog.posts.values() if (user, post["id"]) in blog.liked_posts]
    )


@router.get("/account/{number}/product_reviews")
async def product_reviews(number: int, request: Request, caller: Caller, params: Query):
    user, catalogue = caller.only(number), caller.state.catalogue
    mine = [catalogue.review(row) for row in catalogue.reviews if row["user"] == user]
    return paginated(request, ordered(mine, params.text("ordering"), "-createdAt"))


@router.get("/account/{number}/notifications")
async def notifications(number: int, request: Request, caller: Caller, params: Query):
    messages = caller.state.messages
    rows = messages.notifications_of(caller.only(number))
    if (seen := params.flag("seen")) is not None:
        rows = [row for row in rows if row["seen"] is seen]
    newest = ordered(rows, params.text("ordering"), "-createdAt")
    return paginated(request, [messages.notification(row) for row in newest])


@router.get("/account/{number}/data_exports")
async def data_exports(number: int, request: Request, caller: Caller):
    mine = [row for row in caller.state.people.exports if row["user"] == caller.only(number)]
    rows = [{name: value for name, value in row.items() if name != "user"} for row in mine]
    return paginated(request, ordered(rows, None, "-createdAt"))


@router.post("/account/{number}/request_data_export", status_code=202)
async def request_data_export(number: int, caller: Caller):
    row = caller.state.people.request_export(caller.only(number))
    return {name: value for name, value in row.items() if name != "user"}


@router.get("/account/{number}/data_exports/{export}/download")
async def download_data_export(number: int, export: int, caller: Caller):
    user, people = caller.only(number), caller.state.people
    find(people.exports, lambda row: row["id"] == export and row["user"] == user)
    content = json.dumps({"account": people.details(user), "addresses": people.addresses_of(user)}, ensure_ascii=False)
    headers = {"Content-Disposition": f'attachment; filename="export-{export}.json"'}
    return Response(content, media_type="application/json", headers=headers)


# Addresses


@router.get("/address")
async def addresses(request: Request, caller: Caller):
    return paginated(request, caller.state.people.addresses_of(caller.signed_in()))


@router.post("/address", status_code=201)
async def add_address(body: Body, caller: Caller):
    return caller.state.people.save_address(caller.signed_in(), body)


@router.get("/address/{number}")
async def address(number: int, caller: Caller):
    people = caller.state.people
    return people.address(people.own_address(caller.signed_in(), number))


@router.put("/address/{number}")
@router.patch("/address/{number}")
async def change_address(number: int, body: Body, caller: Caller):
    return caller.state.people.save_address(caller.signed_in(), body, number)


@router.delete("/address/{number}", status_code=204)
async def delete_address(number: int, caller: Caller):
    people = caller.state.people
    people.addresses.remove(people.own_address(caller.signed_in(), number))


@router.post("/address/{number}/set_main")
async def set_main_address(number: int, caller: Caller):
    return caller.state.people.make_main(caller.signed_in(), number)
