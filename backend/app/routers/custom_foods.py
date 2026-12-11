"""
The user's own foods and recipes (HTTP only; logic lives in services/custom_food_service.py).

  GET    /custom-foods            The user's foods, A to Z
  POST   /custom-foods            Create a food
  PUT    /custom-foods/{food_id}  Replace one of the user's foods
  DELETE /custom-foods/{food_id}  Delete one of the user's foods
"""

from fastapi import APIRouter, Depends, Path, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.schemas.custom_food import CustomFoodIn, CustomFoodOut
from app.services import custom_food_service
from app.utils.security import get_current_user

router = APIRouter(prefix="/custom-foods", tags=["Custom Foods"])


@router.get("", response_model=list[CustomFoodOut], summary="The user's own foods")
def list_custom_foods(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return custom_food_service.list_foods(db, current_user)


@router.post(
    "",
    response_model=CustomFoodOut,
    status_code=status.HTTP_201_CREATED,
    summary="Create a food",
)
def create_custom_food(
    data: CustomFoodIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return custom_food_service.create_food(db, current_user, data)


@router.put("/{food_id}", response_model=CustomFoodOut, summary="Change one of the user's foods")
def update_custom_food(
    data: CustomFoodIn,
    food_id: int = Path(..., ge=1),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return custom_food_service.update_food(db, current_user, food_id, data)


@router.delete(
    "/{food_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Delete one of the user's foods"
)
def delete_custom_food(
    food_id: int = Path(..., ge=1),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    custom_food_service.delete_food(db, current_user, food_id)
