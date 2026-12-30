// What a person or a thing on the ground cannot walk through, and the way around it.
#include "buildings/buildings.h"
#include "movement/movement.h"
#include "people/people.h"
#include "records/paths.h"
#include "vehicles/vehicles.h"

// 004e7880
HOOKABLE bool ground_not_walkable(const Position *place, const Object *object) {
  return is_too_steep(*object, place->point());
}

// 004e90e0
HOOKABLE u8 fall_if_unsupported(Object *object) {
  const bool falls = is_too_steep(*object, object->position.point());
  if (falls) object->set(Flag2::airborne);
  return falls;
}

// 004e9050
HOOKABLE void mark_person_airborne(Object *object) {
  if (!object->has(Flag2::is_pushed) && !object->has(Flag2::ground_changed)) return;
  if (is_too_steep(*object, object->position.point())) object->set(Flag2::airborne);
}

// 00517f10
HOOKABLE u8 building_blocks_person(const Object *person, const Cell *cell) {
  const ObjectId id = cell->building_id();
  const Object *const building = find(id);
  const PersonPart &part = person->as_person;
  if (person->has(Flag4::enters_own_building)) {
    if (building->building_state != BuildingState::damaged) return building->tribe != person->tribe;
    // He repairs or builds it. Then his work target is the plan
    return part.work_target != ObjectId::none && find(part.work_target)->as_plan.building != id;
  }
  if (person->has(Flag4::enters_finished_building))
    return building->building_state == BuildingState::damaged || part.work_target != id;
  if (person->has(Flag4::enters_work_target)) return part.work_target != id;
  if (person->has(Flag4::follows_target_inside)) {
    const Object *const target = find_living(part.target);
    if (!target) return true;
    const ObjectId building_of_target = cell_of(*target).building_id();
    return building_of_target == ObjectId::none || building_of_target != id;
  }
  return false;
}

/** Whether something in the cell stops a person who may enter buildings. */
static Obstacle test_step_inside(const Object &person, MapPoint point, const Cell &cell) {
  // The other test calls a closed cell an obstacle, this one does not
  if (cell.has(CellFlag::closed)) return Obstacle::none;
  if (!is_walkable(point.half_cell())) return Obstacle::steep;
  if (!terrain_supports_person(&point)) {
    if (!person.has(Flag4::may_wade_to_boat) || !terrain_of(cell).is(Terrain::coast)) return Obstacle::water;
    return boat_in_cell(&cell) || person.has(Flag4::wades_from_boat) ? Obstacle::none : Obstacle::water;
  }
  return cell.has(CellFlag::building) ? Obstacle(building_blocks_person(&person, &cell)) : Obstacle::none;
}

static Obstacle test_step_outside(const Object &person, MapPoint point, const Cell &cell) {
  if (cell.has(CellFlag::building)) return person.has(Flag2::leaves_building) ? Obstacle::none : Obstacle::building;
  if (cell.has(CellFlag::closed)) return Obstacle::closed;
  const bool on_coast = terrain_of(cell).is(Terrain::coast);
  if (person.person_model == PersonModel::wild && on_coast && !cell.has(CellFlag::flat_beach)) return Obstacle::closed;
  if (!is_walkable(point.half_cell())) return Obstacle::steep;
  const bool wades = person.has(Flag4::may_wade_to_boat) && person.has(Flag4::wades_from_boat);
  const bool can_stand = wades ? !terrain_of(cell).is(Terrain::water) : terrain_supports_person(&point);
  return can_stand ? Obstacle::none : Obstacle::water;
}

// 005178d0
HOOKABLE u8 person_step_collision(const Object *person, const Position *place) {
  const MapPoint point = place->point();
  const Cell &cell = cell_at(point.half_cell());
  const bool may_enter = person->has(Flag4::may_enter_building) && !person->has(Flag2::leaves_building);
  return u8(may_enter ? test_step_inside(*person, point, cell) : test_step_outside(*person, point, cell));
}

static Obstacle test_cell(HalfCell place, bool allow_coast) {
  const Cell &cell = cell_at(place);
  if (cell.has(CellFlag::building)) return Obstacle::building;
  if (cell.has(CellFlag::closed)) return Obstacle::closed;
  const TerrainCategory &terrain = terrain_of(cell);
  if (!terrain.is(Terrain::land) && !(allow_coast && terrain.is(Terrain::coast))) return Obstacle::water;
  const bool is_flat = is_walkable(place) && is_walkable(place.moved(1, 0)) && is_walkable(place.moved(0, 1)) &&
                       is_walkable(place.moved(1, 1));
  return is_flat ? Obstacle::none : Obstacle::steep;
}

// 00518200
HOOKABLE u8 standing_collision(const MapPoint *point, i8 allow_coast) {
  return u8(test_cell(point->half_cell().corner(), allow_coast));
}

static bool is_blocked(const Cell &cell) {
  return cell.has(CellFlag::building) || cell.has(CellFlag::scenery_blocks_walking);
}

// 004e9be0
HOOKABLE void bounce_off_obstacle(Object *object, Position *place, i8 reverse) {
  const Cell &cell = cell_at(place->point().half_cell());
  if (!is_blocked(cell)) return;
  if (object->has(Flag4::may_enter_building) && cell.has(CellFlag::building) && !building_blocks_person(object, &cell))
    return;
  const i32 step_x = object->push_x > 0 ? -8 : 8, step_y = object->push_y > 0 ? -8 : 8;
  MapPoint before, point = place->point();
  do {
    before = point;
    point = point.moved(step_x, step_y);
  } while (is_blocked(cell_at(point.half_cell())));
  if (reverse) {
    // The edge that the last step went over tells the axis
    const bool same_column = before.half_cell().corner().x == point.half_cell().corner().x;
    if (same_column) object->push_y = -object->push_y;
    else object->push_x = -object->push_x;
  }
  place->x = point.x;
  place->y = point.y;
}

// 004e9b40
HOOKABLE void cancel_obstacle_steering(Object *object) {
  stop_steering(*object);
  object->motion_mode = 0;
}

/** The place after one step in this direction. */
static Position walk_step(const Position &from, i32 speed, u32 heading) {
  i16 velocity[3] = {};
  ground_velocity(velocity, &from, speed, heading);
  Position to{u16(from.x + velocity[0]), u16(from.y + velocity[2]), 0};
  to.height = calc_point_height(to.x, to.y);
  return to;
}

// 004e9720
HOOKABLE u8 steer_around_obstacle(Object *object, Position *place) {
  constexpr i32 angle_step = 170;
  // How often he met an obstacle. It decides which side comes first
  constexpr i8 undisturbed = 65, most_meetings = 48;
  object->set(Flag2::steers);
  if (i8(object->recovery_counter) >= undisturbed) {
    object->motion_mode = 0;
    object->set(Flag2::needs_route);
  } else if (i8(object->motion_mode) < most_meetings) {
    object->motion_mode++;
  }
  *place = object->position;
  if (cell_at(place->point().half_cell()).has(CellFlag::building)) {
    object->set(Flag2::leaves_building);
    object->motion_timer = 0;
    return true;
  }

  i32 speed = object->speed;
  for (i32 round = 0; round < 2; round++) {
    const i32 ahead = object->heading;
    i32 side = object->motion_mode % 2 ? 1 : -1;
    for (i32 number = 0; number < 11; number++) {
      const i32 wider = number / 2 + 1;
      const u32 heading = (ahead + side * wider * angle_step) & 2047;
      const Position to = walk_step(*place, speed, heading);
      if (!person_step_collision(object, &to)) {
        if (object->motion_timer < 1) object->motion_timer = i16((i8(object->motion_mode) + 1) * wider) >> 1;
        object->heading = heading;
        *place = to;
        return true;
      }
      side = -side;
    }
    speed += object->speed;
  }
  return false;
}

/** Walk to the line through the door of a building, and then out. Returns whether he is out. */
static bool walk_out(Object &object) {
  const MapPoint &here = *object.position.own_point();
  const Cell &cell = cell_at(here.half_cell());
  if (!cell.has(CellFlag::building)) return true;
  if (object.has(Flag4::may_enter_building) && !building_blocks_person(&object, &cell)) return true;
  // 0: to the line, 1: along it to the outside
  if (object.motion_timer >= 2) return false;
  const Object *const building = find(cell.building_id());
  MapPoint goal{u16(here.half_cell().packed()), 0};  // so in the original, for a timer below 0. There is none
  if (object.motion_timer == 0) {
    building_approach_point(building, &object.position, &goal);
    const bool is_there = distance(i16(goal.x), i16(here.x)) < 112 && distance(i16(goal.y), i16(here.y)) < 112;
    if (is_there) {
      object.support_height = 0;
      object.motion_timer++;
    }
  }
  if (object.motion_timer == 1) building_outside_point(building, &goal);
  object.heading = direction_to(here, goal);
  return false;
}

// 004e9950
HOOKABLE void step_obstacle_steering(Object *object) {
  if (!object->has(Flag2::steers)) {
    if (i8(object->recovery_counter) < 100) object->recovery_counter++;
    return;
  }
  const bool is_done = object->has(Flag2::leaves_building) ? walk_out(*object) : --object->motion_timer <= 0;
  if (is_done) {
    object->recovery_counter = 0;
    stop_steering(*object);
  } else if (!object->has(Flag2::turns_to_angle) && object->counter % 32 == 0) {
    object->set(Flag2::needs_route);
  }
}
