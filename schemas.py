from pydantic import BaseModel


class UserCreate(BaseModel):
    username: str
    email: str
    password: str


class UserLogin(BaseModel):
    username: str
    password: str


class WhitelistApply(BaseModel):
    minecraft_id: str
    note: str = ""


class ChatMessageCreate(BaseModel):
    username: str
    message: str


class FriendAdd(BaseModel):
    username: str
    friend_username: str


class GroupCreate(BaseModel):
    username: str
    name: str


class GroupJoin(BaseModel):
    username: str
    group_name: str


class TradePostCreate(BaseModel):
    username: str
    offer_item: str
    want_item: str
    note: str = ""


class WhitelistReview(BaseModel):
    index: int
    status: str
