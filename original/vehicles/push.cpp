#include "../world/world.h"
#include "../objects/objects.h"
#include "../records/state.h"
#include "vehicles.h"

/** A new hit also makes the vehicle spin, to a random side. */
static void begin_spin(Object &vehicle, const MovementType &movement) {
  vehicle.clear(Flag3::hit_by_push);
  const i32 push = larger(size_of(vehicle.push_x), size_of(vehicle.push_y));
  const u32 spin = push * 341 / movement.push_limit + next_random(game_state.random) % 170;
  vehicle.motion_timer = spin & 1 ? -spin : spin;
  if (vehicle.push_height < 80) vehicle.vehicle.set(NavigationFlag::drifts);
  else vehicle.vehicle.clear(NavigationFlag::drifts);
}

/** A spinning balloon leans. One that does not spin rests. */
static void lean_balloon(Object &balloon) {
  const i32 spin = balloon.motion_timer;
  if (spin == 0) {
    balloon.set(RenderFlag::balloon_rests);
    return;
  }
  balloon.clear(RenderFlag::balloon_rests);
  // The pitch has no sign, so a spin to the left always leans by 28
  balloon.vehicle.pitch = size_of(spin) > 40 ? smaller(u16(spin / 4), 28) : 0;
}

static void drift_on_ground(Object &vehicle) {
  i16 drift[3];
  terrain_drift(&vehicle.position, drift);
  vehicle.push_x += drift[0];
  vehicle.push_height += drift[1];
  vehicle.push_y += drift[2];
}

/** What the ground or the air did to a vehicle. */
struct Landing {
  i32 friction;
  bool raises_dust;
};

static Landing settle_balloon(Object &balloon, i32 ground) {
  Landing landing{8, false};
  const i32 lowest = balloon_height(&balloon, &balloon.position);
  const i32 push = balloon.push_height;
  if (size_of(push) < 40) {
    if (balloon.position.height <= lowest) balloon.push_height = 0;
  } else if (balloon.position.height <= ground && push < 0) {
    landing.raises_dust = true;
    balloon.push_height = -percent_32(push, 16);  // it bounces
  }
  return landing;
}

static Landing settle_boat(Object &boat, const MovementType &movement, bool is_on_land, i16 ground) {
  Landing landing{2, false};
  const bool has_landed = boat.push_height != 0 && boat.position.height <= ground;
  if (has_landed) {
    boat.position.height = ground;
    boat.push_height = 0;
  }
  if (boat.position.height <= ground) {
    landing.friction = is_on_land ? movement.land_friction : movement.water_friction;
    if (is_on_land) boat.motion_timer = percent_32(boat.motion_timer, 16);
  }
  if (boat.vehicle.has(NavigationFlag::drifts)) boat.position.height = ground;
  landing.raises_dust = boat.position.height <= ground && boat.push_x != 0 && boat.push_y != 0 && !has_landed &&
                        boat.counter % 2 == 0;
  return landing;
}

static i16 slowed(i32 push, i32 friction) {
  if (size_of(push) < friction) return 0;
  return push > 0 ? push - friction : push + friction;
}

// 004ebec0
/** A vehicle that was pushed drifts, spins and falls until friction stops it. */
GAME_FUNCTION void step_vehicle_push(Object *vehicle) {
  if (vehicle->has(Flag2::frozen)) return;
  if (!vehicle->push_x && !vehicle->push_y && !vehicle->push_height && !vehicle->motion_timer) return;
  const bool flies = type_of_vehicle(*vehicle).flies();
  const MovementType &movement = movement_types[vehicle->physics];
  if (vehicle->has(Flag3::hit_by_push)) begin_spin(*vehicle, movement);
  vehicle->angle = (vehicle->angle + vehicle->motion_timer) & 2047;
  vehicle->motion_timer = percent_32(vehicle->motion_timer, 28);
  if (flies) lean_balloon(*vehicle);
  else if (vehicle->vehicle.has(NavigationFlag::drifts)) drift_on_ground(*vehicle);

  const i32 most = movement.push_limit, most_height = movement.push_height_limit;
  vehicle->push_x = limited(vehicle->push_x, -most, most);
  vehicle->push_y = limited(vehicle->push_y, -most, most);
  vehicle->push_height = limited(vehicle->push_height, -most_height, most_height);
  Position to = vehicle->position;
  to.x += vehicle->push_x;
  to.y += vehicle->push_y;
  to.height += vehicle->push_height;
  vehicle->push_height -= movement.sink_limit;
  if (!vehicle->has(Flag2::sinks_into_ground)) to.height = larger(to.height, calc_point_height(to.x, to.y));
  move_object(vehicle, &to);

  const bool is_on_land = terrain_of(cell_at(to.point().half_cell())).is(Terrain::land);
  const i16 ground = calc_point_height(to.x, to.y);
  const Landing landing =
      flies ? settle_balloon(*vehicle, ground) : settle_boat(*vehicle, movement, is_on_land, ground);
  if (landing.raises_dust)
    create_object(Kind::effect, u8(is_on_land ? EffectModel::dust : EffectModel::splash), u8(vehicle->tribe),
                  &vehicle->position);
  vehicle->push_x = slowed(vehicle->push_x, landing.friction);
  vehicle->push_y = slowed(vehicle->push_y, landing.friction);
  vehicle->set(Flag2::ground_changed);
  vehicle->vehicle.set(NavigationFlag::has_moved);
  vehicle->vehicle.set(NavigationFlag::is_pushed);
}
