from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class AddressCreate(BaseModel):
    receiver_name: str = Field(min_length=1, max_length=100)
    receiver_phone: str = Field(min_length=9, max_length=20)
    province: str = Field(min_length=1, max_length=100)
    district: str = Field(min_length=1, max_length=100)
    ward: str = Field(min_length=1, max_length=100)
    street_address: str = Field(min_length=1)
    is_default: bool = False


class AddressUpdate(BaseModel):
    receiver_name: str | None = Field(default=None, min_length=1, max_length=100)
    receiver_phone: str | None = Field(default=None, min_length=9, max_length=20)
    province: str | None = Field(default=None, min_length=1, max_length=100)
    district: str | None = Field(default=None, min_length=1, max_length=100)
    ward: str | None = Field(default=None, min_length=1, max_length=100)
    street_address: str | None = Field(default=None, min_length=1)
    is_default: bool | None = None


class AddressResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    address_id: int
    user_id: int
    receiver_name: str
    receiver_phone: str
    province: str
    district: str
    ward: str
    street_address: str
    is_default: bool


class AddressListResponse(BaseModel):
    items: list[AddressResponse]
    total: int


class AddressDeleteResponse(BaseModel):
    message: str


class AddressDefaultResponse(BaseModel):
    message: str
    address_id: int
    is_default: bool