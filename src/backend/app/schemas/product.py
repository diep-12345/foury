
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field, ConfigDict, model_validator


# =========================
# PRODUCT VARIANT
# =========================

class ProductVariantCreate(BaseModel):
    size: str = Field(min_length=1, max_length=10)
    color: str = Field(min_length=1, max_length=50)
    sku: str = Field(min_length=1, max_length=50)
    stock_quantity: int = Field(default=0, ge=0)


class ProductVariantResponse(BaseModel):
    variant_id: int
    size: str
    color: str
    sku: str
    stock_quantity: int

    model_config = ConfigDict(from_attributes=True)


# =========================
# PRODUCT IMAGE
# =========================

class ProductImageCreate(BaseModel):
    image_url: str = Field(min_length=1)
    is_primary: bool = False
    color: str | None = Field(default=None, max_length=50)


class ProductImageResponse(BaseModel):
    image_id: int
    image_url: str
    is_primary: bool
    color: str | None

    model_config = ConfigDict(from_attributes=True)


# =========================
# PRODUCT
# =========================

class ProductCreate(BaseModel):
    name: str = Field(min_length=2, max_length=255)
    description: str | None = None
    category_id: int = Field(gt=0)
    base_price: Decimal = Field(ge=0)
    sale_price: Decimal | None = Field(default=None, ge=0)
    variants: list[ProductVariantCreate] = Field(default_factory=list)
    images: list[ProductImageCreate] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_sale_price(self):
        if (
            self.sale_price is not None
            and self.sale_price > self.base_price
        ):
            raise ValueError("Giá khuyến mãi không được lớn hơn giá gốc")
        return self


class ProductUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=255)
    description: str | None = None
    category_id: int | None = Field(default=None, gt=0)
    base_price: Decimal | None = Field(default=None, ge=0)
    sale_price: Decimal | None = Field(default=None, ge=0)
    status: Literal["active", "hidden", "out_of_stock"] | None = None


class ProductResponse(BaseModel):
    product_id: int
    category_id: int
    name: str
    description: str | None
    base_price: Decimal
    sale_price: Decimal | None
    status: str
    is_favorite: bool = False
    variants: list[ProductVariantResponse] = Field(default_factory=list)
    images: list[ProductImageResponse] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)


class ProductListResponse(BaseModel):
    items: list[ProductResponse]
    total: int
    page: int
    limit: int
