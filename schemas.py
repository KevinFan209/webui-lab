from datetime import datetime

from pydantic import BaseModel, EmailStr, Field


class UserCreate(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class UserLogin(BaseModel):
    username: str
    password: str


class WhitelistApply(BaseModel):
    minecraft_id: str
    note: str = Field(default="", max_length=255)


class ChatMessageCreate(BaseModel):
    message: str = Field(max_length=500)


class FriendAdd(BaseModel):
    friend_username: str = Field(min_length=1, max_length=50)


class GroupCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)


class GroupJoin(BaseModel):
    group_name: str = Field(min_length=1, max_length=100)


class TradePostCreate(BaseModel):
    offer_item: str = Field(max_length=100)
    want_item: str = Field(max_length=100)
    note: str = Field(default="", max_length=255)


class MinecraftUsernameUpdate(BaseModel):
    minecraft_username: str = Field(min_length=3, max_length=16, pattern=r"^[A-Za-z0-9_]+$")


class WhitelistReview(BaseModel):
    index: int
    status: str


class GroupMessageCreate(BaseModel):
    message: str = Field(max_length=500)


class DirectMessageCreate(BaseModel):
    message: str = Field(max_length=500)


class AnnouncementCreate(BaseModel):
    title: str = Field(min_length=1, max_length=100)
    content: str = Field(min_length=1)


class SuggestionCreate(BaseModel):
    title: str = Field(min_length=1, max_length=100)
    content: str = Field(min_length=1)


class SuggestionStatusUpdate(BaseModel):
    status: str


class ProfileUpdate(BaseModel):
    bio: str = Field(default="", max_length=255)


class EventCreate(BaseModel):
    title: str = Field(min_length=1, max_length=100)
    description: str = Field(default="")
    location: str = Field(default="", max_length=100)
    event_time: datetime
