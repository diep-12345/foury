from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models.user_address import UserAddress


def get_addresses_by_user(db: Session, user_id: int):
    statement = (
        select(UserAddress)
        .where(UserAddress.user_id == user_id)
        .order_by(
            UserAddress.is_default.desc(),
            UserAddress.address_id.asc()
        )
    )

    return list(db.scalars(statement).all())


def get_addresses_for_update(db: Session, user_id: int):
    statement = (
        select(UserAddress)
        .where(UserAddress.user_id == user_id)
        .order_by(UserAddress.address_id)
        .with_for_update()
    )

    return list(db.scalars(statement).all())


def get_address_by_id(db: Session, address_id: int, user_id: int):
    statement = select(UserAddress).where(
        UserAddress.address_id == address_id,
        UserAddress.user_id == user_id
    )

    return db.scalar(statement)


def create_address(db: Session, address: UserAddress):
    db.add(address)
    db.flush()
    return address


def update_address_fields(address: UserAddress, data: dict):
    for key, value in data.items():
        setattr(address, key, value)

    return address


def unset_default_addresses(db: Session, user_id: int):
    db.execute(
        update(UserAddress)
        .where(UserAddress.user_id == user_id)
        .values(is_default=False)
    )


def delete_address(db: Session, address: UserAddress):
    db.delete(address)


def set_default_address(address: UserAddress):
    address.is_default = True
    return address