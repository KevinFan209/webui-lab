import json
import os
import re
import secrets
import uuid
from datetime import datetime, timezone
from typing import Optional

import httpx
from fastapi import Cookie, Depends, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.exceptions import HTTPException as FastAPIHTTPException, RequestValidationError
from fastapi.responses import JSONResponse, RedirectResponse, Response
from fastapi.staticfiles import StaticFiles
from mcstatus import JavaServer
from sqlalchemy import and_, or_
from sqlalchemy.orm import Session
import database, models
import schemas
from passlib.context import CryptContext

database.Base.metadata.create_all(bind=database.engine)

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

BLUEMAP_BASE_URL = "http://192.168.0.109:8100"
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").lower() == "true"
SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7  # 7 天

BUILDS_UPLOAD_DIR = os.path.join("data", "uploads", "builds")
ALLOWED_BUILD_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
MAX_BUILD_IMAGE_BYTES = 5 * 1024 * 1024  # 5MB
os.makedirs(BUILDS_UPLOAD_DIR, exist_ok=True)

app = FastAPI(
    docs_url="/api/docs",
    root_path=os.getenv("ROOT_PATH", "")
)
app.mount("/uploads", StaticFiles(directory=os.path.join("data", "uploads")), name="uploads")


@app.exception_handler(FastAPIHTTPException)
async def http_exception_handler(request: Request, exc: FastAPIHTTPException):
    return JSONResponse(status_code=exc.status_code, content={"error": exc.detail})


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    first_error = exc.errors()[0]
    field = first_error["loc"][-1]
    return JSONResponse(
        status_code=422,
        content={"error": f"{field}: {first_error['msg']}"},
    )


def require_login(
    session_token: Optional[str] = Cookie(default=None),
    db: Session = Depends(database.get_db),
) -> models.User:
    if session_token is None:
        raise HTTPException(status_code=401, detail="請先登入")

    user_session = (
        db.query(models.UserSession)
        .filter(models.UserSession.session_token == session_token)
        .first()
    )
    if user_session is None:
        raise HTTPException(status_code=401, detail="請先登入")

    user = db.query(models.User).filter(models.User.id == user_session.user_id).first()
    if user is None:
        raise HTTPException(status_code=401, detail="請先登入")

    return user


def require_admin(current_user: models.User = Depends(require_login)) -> models.User:
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="需要管理員權限")
    return current_user


@app.get("/api/me")
def get_me(current_user: models.User = Depends(require_login)):
    return {
        "username": current_user.username,
        "role": current_user.role,
        "minecraft_username": current_user.minecraft_username,
    }


@app.put("/api/me/minecraft-username")
def set_my_minecraft_username(
    payload: schemas.MinecraftUsernameUpdate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_login),
):
    current_user.minecraft_username = payload.minecraft_username
    db.commit()
    return {"minecraft_username": current_user.minecraft_username}


@app.post("/api/register")
def register_user(
    user: schemas.UserCreate,
    db: Session = Depends(database.get_db),
):
    if db.query(models.User).filter(models.User.username == user.username).first():
        return JSONResponse(
            status_code=400,
            content={"error": "使用者名稱已被使用"},
        )

    if db.query(models.User).filter(models.User.email == user.email).first():
        return JSONResponse(
            status_code=400,
            content={"error": "Email已被使用"},
        )

    new_user = models.User(
        username=user.username,
        email=user.email,
        hashed_password=pwd_context.hash(user.password),
    )
    db.add(new_user)
    db.commit()
    return {"message": "註冊成功"}


@app.post("/api/login")
def login_user(
    user: schemas.UserLogin,
    db: Session = Depends(database.get_db),
):
    existing_user = (
        db.query(models.User)
        .filter(models.User.username == user.username)
        .first()
    )
    if existing_user is None or not pwd_context.verify(
        user.password,
        existing_user.hashed_password,
    ):
        return JSONResponse(
            status_code=400,
            content={"error": "帳號或密碼錯誤"},
        )

    session_token = secrets.token_urlsafe(32)
    db.add(models.UserSession(session_token=session_token, user_id=existing_user.id))
    db.commit()

    response = JSONResponse(content={"message": "登入成功"})
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="lax",
        max_age=SESSION_MAX_AGE_SECONDS,
    )
    return response


@app.post("/api/logout")
def logout_user(
    session_token: Optional[str] = Cookie(default=None),
    db: Session = Depends(database.get_db),
):
    if session_token is not None:
        db.query(models.UserSession).filter(
            models.UserSession.session_token == session_token
        ).delete()
        db.commit()

    response = JSONResponse(content={"message": "已登出"})
    response.delete_cookie("session_token")
    return response


@app.get("/api/status")
def get_server_status(current_user: models.User = Depends(require_login)):
    try:
        server = JavaServer.lookup("schmidt-lawsuits.tun.ply.gg")
        status = server.status()
        players = (
            [{"username": player.name, "uuid": player.id} for player in status.players.sample]
            if status.players.sample
            else []
        )
        return {
            "online": True,
            "players_online": status.players.online,
            "players_max": status.players.max,
            "motd": status.description,
            "version": status.version.name,
            "players": players,
        }
    except Exception:
        return {"online": False}


@app.post("/api/whitelist-apply")
def apply_for_whitelist(
    application: schemas.WhitelistApply,
    current_user: models.User = Depends(require_login),
):
    if not re.fullmatch(r"[A-Za-z0-9_]{3,16}", application.minecraft_id):
        return JSONResponse(
            status_code=400,
            content={"error": "Minecraft ID 格式錯誤（3-16字元，只能英數字與底線）"},
        )

    os.makedirs("data", exist_ok=True)
    requests_path = os.path.join("data", "whitelist_requests.json")
    if os.path.exists(requests_path):
        with open(requests_path, encoding="utf-8") as requests_file:
            requests = json.load(requests_file)
    else:
        requests = []

    requests.append(
        {
            "minecraft_id": application.minecraft_id,
            "note": application.note,
            "submitted_at": datetime.now(timezone.utc).isoformat(),
        }
    )
    with open(requests_path, "w", encoding="utf-8") as requests_file:
        json.dump(requests, requests_file, ensure_ascii=False, indent=4)

    return {"message": "申請已送出，等待審核"}


@app.get("/api/chat")
def get_chat_messages(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_login),
):
    messages = (
        db.query(models.ChatMessage)
        .order_by(models.ChatMessage.created_at.desc(), models.ChatMessage.id.desc())
        .limit(50)
        .all()
    )
    return [
        {
            "username": chat_message.username,
            "message": chat_message.message,
            "created_at": chat_message.created_at.isoformat(),
        }
        for chat_message in reversed(messages)
    ]


@app.post("/api/chat")
def create_chat_message(
    chat_message: schemas.ChatMessageCreate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_login),
):
    message = chat_message.message.strip()
    if not message:
        return JSONResponse(
            status_code=400,
            content={"error": "訊息不能是空的"},
        )

    new_message = models.ChatMessage(
        username=current_user.username,
        message=message,
    )
    db.add(new_message)
    db.commit()
    return {"message": "已送出"}


@app.post("/api/friends/add")
def add_friend(
    friendship: schemas.FriendAdd,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_login),
):
    if current_user.username == friendship.friend_username:
        return JSONResponse(
            status_code=400,
            content={"error": "不能把自己加為好友"},
        )

    friend = (
        db.query(models.User)
        .filter(models.User.username == friendship.friend_username)
        .first()
    )
    if friend is None:
        return JSONResponse(
            status_code=400,
            content={"error": "找不到使用者"},
        )

    existing_friendship = (
        db.query(models.Friendship)
        .filter(
            models.Friendship.user_id == current_user.id,
            models.Friendship.friend_id == friend.id,
        )
        .first()
    )
    if existing_friendship is not None:
        return JSONResponse(
            status_code=400,
            content={"error": "已經是好友"},
        )

    db.add_all(
        [
            models.Friendship(user_id=current_user.id, friend_id=friend.id),
            models.Friendship(user_id=friend.id, friend_id=current_user.id),
        ]
    )
    db.commit()
    return {"message": "已新增好友"}


@app.get("/api/friends")
def get_friends(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_login),
):
    friend_ids = [
        friendship.friend_id
        for friendship in db.query(models.Friendship)
        .filter(models.Friendship.user_id == current_user.id)
        .all()
    ]
    friends = db.query(models.User).filter(models.User.id.in_(friend_ids)).all()
    return [
        {"username": friend.username, "minecraft_username": friend.minecraft_username}
        for friend in friends
    ]


@app.get("/api/friends/map-locations")
async def get_friends_map_locations(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_login),
):
    friend_ids = [
        friendship.friend_id
        for friendship in db.query(models.Friendship)
        .filter(models.Friendship.user_id == current_user.id)
        .all()
    ]
    friends = db.query(models.User).filter(models.User.id.in_(friend_ids)).all()
    friends_by_mc_name = {
        friend.minecraft_username.lower(): friend.username
        for friend in friends
        if friend.minecraft_username
    }
    if not friends_by_mc_name:
        return []

    locations_by_mc_name = {}
    try:
        async with httpx.AsyncClient() as client:
            settings_response = await client.get(f"{BLUEMAP_BASE_URL}/settings.json", timeout=5)
            map_ids = settings_response.json().get("maps", [])

            for map_id in map_ids:
                players_response = await client.get(
                    f"{BLUEMAP_BASE_URL}/maps/{map_id}/live/players.json", timeout=5
                )
                for player in players_response.json().get("players", []):
                    if player.get("foreign"):
                        continue
                    name_lower = player["name"].lower()
                    if name_lower in friends_by_mc_name:
                        locations_by_mc_name[name_lower] = {
                            "friend_username": friends_by_mc_name[name_lower],
                            "minecraft_username": player["name"],
                            "map": map_id,
                            "x": round(player["position"]["x"]),
                            "y": round(player["position"]["y"]),
                            "z": round(player["position"]["z"]),
                        }
    except Exception:
        return []

    return list(locations_by_mc_name.values())


@app.get("/api/groups")
def get_groups(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_login),
):
    group_ids = [
        membership.group_id
        for membership in db.query(models.GroupMember)
        .filter(models.GroupMember.user_id == current_user.id)
        .all()
    ]
    groups = db.query(models.Group).filter(models.Group.id.in_(group_ids)).all()
    return [{"id": group.id, "name": group.name} for group in groups]


@app.post("/api/groups/create")
def create_group(
    group: schemas.GroupCreate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_login),
):
    existing_group = (
        db.query(models.Group)
        .filter(models.Group.name == group.name)
        .first()
    )
    if existing_group is not None:
        return JSONResponse(
            status_code=400,
            content={"error": "群組名稱已被使用"},
        )

    new_group = models.Group(name=group.name, created_by=current_user.id)
    db.add(new_group)
    db.commit()
    db.refresh(new_group)

    db.add(models.GroupMember(group_id=new_group.id, user_id=current_user.id))
    db.commit()
    return {"message": "群組已建立"}


@app.post("/api/groups/join")
def join_group(
    membership: schemas.GroupJoin,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_login),
):
    group = (
        db.query(models.Group)
        .filter(models.Group.name == membership.group_name)
        .first()
    )
    if group is None:
        return JSONResponse(
            status_code=400,
            content={"error": "找不到群組"},
        )

    existing_membership = (
        db.query(models.GroupMember)
        .filter(
            models.GroupMember.group_id == group.id,
            models.GroupMember.user_id == current_user.id,
        )
        .first()
    )
    if existing_membership is not None:
        return JSONResponse(
            status_code=400,
            content={"error": "已經加入這個群組"},
        )

    db.add(models.GroupMember(group_id=group.id, user_id=current_user.id))
    db.commit()
    return {"message": "已加入群組"}


@app.get("/api/groups/{group_id}/messages")
def get_group_messages(
    group_id: int,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_login),
):
    membership = (
        db.query(models.GroupMember)
        .filter(
            models.GroupMember.group_id == group_id,
            models.GroupMember.user_id == current_user.id,
        )
        .first()
    )
    if membership is None:
        raise HTTPException(status_code=403, detail="你不是這個群組的成員")

    messages = (
        db.query(models.GroupMessage)
        .filter(models.GroupMessage.group_id == group_id)
        .order_by(models.GroupMessage.created_at.desc(), models.GroupMessage.id.desc())
        .limit(50)
        .all()
    )
    return [
        {
            "username": message.username,
            "message": message.message,
            "created_at": message.created_at.isoformat(),
        }
        for message in reversed(messages)
    ]


@app.post("/api/groups/{group_id}/messages")
def create_group_message(
    group_id: int,
    chat_message: schemas.GroupMessageCreate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_login),
):
    membership = (
        db.query(models.GroupMember)
        .filter(
            models.GroupMember.group_id == group_id,
            models.GroupMember.user_id == current_user.id,
        )
        .first()
    )
    if membership is None:
        raise HTTPException(status_code=403, detail="你不是這個群組的成員")

    message = chat_message.message.strip()
    if not message:
        return JSONResponse(
            status_code=400,
            content={"error": "訊息不能是空的"},
        )

    db.add(
        models.GroupMessage(
            group_id=group_id,
            username=current_user.username,
            message=message,
        )
    )
    db.commit()
    return {"message": "已送出"}


@app.get("/api/friends/{friend_username}/messages")
def get_direct_messages(
    friend_username: str,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_login),
):
    friend = (
        db.query(models.User)
        .filter(models.User.username == friend_username)
        .first()
    )
    if friend is None:
        raise HTTPException(status_code=404, detail="找不到使用者")

    is_friend = (
        db.query(models.Friendship)
        .filter(
            models.Friendship.user_id == current_user.id,
            models.Friendship.friend_id == friend.id,
        )
        .first()
    )
    if is_friend is None:
        raise HTTPException(status_code=403, detail="還不是好友，無法私訊")

    messages = (
        db.query(models.DirectMessage)
        .filter(
            or_(
                and_(
                    models.DirectMessage.sender_id == current_user.id,
                    models.DirectMessage.receiver_id == friend.id,
                ),
                and_(
                    models.DirectMessage.sender_id == friend.id,
                    models.DirectMessage.receiver_id == current_user.id,
                ),
            )
        )
        .order_by(models.DirectMessage.created_at.desc(), models.DirectMessage.id.desc())
        .limit(50)
        .all()
    )
    return [
        {
            "username": message.sender_username,
            "message": message.message,
            "created_at": message.created_at.isoformat(),
        }
        for message in reversed(messages)
    ]


@app.post("/api/friends/{friend_username}/messages")
def create_direct_message(
    friend_username: str,
    chat_message: schemas.DirectMessageCreate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_login),
):
    friend = (
        db.query(models.User)
        .filter(models.User.username == friend_username)
        .first()
    )
    if friend is None:
        raise HTTPException(status_code=404, detail="找不到使用者")

    is_friend = (
        db.query(models.Friendship)
        .filter(
            models.Friendship.user_id == current_user.id,
            models.Friendship.friend_id == friend.id,
        )
        .first()
    )
    if is_friend is None:
        raise HTTPException(status_code=403, detail="還不是好友，無法私訊")

    message = chat_message.message.strip()
    if not message:
        return JSONResponse(
            status_code=400,
            content={"error": "訊息不能是空的"},
        )

    db.add(
        models.DirectMessage(
            sender_id=current_user.id,
            receiver_id=friend.id,
            sender_username=current_user.username,
            message=message,
        )
    )
    db.commit()
    return {"message": "已送出"}


@app.get("/api/trade-posts")
def get_trade_posts(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_login),
):
    posts = (
        db.query(models.TradePost)
        .order_by(models.TradePost.created_at.desc(), models.TradePost.id.desc())
        .limit(100)
        .all()
    )
    return [
        {
            "username": post.username,
            "offer_item": post.offer_item,
            "want_item": post.want_item,
            "note": post.note,
            "created_at": post.created_at.isoformat(),
        }
        for post in posts
    ]


@app.post("/api/trade-posts")
def create_trade_post(
    trade_post: schemas.TradePostCreate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_login),
):
    offer_item = trade_post.offer_item.strip()
    want_item = trade_post.want_item.strip()
    if not offer_item or not want_item:
        return JSONResponse(
            status_code=400,
            content={"error": "提供物品與想要物品都不能是空的"},
        )

    new_post = models.TradePost(
        username=current_user.username,
        offer_item=offer_item,
        want_item=want_item,
        note=trade_post.note.strip(),
    )
    db.add(new_post)
    db.commit()
    return {"message": "已張貼交易貼文"}


@app.get("/api/whitelist-requests")
def get_whitelist_requests(current_user: models.User = Depends(require_admin)):
    requests_path = os.path.join("data", "whitelist_requests.json")
    if not os.path.exists(requests_path):
        return []

    with open(requests_path, encoding="utf-8") as requests_file:
        requests = json.load(requests_file)

    return [
        {
            "index": index,
            "minecraft_id": request["minecraft_id"],
            "note": request.get("note", ""),
            "submitted_at": request["submitted_at"],
            "status": request.get("status", "pending"),
        }
        for index, request in enumerate(requests)
    ]


@app.post("/api/whitelist-requests/review")
def review_whitelist_request(
    review: schemas.WhitelistReview,
    current_user: models.User = Depends(require_admin),
):
    if review.status not in ("pending", "approved", "rejected", "blacklisted"):
        return JSONResponse(
            status_code=400,
            content={"error": "狀態只能是 pending、approved、rejected 或 blacklisted"},
        )

    requests_path = os.path.join("data", "whitelist_requests.json")
    if not os.path.exists(requests_path):
        return JSONResponse(
            status_code=400,
            content={"error": "找不到申請"},
        )

    with open(requests_path, encoding="utf-8") as requests_file:
        requests = json.load(requests_file)

    if review.index < 0 or review.index >= len(requests):
        return JSONResponse(
            status_code=400,
            content={"error": "找不到申請"},
        )

    requests[review.index]["status"] = review.status
    with open(requests_path, "w", encoding="utf-8") as requests_file:
        json.dump(requests, requests_file, ensure_ascii=False, indent=4)

    return {"message": "審核結果已更新"}


@app.get("/api/announcements")
def get_announcements(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_login),
):
    announcements = (
        db.query(models.Announcement)
        .order_by(models.Announcement.created_at.desc(), models.Announcement.id.desc())
        .limit(50)
        .all()
    )
    return [
        {
            "id": announcement.id,
            "title": announcement.title,
            "content": announcement.content,
            "author_username": announcement.author_username,
            "created_at": announcement.created_at.isoformat(),
        }
        for announcement in announcements
    ]


@app.post("/api/announcements")
def create_announcement(
    announcement: schemas.AnnouncementCreate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_admin),
):
    title = announcement.title.strip()
    content = announcement.content.strip()
    if not title or not content:
        return JSONResponse(
            status_code=400,
            content={"error": "標題與內容都不能是空的"},
        )

    new_announcement = models.Announcement(
        title=title,
        content=content,
        author_username=current_user.username,
    )
    db.add(new_announcement)
    db.commit()
    return {"message": "公告已發佈"}


@app.delete("/api/announcements/{announcement_id}")
def delete_announcement(
    announcement_id: int,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_admin),
):
    announcement = (
        db.query(models.Announcement)
        .filter(models.Announcement.id == announcement_id)
        .first()
    )
    if announcement is None:
        raise HTTPException(status_code=404, detail="找不到公告")

    db.delete(announcement)
    db.commit()
    return {"message": "公告已刪除"}


@app.get("/api/suggestions")
def get_suggestions(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_login),
):
    suggestions = (
        db.query(models.Suggestion)
        .order_by(models.Suggestion.created_at.desc(), models.Suggestion.id.desc())
        .limit(100)
        .all()
    )

    suggestion_ids = [suggestion.id for suggestion in suggestions]
    votes = (
        db.query(models.SuggestionVote)
        .filter(models.SuggestionVote.suggestion_id.in_(suggestion_ids))
        .all()
    )
    vote_counts: dict[int, int] = {}
    voted_suggestion_ids: set[int] = set()
    for vote in votes:
        vote_counts[vote.suggestion_id] = vote_counts.get(vote.suggestion_id, 0) + 1
        if vote.user_id == current_user.id:
            voted_suggestion_ids.add(vote.suggestion_id)

    return [
        {
            "id": suggestion.id,
            "username": suggestion.username,
            "title": suggestion.title,
            "content": suggestion.content,
            "status": suggestion.status,
            "created_at": suggestion.created_at.isoformat(),
            "vote_count": vote_counts.get(suggestion.id, 0),
            "voted_by_me": suggestion.id in voted_suggestion_ids,
        }
        for suggestion in suggestions
    ]


@app.post("/api/suggestions")
def create_suggestion(
    suggestion: schemas.SuggestionCreate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_login),
):
    title = suggestion.title.strip()
    content = suggestion.content.strip()
    if not title or not content:
        return JSONResponse(
            status_code=400,
            content={"error": "標題與內容都不能是空的"},
        )

    new_suggestion = models.Suggestion(
        username=current_user.username,
        title=title,
        content=content,
    )
    db.add(new_suggestion)
    db.commit()
    return {"message": "提案已送出"}


@app.post("/api/suggestions/{suggestion_id}/vote")
def toggle_suggestion_vote(
    suggestion_id: int,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_login),
):
    suggestion = (
        db.query(models.Suggestion)
        .filter(models.Suggestion.id == suggestion_id)
        .first()
    )
    if suggestion is None:
        raise HTTPException(status_code=404, detail="找不到提案")

    existing_vote = (
        db.query(models.SuggestionVote)
        .filter(
            models.SuggestionVote.suggestion_id == suggestion_id,
            models.SuggestionVote.user_id == current_user.id,
        )
        .first()
    )

    if existing_vote is not None:
        db.delete(existing_vote)
        db.commit()
        return {"message": "已取消投票", "voted": False}

    db.add(models.SuggestionVote(suggestion_id=suggestion_id, user_id=current_user.id))
    db.commit()
    return {"message": "已投票", "voted": True}


@app.post("/api/suggestions/{suggestion_id}/status")
def update_suggestion_status(
    suggestion_id: int,
    status_update: schemas.SuggestionStatusUpdate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_admin),
):
    if status_update.status not in ("open", "accepted", "rejected"):
        return JSONResponse(
            status_code=400,
            content={"error": "狀態只能是 open、accepted 或 rejected"},
        )

    suggestion = (
        db.query(models.Suggestion)
        .filter(models.Suggestion.id == suggestion_id)
        .first()
    )
    if suggestion is None:
        raise HTTPException(status_code=404, detail="找不到提案")

    suggestion.status = status_update.status
    db.commit()
    return {"message": "狀態已更新"}


@app.get("/api/events")
def get_events(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_login),
):
    events = db.query(models.Event).order_by(models.Event.event_time.asc()).all()

    event_ids = [event.id for event in events]
    signups = (
        db.query(models.EventSignup)
        .filter(models.EventSignup.event_id.in_(event_ids))
        .all()
    )
    signup_counts: dict[int, int] = {}
    signed_up_event_ids: set[int] = set()
    for signup in signups:
        signup_counts[signup.event_id] = signup_counts.get(signup.event_id, 0) + 1
        if signup.user_id == current_user.id:
            signed_up_event_ids.add(signup.event_id)

    return [
        {
            "id": event.id,
            "title": event.title,
            "description": event.description,
            "location": event.location,
            "event_time": event.event_time.isoformat(),
            "created_by": event.created_by,
            "signup_count": signup_counts.get(event.id, 0),
            "signed_up_by_me": event.id in signed_up_event_ids,
        }
        for event in events
    ]


@app.post("/api/events")
def create_event(
    event: schemas.EventCreate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_admin),
):
    title = event.title.strip()
    if not title:
        return JSONResponse(
            status_code=400,
            content={"error": "標題不能是空的"},
        )

    new_event = models.Event(
        title=title,
        description=event.description.strip(),
        location=event.location.strip(),
        event_time=event.event_time,
        created_by=current_user.username,
    )
    db.add(new_event)
    db.commit()
    return {"message": "活動已建立"}


@app.post("/api/events/{event_id}/signup")
def toggle_event_signup(
    event_id: int,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_login),
):
    event = db.query(models.Event).filter(models.Event.id == event_id).first()
    if event is None:
        raise HTTPException(status_code=404, detail="找不到活動")

    existing_signup = (
        db.query(models.EventSignup)
        .filter(
            models.EventSignup.event_id == event_id,
            models.EventSignup.user_id == current_user.id,
        )
        .first()
    )

    if existing_signup is not None:
        db.delete(existing_signup)
        db.commit()
        return {"message": "已取消報名", "signed_up": False}

    db.add(
        models.EventSignup(
            event_id=event_id,
            user_id=current_user.id,
            username=current_user.username,
        )
    )
    db.commit()
    return {"message": "已報名", "signed_up": True}


@app.delete("/api/events/{event_id}")
def delete_event(
    event_id: int,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_admin),
):
    event = db.query(models.Event).filter(models.Event.id == event_id).first()
    if event is None:
        raise HTTPException(status_code=404, detail="找不到活動")

    db.query(models.EventSignup).filter(models.EventSignup.event_id == event_id).delete()
    db.delete(event)
    db.commit()
    return {"message": "活動已取消"}


@app.get("/api/users/{username}/profile")
def get_user_profile(
    username: str,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_login),
):
    user = db.query(models.User).filter(models.User.username == username).first()
    if user is None:
        raise HTTPException(status_code=404, detail="找不到使用者")

    return {
        "username": user.username,
        "minecraft_username": user.minecraft_username,
        "bio": user.bio or "",
        "role": user.role,
        "created_at": user.created_at.isoformat(),
    }


@app.put("/api/me/profile")
def update_my_profile(
    profile: schemas.ProfileUpdate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_login),
):
    current_user.bio = profile.bio.strip()
    db.commit()
    return {"bio": current_user.bio}


@app.get("/api/builds")
def get_builds(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_login),
):
    builds = (
        db.query(models.Build)
        .order_by(models.Build.created_at.desc(), models.Build.id.desc())
        .limit(100)
        .all()
    )

    build_ids = [build.id for build in builds]
    likes = (
        db.query(models.BuildLike)
        .filter(models.BuildLike.build_id.in_(build_ids))
        .all()
    )
    like_counts: dict[int, int] = {}
    liked_build_ids: set[int] = set()
    for like in likes:
        like_counts[like.build_id] = like_counts.get(like.build_id, 0) + 1
        if like.user_id == current_user.id:
            liked_build_ids.add(like.build_id)

    return [
        {
            "id": build.id,
            "username": build.username,
            "title": build.title,
            "description": build.description,
            "image_path": build.image_path,
            "created_at": build.created_at.isoformat(),
            "like_count": like_counts.get(build.id, 0),
            "liked_by_me": build.id in liked_build_ids,
            "can_delete": current_user.role == "admin" or current_user.username == build.username,
        }
        for build in builds
    ]


@app.post("/api/builds")
async def create_build(
    title: str = Form(..., max_length=100),
    description: str = Form(default=""),
    image: UploadFile = File(...),
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_login),
):
    title = title.strip()
    if not title:
        return JSONResponse(
            status_code=400,
            content={"error": "標題不能是空的"},
        )

    extension = os.path.splitext(image.filename or "")[1].lower()
    if extension not in ALLOWED_BUILD_IMAGE_EXTENSIONS:
        return JSONResponse(
            status_code=400,
            content={"error": "圖片格式只能是 jpg、jpeg、png、webp 或 gif"},
        )

    image_bytes = await image.read()
    if len(image_bytes) > MAX_BUILD_IMAGE_BYTES:
        return JSONResponse(
            status_code=400,
            content={"error": "圖片大小不能超過 5MB"},
        )

    stored_filename = f"{uuid.uuid4().hex}{extension}"
    stored_path = os.path.join(BUILDS_UPLOAD_DIR, stored_filename)
    with open(stored_path, "wb") as stored_file:
        stored_file.write(image_bytes)

    new_build = models.Build(
        username=current_user.username,
        title=title,
        description=description.strip(),
        image_path=f"/uploads/builds/{stored_filename}",
    )
    db.add(new_build)
    db.commit()
    return {"message": "作品已上傳"}


@app.post("/api/builds/{build_id}/like")
def toggle_build_like(
    build_id: int,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_login),
):
    build = db.query(models.Build).filter(models.Build.id == build_id).first()
    if build is None:
        raise HTTPException(status_code=404, detail="找不到作品")

    existing_like = (
        db.query(models.BuildLike)
        .filter(
            models.BuildLike.build_id == build_id,
            models.BuildLike.user_id == current_user.id,
        )
        .first()
    )

    if existing_like is not None:
        db.delete(existing_like)
        db.commit()
        return {"message": "已取消按讚", "liked": False}

    db.add(models.BuildLike(build_id=build_id, user_id=current_user.id))
    db.commit()
    return {"message": "已按讚", "liked": True}


@app.delete("/api/builds/{build_id}")
def delete_build(
    build_id: int,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(require_login),
):
    build = db.query(models.Build).filter(models.Build.id == build_id).first()
    if build is None:
        raise HTTPException(status_code=404, detail="找不到作品")

    if current_user.role != "admin" and current_user.username != build.username:
        raise HTTPException(status_code=403, detail="沒有權限刪除這個作品")

    full_path = os.path.join(BUILDS_UPLOAD_DIR, os.path.basename(build.image_path))
    if os.path.exists(full_path):
        os.remove(full_path)

    db.query(models.BuildLike).filter(models.BuildLike.build_id == build_id).delete()
    db.delete(build)
    db.commit()
    return {"message": "作品已刪除"}


@app.get("/map")
async def proxy_bluemap_root(current_user: models.User = Depends(require_login)):
    return RedirectResponse(url="/map/")


@app.get("/map/{path:path}")
async def proxy_bluemap(
    path: str,
    request: Request,
    current_user: models.User = Depends(require_login),
):
    target_url = f"{BLUEMAP_BASE_URL}/{path}"
    try:
        async with httpx.AsyncClient() as client:
            upstream_response = await client.get(
                target_url,
                params=request.query_params,
                timeout=10,
            )
    except httpx.RequestError:
        return JSONResponse(
            status_code=502,
            content={"error": "無法連線到地圖伺服器"},
        )

    return Response(
        content=upstream_response.content,
        status_code=upstream_response.status_code,
        media_type=upstream_response.headers.get("content-type"),
    )


app.mount("/", StaticFiles(directory="sites", html=True), name="sites")
