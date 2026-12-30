// The place of objects on the map, and the lists of the cells.
#include "objects/lists.h"
#include "objects/objects.h"

// 004ee470
HOOKABLE void insert_object_in_cell(Object *object, const MapPoint *place) {
  enter_cell(*object, place->half_cell());
}

// 004ee4f0
HOOKABLE void remove_object_from_cell(Object *object) { leave_cell(*object); }

// 004ee580
HOOKABLE u32 move_object(Object *object, const Position *to) {
  const Position from = object->position;
  const bool changes_cell = !to->point().half_cell().is_in_cell_of(from.point().half_cell());
  if (changes_cell) {
    leave_cell(*object);
    enter_cell(*object, to->point().half_cell());
  }
  *object->position.own_point() = to->point();
  object->position.height = to->height;
  if (object->has(Flag3::measures_velocity) && !object->has(Flag3::measures_whole_turn)) {
    object->velocity_x = object->position.x - from.x;
    object->velocity_y = object->position.y - from.y;
    object->velocity_height = object->position.height - from.height;
  }
  return changes_cell;
}

// 00445c20
HOOKABLE void put_object_on_ground(Object *object) { place_on_ground(*object); }

// 004fb180
HOOKABLE bool object_outside_building(const Object *object) { return !cell_of(*object).has(CellFlag::building); }

// 004f0d50
HOOKABLE Object *same_model_in_cell(const Object *object) {
  for (Object *other = first_in(cell_of(*object)); other; other = next_in_cell(*other))
    if (other != object && other->kind == object->kind && other->model == object->model) return other;
  return nullptr;
}

// 004f0d20
HOOKABLE u8 model_may_share_cell(i16 model, i16) {
  // This is meant for rewards and triggers. But the original forgets the kind, so it also stops a Brave
  return model != i16(GeneralModel::reward) && model != i16(GeneralModel::trigger);
}
