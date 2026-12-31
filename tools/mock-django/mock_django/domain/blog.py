"""Articles, their categories, tags, authors and comments."""

import re
from dataclasses import dataclass, field
from typing import ClassVar

from ..clock import Scope, days_ago, next_number, now, uid
from ..data import read_json
from ..http import Row, not_found
from ..media import UPLOADS
from ..text import LOCALES, folded, in_both, merged
from .people import People

COVER_SIZE = {"mainImageWidth": 1600, "mainImageHeight": 900}
PREVIEW_LENGTH = 180
QUIZ_POINTS = 10
RELATED = 3
NO_SEO = {"seoTitle": "", "seoDescription": "", "seoKeywords": ""}


@dataclass
class Blog:
    # What a listing is sorted by that asks for no order.
    listed_by: ClassVar[str] = "-publishedAt"

    people: People
    categories: dict[int, Row] = field(default_factory=dict)
    tags: list[Row] = field(default_factory=list)
    authors: dict[int, Row] = field(default_factory=dict)
    posts: dict[int, Row] = field(default_factory=dict)
    series: Row = field(default_factory=dict)
    comments: list[Row] = field(default_factory=list)
    liked_posts: set[tuple[int, int]] = field(default_factory=set)
    liked_comments: set[tuple[int, int]] = field(default_factory=set)
    solved: set[tuple[int, int]] = field(default_factory=set)

    def __post_init__(self) -> None:
        seed = read_json("blog.json")
        self.categories = {row["id"]: row for row in seed["categories"]}
        self.tags = seed["tags"]
        self.authors = {row["id"]: row for row in seed["authors"]}
        self.posts = {row["id"]: row for row in seed["posts"]}
        self.series = seed["series"]
        self.comments = [{**row, "createdAt": days_ago(row["age"]), "edited": False} for row in seed["comments"]]
        self.liked_posts = {(1, 1), (1, 4)}
        self.liked_comments = {(1, 1)}

    # Categories, tags and authors

    def with_descendants(self, number: int) -> set[int]:
        below = [row["id"] for row in self.categories.values() if row["parent"] == number]
        return {number}.union(*(self.with_descendants(child) for child in below))

    def category(self, number: int) -> Row:
        if number not in self.categories:
            raise not_found("No BlogCategory matches the given query.")
        row = self.categories[number]
        return {
            "id": number,
            "translations": merged(in_both("name", row), in_both("description", row, "about")),
            "slug": row["slug"],
            "parent": row["parent"],
            "level": 0 if row["parent"] is None else 1,
            "sortOrder": number,
            "postCount": sum(post["category"] == number for post in self.posts.values()),
            "hasChildren": len(self.with_descendants(number)) > 1,
            "mainImagePath": f"{UPLOADS}/blog/{row['slug']}.jpg",
            **COVER_SIZE,
            "icon": row["icon"],
            "createdAt": days_ago(300),
            "updatedAt": days_ago(30),
        }

    def category_detail(self, number: int) -> Row:
        row = self.category(number)
        parent = row["parent"]
        inside = self.with_descendants(number)
        siblings = [other for other in self.categories.values() if other["parent"] == parent]
        texts = {locale: {"introText": "", "footerText": "", **NO_SEO} for locale in LOCALES}
        ancestors = [self.category(parent)] if parent else []
        return {
            **row,
            "translations": merged(row["translations"], texts),
            "embeddedVideos": [],
            "children": [self.category(child) for child in sorted(inside - {number})],
            "ancestors": ancestors,
            "siblingsCount": len(siblings) - 1,
            "descendantsCount": len(inside) - 1,
            "recursivePostCount": sum(post["category"] in inside for post in self.posts.values()),
            "categoryPath": " / ".join(above["translations"]["el"]["name"] for above in [*ancestors, row]),
            "treeId": parent or number,
            "uuid": uid(Scope.BLOG_CATEGORY, number),
        }

    def tag(self, row: Row) -> Row:
        return {
            "id": row["id"],
            "translations": in_both("name", row),
            "active": True,
            "sortOrder": row["id"],
            "postsCount": str(sum(row["id"] in post["tags"] for post in self.posts.values())),
            "createdAt": days_ago(300),
            "updatedAt": days_ago(300),
            "uuid": uid(Scope.BLOG_TAG, row["id"]),
        }

    def author(self, number: int) -> Row:
        if number not in self.authors:
            raise not_found("No BlogAuthor matches the given query.")
        row = self.authors[number]
        posts = [post for post in self.posts.values() if post["author"] == number]
        return {
            "id": number,
            "translations": in_both("bio", row),
            "embeddedVideos": [],
            "uuid": uid(Scope.BLOG_AUTHOR, number),
            "user": row["user"],
            "website": row["website"],
            "sameAs": [],
            "createdAt": days_ago(300),
            "updatedAt": days_ago(300),
            "numberOfPosts": len(posts),
            "totalLikesReceived": sum(post["likes"] for post in posts),
        }

    def author_detail(self, number: int) -> Row:
        posts = [self.card(post) for post in self.posts.values() if post["author"] == number]
        recent = sorted(posts, key=lambda post: post["publishedAt"], reverse=True)
        top = sorted(posts, key=lambda post: -post["likesCount"])
        public = self.people.public(self.authors[number]["user"]) if number in self.authors else None
        return {**self.author(number), "user": public, "recentPosts": recent[:3], "topPosts": top[:3]}

    # Posts

    def post(self, number: int) -> Row:
        if number not in self.posts:
            raise not_found("No BlogPost matches the given query.")
        return self.posts[number]

    def card(self, post: Row) -> Row:
        locales = _written_in(post)
        words = re.sub(r"<[^>]+>", " ", post["el"]["body"])
        published = days_ago(post["age"])
        return {
            "id": post["id"],
            "uuid": uid(Scope.BLOG_POST, post["id"]),
            "slug": post["slug"],
            "translations": {name: {key: post[name][key] for key in ("title", "subtitle")} for name in locales},
            "translatedLocales": locales,
            "author": post["author"],
            "category": post["category"],
            "tags": post["tags"],
            "featured": post["featured"],
            "level": post["level"],
            "viewCount": post["views"],
            "likesCount": post["likes"],
            "commentsCount": sum(comment["post"] == post["id"] for comment in self.comments),
            "tagsCount": len(post["tags"]),
            "isPublished": True,
            "publishedAt": published,
            "createdAt": published,
            "updatedAt": published,
            "mainImagePath": f"{UPLOADS}/blog/{post['slug']}.jpg",
            **COVER_SIZE,
            "readingTime": post["reading"],
            "contentPreview": " ".join(words.split())[:PREVIEW_LENGTH],
        }

    def detail(self, post: Row, user: int | None) -> Row:
        number = post["id"]
        return {
            **self.card(post),
            "translations": {locale: {**post[locale], **NO_SEO} for locale in _written_in(post)},
            "author": self.author_detail(post["author"]),
            "category": self._category_of(post),
            "tags": [self.tag(tag) for tag in self.tags if tag["id"] in post["tags"]],
            "userHasLiked": (user, number) in self.liked_posts,
            "series": self._series_of(post),
            "quiz": [_question(at + 1, row) for at, row in enumerate(post.get("quiz", []))],
            "embeddedVideos": [],
            "videos": [],
        }

    def _category_of(self, post: Row) -> Row:
        """The category of a post as its page has it: whole, and without the texts of the category's own page."""
        texts = self.category(post["category"])["translations"]
        return {**self.category_detail(post["category"]), "translations": texts}

    def _series_of(self, post: Row) -> Row | None:
        if "series" not in post:
            return None
        parts = [other for other in self.posts.values() if other.get("series") == post["series"]]
        parts.sort(key=lambda part: -part["age"])
        at = parts.index(post)

        def part(index: int) -> Row | None:
            if not 0 <= index < len(parts):
                return None
            other = parts[index]
            titles = {locale: {"title": other[locale]["title"]} for locale in _written_in(other)}
            return {"id": other["id"], "slug": other["slug"], "translations": titles}

        return {
            "id": post["series"],
            "translations": in_both("name", self.series[str(post["series"])]),
            "position": at + 1,
            "total": len(parts),
            "previous": part(at - 1),
            "next": part(at + 1),
        }

    def related(self, post: Row) -> list[Row]:
        """The posts that share the most tags with this one."""
        others = [other for other in self.posts.values() if other is not post]
        others.sort(key=lambda other: (-len({*other["tags"]} & {*post["tags"]}), other["id"]))
        return others[:RELATED]

    def matching(self, words: str, locale: str | None = None) -> list[Row]:
        wanted = folded(words).split()
        found = []
        for post in self.posts.values():
            locales = _written_in(post)
            if locale and locale not in locales:
                continue
            text = folded(" ".join(value for name in locales for value in post[name].values()))
            # Without its spaces too: "powerbank" finds a "power bank".
            if all(word in text or word in text.replace(" ", "") for word in wanted):
                found.append(post)
        return found

    def like_post(self, user: int, number: int) -> Row:
        post = self.post(number)
        post["likes"] += _toggle(self.liked_posts, (user, number))
        return {"likesCount": post["likes"], "userHasLiked": (user, number) in self.liked_posts}

    def finish_quiz(self, user: int, number: int) -> Row:
        self.post(number)
        if (user, number) in self.solved:
            return {"points": 0, "reason": "already_completed"}
        self.solved.add((user, number))
        return {"points": QUIZ_POINTS, "reason": None}

    # Comments

    def comment_row(self, number: int) -> Row:
        for row in self.comments:
            if row["id"] == number:
                return row
        raise not_found("No BlogComment matches the given query.")

    def visible_comments(self, _user: int | None) -> list[Row]:
        """The comments that a visitor sees."""
        return self.comments

    def replies(self, number: int, user: int | None = None) -> list[Row]:
        return [row for row in self.visible_comments(user) if row["parent"] == number]

    def comment(self, row: Row, user: int | None) -> Row:
        replies = self.replies(row["id"], user)
        return {
            "id": row["id"],
            "translations": row.get("translations") or {"el": {"content": row["text"]}},
            "user": self.people.public(row["user"]),
            "readingBadge": None,
            "contentPreview": row["text"][:PREVIEW_LENGTH],
            "isReply": row["parent"] is not None,
            "parent": row["parent"],
            "hasReplies": bool(replies),
            "approved": True,
            "isEdited": row["edited"],
            "likesCount": row["likes"],
            "repliesCount": len(replies),
            "userHasLiked": (user, row["id"]) in self.liked_comments,
            "createdAt": row["createdAt"],
            "updatedAt": row["createdAt"],
            "uuid": uid(Scope.BLOG_COMMENT, row["id"]),
        }

    def comment_detail(self, row: Row, user: int | None) -> Row:
        parent = self.comment_row(row["parent"]) if row["parent"] else None
        above = self.comment(parent, user) if parent else None
        replies = [self.comment(reply, user) for reply in self.replies(row["id"], user)]
        brief = ("id", "contentPreview", "user")
        return {
            **self.comment(row, user),
            "post": self.card(self.post(row["post"])),
            "parentComment": {name: above[name] for name in (*brief, "createdAt")} if above else None,
            "childrenComments": replies,
            "ancestorsPath": [{name: above[name] for name in brief}] if above else [],
            "treePosition": {
                "level": 1 if above else 0,
                "treeId": row["parent"] or row["id"],
                "approvedDescendantsCount": len(replies),
                "siblingsCount": max(0, len(self.replies(row["parent"])) - 1) if row["parent"] else 0,
            },
        }

    def write_comment(self, user: int, post: int, text: str, parent: int | None) -> Row:
        self.post(post)
        number = next_number(row["id"] for row in self.comments)
        row = {"id": number, "post": post, "user": user, "parent": parent, "likes": 0, "text": text, "edited": False}
        self.comments.append({**row, "createdAt": now()})
        return self.comments[-1]

    def own_comment(self, user: int, number: int) -> Row:
        row = self.comment_row(number)
        if row["user"] != user:
            raise not_found("No BlogComment matches the given query.")
        return row

    def like_comment(self, user: int, number: int) -> Row:
        row = self.comment_row(number)
        row["likes"] += _toggle(self.liked_comments, (user, number))
        return {"likesCount": row["likes"], "userHasLiked": (user, number) in self.liked_comments}


def _question(number: int, row: Row) -> Row:
    fields = ("question", "option1", "option2", "option3", "option4", "explanation")
    texts = {locale: dict(zip(fields, row[locale], strict=True)) for locale in LOCALES}
    return {"id": number, "correctOption": row["correct"], "translations": texts}


def _written_in(post: Row) -> list[str]:
    return post.get("only", list(LOCALES))


def _toggle(likes: set[tuple[int, int]], like: tuple[int, int]) -> int:
    """Adds or takes back a like, and answers by how much the count changes."""
    if like in likes:
        likes.remove(like)
        return -1
    likes.add(like)
    return 1
