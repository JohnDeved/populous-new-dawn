// Lights, 3D objects that only stand there, vehicles that are being built, and objects that hang on others.
// Rewards and triggers have files of their own.
#include "buildings/buildings.h"
#include "objects/lists.h"
#include "objects/objects.h"

constexpr u16 light_sprite = 14;  // hidden
constexpr u16 test_model = 13;

// 004fa9e0
HOOKABLE void align_model_to_cell(Object *object) {
  const AlignedModelPart &part = object->as_aligned_model;
  const i32 left = model_of(*object).bounds_min[0], front = model_of(*object).bounds_min[2];
  Position to = {part.corner.x, part.corner.y, 0};
  switch (part.quarter_turn) {
    case 0: to.x -= left, to.y -= front; break;
    case 1: to.x -= front, to.y += left + cell_size; break;
    case 2: to.x += left + cell_size, to.y += front + cell_size; break;
    case 3: to.x += front + cell_size, to.y -= left; break;
  }
  move_object(object, &to);
  place_on_ground(*object);
}

/** Over the ground, on the platform of a workshop. */
static void place_on_platform(Object &workpiece) {
  const Cell &cell = cell_of(workpiece);
  if (!cell.has(CellFlag::building)) return;
  const u16 platform = type_of_building(*find(cell.building_id())).platform_height;
  workpiece.position.height = platform + calc_point_height(workpiece.position.x, workpiece.position.y);
}

// 004fc200
HOOKABLE void init_workpiece(Object *workpiece) { place_on_platform(*workpiece); }

/** 0 to 3, by the wood that the workshop has used. */
static u8 building_stage(const Object &workshop) {
  const i32 wood = workshop.as_building.progress;
  if (wood < 1) return 0;
  const i32 needed = i16(vehicle_types[type_of_building(workshop).product].wood);
  return limited(i8((wood * 4 - 1) / (needed - 1)), 0, 3);
}

// 004fc090
HOOKABLE void step_workpiece(Object *workpiece) {
  if (workpiece->has(Flag2::ground_changed)) {
    workpiece->clear(Flag2::ground_changed);
    place_on_platform(*workpiece);
  }
  if (workpiece->counter % 8 != 0) return;
  const Cell &cell = cell_of(*workpiece);
  if (!cell.has(CellFlag::building)) return remove_object(workpiece);
  if (const Object *workshop = find_living(cell.building_id()))
    workpiece->as_drawn_model.draw_stage = building_stage(*workshop);
}

/** One of the last three sockets of a hut. */
static MapPoint annex_place(const Object &hut, i32 socket) {
  const ShapeEntry &shape = shapes[model_of(hut).shapes[i16(hut.angle) / 512]];
  const u8 *const place = &shape.sockets[(3 + socket) * 3];  // x, height, y
  return hut.as_building.anchor.moved(place[0] * 32 - shape.origin_x * 256, place[2] * 32 - shape.origin_y * 256);
}

// 004fc330
HOOKABLE void init_hut_annex(Object *annex) {
  const CreationArgs *const given = take_creation_args(*annex);
  const Object *const hut = given ? reinterpret_cast<const Object *>(given->values[2]) : nullptr;
  i32 look = given ? given->values[0] : -1;  // 1 to 3
  i32 socket = given ? given->values[1] : -1;
  if (look < 1) {
    look = next_random(game_state.random) % 3 + 1;
    socket = -1;
  }
  if (socket < 0) socket = look == 3 ? 2 : next_random(game_state.random) & 1;
  // Every annex has a hut. Without one the original would take a shape by chance
  const MapPoint place = hut ? annex_place(*hut, socket) : annex->position.point();
  const i16 height = calc_point_height(place.x, place.y);
  enter_state(*annex, GeneralState::hut_annex);
  annex->position = {place.x, place.y, height};
  insert_in_own_cell(*annex);
  place_on_ground(*annex);
  annex->angle = hut ? hut->angle : 0;
  annex->substate = look;
  annex->as_hut_annex.socket = socket;
  set_object_model(&annex->sprite, hut_annex_models[look].draw_type, hut_annex_models[look].model);
}

// 004f1500
HOOKABLE void init_object_link(Object *object, ObjectId *link) {
  object->set(Flag3::makes_splashes);
  object->set(Flag3::linked);
  object->set(Flag2::plans_routes);
  *link = ObjectId::none;
  object->set(Flag2::state_is_locked);
}

// 004f1530
HOOKABLE void follow_linked_object(Object *object, ObjectId *link) {
  if (*link == ObjectId::none) return;
  if (const Object *other = find_living(*link)) {
    object->position.height = object->support_height + other->support_height;
    return;
  }
  *link = ObjectId::none;
  object->clear(Flag2::state_is_locked);
  delete_object(object);
}

// 004f1590
HOOKABLE void detach_linked_object(Object *object, ObjectId *link) {
  object->clear(Flag2::state_is_locked);
  object->clear(Flag2::plans_routes);
  object->clear(Flag3::linked);
  object->clear(Flag3::makes_splashes);
  *link = ObjectId::none;
  object->support_height = 0;
}

static void begin_neutral(Object &object, GeneralState state) {
  object.tribe = TribeId::nobody;
  enter_state(object, state);
  insert_in_own_cell(object);
}

static void init_light(Object &light) {
  begin_neutral(light, GeneralState::light);
  set_object_model(light, Drawing::sprite, light_sprite);
  light.set(RenderFlag::hidden);
  light.set(Flag2::unknown_10000000);
  add_terrain_light(&light, 10, 5, 0);
}

static void begin_workpiece(Object &workpiece) {
  workpiece.tribe = TribeId::nobody;  // before it reads the arguments, as in the original
  const CreationArgs *const given = take_creation_args(workpiece);
  const i32 vehicle = given ? given->values[0] : i32(VehicleModel::boat);
  begin_neutral(workpiece, GeneralState::workpiece);
  set_object_model(workpiece, Drawing::staged_model, vehicle_types[vehicle].mesh);
  workpiece.clear(RenderFlag::can_be_picked);
  init_workpiece(&workpiece);
}

static void init_reward_picture(Object &picture) {
  picture.substate = 0;
  begin_neutral(picture, GeneralState::reward_picture);
  place_on_ground(picture);
  MapPoint unused;
  const i16 height = reward_display_point(&picture, &unused);
  picture.position.height += height;
}

// 004fa530
HOOKABLE void init_general_object(Object *object) {
  switch (object->general_model) {
    case GeneralModel::light: return init_light(*object);
    case GeneralModel::reward: return init_reward(object);
    case GeneralModel::still_model:
    case GeneralModel::flying_model:
      begin_neutral(*object, GeneralState::aligned_model);
      return set_object_model(*object, Drawing::model, test_model);
    case GeneralModel::flag:
      enter_state(*object, GeneralState::still);
      insert_in_own_cell(*object);
      return set_object_model(*object, Drawing::sprite, 0);
    case GeneralModel::trigger: return init_trigger(object);
    case GeneralModel::workpiece: return begin_workpiece(*object);
    case GeneralModel::picture: insert_in_own_cell(*object); return enter_state(*object, GeneralState::picture);
    case GeneralModel::hut_annex: return init_hut_annex(object);
    case GeneralModel::reward_picture: return init_reward_picture(*object);
  }
}

// 004fa7f0
HOOKABLE void init_general_state(Object *object) {
  switch (object->general_state) {
    case GeneralState::light:
    case GeneralState::still: return place_on_ground(*object);
    case GeneralState::aligned_model:
      place_on_ground(*object);
      object->as_aligned_model.corner = corner_of_cell(object->position.point().half_cell());
      object->as_aligned_model.quarter_turn = i16(object->angle) / 512;
      return align_model_to_cell(object);
    case GeneralState::workpiece: return object->set(Flag3::staged_ignores_ground_change);
    case GeneralState::follows_link: return init_object_link(object, &object->as_linked_object.link);
    default: return;
  }
}

// 004fa8f0
HOOKABLE void step_general_object(Object *object) {
  switch (object->general_state) {
    case GeneralState::light:
    case GeneralState::still:
      if (!object->has(Flag2::ground_changed)) return;
      place_on_ground(*object);
      return object->clear(Flag2::ground_changed);
    case GeneralState::aligned_model: return align_model_to_cell(object);
    case GeneralState::reward: return deliver_reward(object);
    case GeneralState::trigger: return step_trigger(object);
    case GeneralState::workpiece: return step_workpiece(object);
    case GeneralState::reward_picture: return step_reward_picture(object);
    case GeneralState::follows_link: return follow_linked_object(object, &object->as_linked_object.link);
    default: return;
  }
}
