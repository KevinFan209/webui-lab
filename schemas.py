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
    message: str


class FriendAdd(BaseModel):
    friend_username: str


class GroupCreate(BaseModel):
    name: str


class GroupJoin(BaseModel):
    group_name: str


class TradePostCreate(BaseModel):
    offer_item: str
    want_item: str
    note: str = ""


class WhitelistReview(BaseModel):
    index: int
    status: str
