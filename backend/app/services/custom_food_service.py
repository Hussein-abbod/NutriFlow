"""
The user's own foods: list, create, change and delete. Every query is scoped to the
authenticated user, and another user's food answers 404 like a missing one (no probing).
"""

from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.custom_food import CustomFood, CustomFoodIngredient
from app.models.user import User
from app.schemas.custom_food import MAX_CUSTOM_FOODS, CustomFoodIn


def list_foods(db: Session, user: User) -> list[CustomFood]:
    """The user's foods, A to Z."""
    return (
        db.query(CustomFood)
        .filter(CustomFood.user_id == user.id)
        .order_by(func.lower(CustomFood.name), CustomFood.id)
        .all()
    )


def _own_food(db: Session, user: User, food_id: int) -> CustomFood:
    food = (
        db.query(CustomFood)
        .filter(CustomFood.id == food_id, CustomFood.user_id == user.id)
        .first()
    )
    if not food:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Food not found.")
    return food


def _ensure_unique_name(
    db: Session, user: User, name: str, except_id: Optional[int] = None
) -> None:
    query = db.query(CustomFood.id).filter(
        CustomFood.user_id == user.id, func.lower(CustomFood.name) == name.lower()
    )
    if except_id is not None:
        query = query.filter(CustomFood.id != except_id)
    if query.first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f'You already have a food called "{name}".',
        )


def _apply(food: CustomFood, data: CustomFoodIn) -> None:
    """Copy the form onto the food; a recipe's ingredients replace the old ones."""
    for field, value in data.model_dump(exclude={"ingredients"}).items():
        setattr(food, field, value)
    food.ingredients = [
        CustomFoodIngredient(position=position, **ingredient.model_dump())
        for position, ingredient in enumerate(data.ingredients or [])
    ]


def create_food(db: Session, user: User, data: CustomFoodIn) -> CustomFood:
    count = db.query(func.count(CustomFood.id)).filter(CustomFood.user_id == user.id).scalar()
    if count >= MAX_CUSTOM_FOODS:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"You can save up to {MAX_CUSTOM_FOODS} foods. Delete one to add another.",
        )
    _ensure_unique_name(db, user, data.name)
    food = CustomFood(user_id=user.id)
    _apply(food, data)
    db.add(food)
    db.commit()
    db.refresh(food)
    return food


def update_food(db: Session, user: User, food_id: int, data: CustomFoodIn) -> CustomFood:
    food = _own_food(db, user, food_id)
    _ensure_unique_name(db, user, data.name, except_id=food.id)
    _apply(food, data)
    db.commit()
    db.refresh(food)
    return food


def delete_food(db: Session, user: User, food_id: int) -> None:
    """Remove the food from the user's list; meals already logged with it stay as they are."""
    db.delete(_own_food(db, user, food_id))
    db.commit()
