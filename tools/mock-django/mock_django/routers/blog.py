"""Articles, their categories, tags, authors and comments."""

from fastapi import APIRouter, Request

from ..context import Body, Caller, Query
from ..domain.blog import Blog
from ..http import Params, Row, ordered, paginated
from ..text import LOCALES

router = APIRouter(prefix="/blog")
FEED = 20


def _posts(blog: Blog, params: Params) -> list[Row]:
    """The posts that a listing's query asks for."""
    posts = blog.matching(params.text("search") or "", params.text("languageCode"))
    if ids := params.ids("idIn"):
        posts = [post for post in posts if post["id"] in ids]
    if category := params.number("category"):
        inside = blog.with_descendants(int(category))
        posts = [post for post in posts if post["category"] in inside]
    if author := params.number("author"):
        posts = [post for post in posts if post["author"] == author]
    if tag := params.number("tags"):
        posts = [post for post in posts if tag in post["tags"]]
    if (featured := params.flag("featured")) is not None:
        posts = [post for post in posts if post["featured"] is featured]
    return ordered((blog.card(post) for post in posts), params.text("ordering"), blog.listed_by)


@router.get("/post")
async def posts(request: Request, caller: Caller, params: Query):
    return paginated(request, _posts(caller.state.blog, params))


@router.get("/post/feed")
async def feed(caller: Caller, params: Query):
    blog = caller.state.blog
    newest = sorted(blog.posts.values(), key=lambda post: post["age"])
    copied = "id uuid slug category mainImagePath publishedAt createdAt updatedAt".split()
    rows = []
    for post in newest[: params.integer("count", FEED)]:
        card = blog.card(post)
        texts = {locale: post[locale] for locale in card["translatedLocales"]}
        rows.append({**{name: card[name] for name in copied}, "translations": texts, "embeddedVideos": []})
    return rows


@router.post("/post/liked_posts")
async def liked_posts(body: Body, caller: Caller):
    user = caller.signed_in()
    return {"postIds": [number for number in body["postIds"] if (user, number) in caller.state.blog.liked_posts]}


@router.get("/post/{number}")
async def post(number: int, caller: Caller):
    blog = caller.state.blog
    return blog.detail(blog.post(number), caller.user)


@router.get("/post/{number}/related_posts")
async def related_posts(number: int, caller: Caller):
    blog = caller.state.blog
    return [blog.card(other) for other in blog.related(blog.post(number))]


@router.get("/post/{number}/comments")
async def post_comments(number: int, request: Request, caller: Caller, params: Query):
    blog = caller.state.blog
    blog.post(number)
    rows = [row for row in blog.visible_comments(caller.user) if row["post"] == number]
    if parent := params.number("parent"):
        rows = [row for row in rows if row["parent"] == parent]
    elif params.flag("parentIsnull") is not False:
        rows = [row for row in rows if row["parent"] is None]
    comments = [blog.comment(row, caller.user) for row in rows]
    return paginated(request, ordered(comments, params.text("ordering"), "-createdAt"))


@router.put("/post/{number}/like")
@router.delete("/post/{number}/like")
@router.post("/post/{number}/update_likes")
async def like_post(number: int, request: Request, caller: Caller):
    user, blog = caller.signed_in(), caller.state.blog
    liked = (user, number) in blog.liked_posts
    if (request.method == "PUT" and liked) or (request.method == "DELETE" and not liked):
        return {"likesCount": blog.post(number)["likes"], "userHasLiked": liked}
    return blog.like_post(user, number)


@router.post("/post/{number}/update_view_count")
async def count_view(number: int, caller: Caller):
    """Accepted and not counted: a page seen twice has to show the same number."""
    blog = caller.state.blog
    return blog.detail(blog.post(number), caller.user)


@router.post("/post/{number}/quiz/complete")
async def complete_quiz(number: int, caller: Caller):
    user = caller.signed_in()
    reward = caller.state.blog.finish_quiz(user, number)
    if reward["points"]:
        caller.state.loyalty.add_points(user, reward["points"], "BONUS", "Κουίζ άρθρου")
    return reward


@router.get("/category")
async def categories(request: Request, caller: Caller, params: Query):
    blog = caller.state.blog
    rows = [blog.category(number) for number in blog.categories]
    if params.flag("parentIsnull"):
        rows = [row for row in rows if row["parent"] is None]
    if parent := params.number("parent"):
        rows = [row for row in rows if row["parent"] == parent]
    if ids := params.ids("idIn"):
        rows = [row for row in rows if row["id"] in ids]
    return paginated(request, ordered(rows, params.text("ordering"), "sortOrder"))


@router.get("/category/{number}")
async def category(number: int, caller: Caller):
    return caller.state.blog.category_detail(number)


@router.get("/category/{number}/posts")
async def category_posts(number: int, request: Request, caller: Caller, params: Query):
    blog = caller.state.blog
    blog.category(number)
    inside = blog.with_descendants(number) if params.flag("recursive") is not False else {number}
    return paginated(request, [post for post in _posts(blog, params) if post["category"] in inside])


@router.get("/author")
async def authors(request: Request, caller: Caller):
    blog = caller.state.blog
    return paginated(request, [blog.author(number) for number in blog.authors])


@router.get("/author/{number}")
async def author(number: int, caller: Caller):
    return caller.state.blog.author_detail(number)


@router.get("/author/{number}/posts")
async def author_posts(number: int, request: Request, caller: Caller, params: Query):
    blog = caller.state.blog
    blog.author(number)
    return paginated(request, [post for post in _posts(blog, params) if post["author"] == number])


@router.get("/tag")
async def tags(request: Request, caller: Caller):
    blog = caller.state.blog
    return paginated(request, [blog.tag(row) for row in blog.tags])


def _text_of(body: Row) -> str:
    """A comment is written in one language, whichever the page was in."""
    texts = (body.get("translations", {}).get(locale, {}).get("content") for locale in LOCALES)
    return next((text for text in texts if text), "")


@router.get("/comment")
async def comments(request: Request, caller: Caller, params: Query):
    blog = caller.state.blog
    rows = blog.visible_comments(caller.user)
    for name in ("post", "parent", "user"):
        if wanted := params.number(name):
            rows = [row for row in rows if row[name] == wanted]
    return paginated(request, ordered((blog.comment(row, caller.user) for row in rows), None, "-createdAt"))


@router.post("/comment", status_code=201)
async def write_comment(body: Body, caller: Caller):
    user, blog = caller.signed_in(), caller.state.blog
    return blog.comment_detail(blog.write_comment(user, body["post"], _text_of(body), body.get("parent")), user)


@router.post("/comment/liked_comments")
async def liked_comments(body: Body, caller: Caller):
    user, liked = caller.signed_in(), caller.state.blog.liked_comments
    return {"likedCommentIds": [number for number in body["commentIds"] if (user, number) in liked]}


@router.get("/comment/{number}")
async def comment(number: int, caller: Caller):
    blog = caller.state.blog
    return blog.comment_detail(blog.comment_row(number), caller.user)


@router.put("/comment/{number}")
@router.patch("/comment/{number}")
async def edit_comment(number: int, body: Body, caller: Caller):
    user, blog = caller.signed_in(), caller.state.blog
    row = blog.own_comment(user, number)
    row.update(text=_text_of(body), edited=True)
    return blog.comment_detail(row, user)


@router.delete("/comment/{number}", status_code=204)
async def delete_comment(number: int, caller: Caller):
    user, blog = caller.signed_in(), caller.state.blog
    row = blog.own_comment(user, number)
    blog.comments = [other for other in blog.comments if other is not row and other["parent"] != number]


@router.get("/comment/{number}/replies")
async def comment_replies(number: int, request: Request, caller: Caller):
    blog = caller.state.blog
    return paginated(request, [blog.comment(row, caller.user) for row in blog.replies(number, caller.user)])


@router.put("/comment/{number}/like")
@router.delete("/comment/{number}/like")
async def like_comment(number: int, request: Request, caller: Caller):
    user, blog = caller.signed_in(), caller.state.blog
    liked = (user, number) in blog.liked_comments
    if (request.method == "PUT") is liked:
        return {"likesCount": blog.comment_row(number)["likes"], "userHasLiked": liked}
    return blog.like_comment(user, number)
