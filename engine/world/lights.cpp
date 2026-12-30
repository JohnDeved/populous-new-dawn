// Light and shade on the ground: the sun, the lights of spells, and what buildings and trees shade.
#include "draw/draw.h"
#include "records/state.h"
#include "world/world.h"

constexpr i32 brightest = 31;
constexpr i32 light_side = 7;  // corners that one light reaches

// 00450d50
HOOKABLE u32 calc_cell_shade(const Cell *cell) {
  constexpr i32 darkest = 15;
  i32 shade = 0;
  const Object *const building = cell->has(CellFlag::building) ? find_living(cell->building_id()) : nullptr;
  if (building) {
    const BuildingType &type = type_of_building(*building);
    shade = type.shade;
    if (building->building_state == BuildingState::damaged && !type.has(BuildingTypeFlag::counts_unfinished))
      shade = shade * building->as_building.stage / 3;
  }
  for (const Object *o = first_in(*cell); o && shade <= darkest; o = next_in_cell(*o))
    if (o->kind == Kind::scenery) shade += i8(type_of_scenery(*o).shade);
  return u8(smaller(shade, darkest));
}

// Lights of effects

static HalfCell first_corner_of(const TerrainLight &light) {
  return MapPoint{light.x, light.y}.half_cell().corner().moved(-(light_side - 1), -(light_side - 1));
}

/** Take away what a light has added to the ground. */
static void take_back(TerrainLight &light) {
  const HalfCell first = first_corner_of(light);
  for (i32 i = 0; i < light_side * light_side; i++) {
    cell_at(first.moved(i % light_side * 2, i / light_side * 2)).building -= light.added[i] << 10;
    light.added[i] = 0;
  }
}

// 00401140
HOOKABLE void clear_terrain_light(TerrainLight *light) {
  light->is_used = false;
  game_state.light_count--;
  take_back(*light);
}

// 00401230
HOOKABLE void clear_all_terrain_lights() {
  for (TerrainLight &light : game_state.lights)
    if (light.is_used) take_back(light);
}

// 00401970
HOOKABLE void clear_lights_when_disabled() {
  if (!has(LevelFlag2::local_lights)) clear_all_terrain_lights();
}

// 004010b0
HOOKABLE void add_terrain_light(Object *object, u8 strength, u8 flicker, u8 kind) {
  if (i16(game_state.light_count) >= most_lights) return;
  TerrainLight *light = game_state.lights;
  while (light->is_used) light++;
  *light = {.is_used = true,
            .kind = kind,
            .strength = strength,
            .flicker = flicker,
            .x = object->position.x,
            .y = object->position.y,
            .height = u16(object->position.height),
            .object = object->id,
            .added = {}};
  object->set(Flag2::has_light);
  game_state.light_count++;
  update_terrain_lights();
}

// 004015f0
HOOKABLE void apply_light_to_cell(PackedCell cell_number, TerrainLight *light, i32 index, i16 flicker) {
  constexpr i32 reach = 0x24c000, full_light = 0xc4000;  // squared distances
  const HalfCell place = unpacked(cell_number);
  Cell &cell = cell_at(place);
  const i32 level = cell.building >> 10;
  i32 added = 0;
  if (level < brightest) {
    const MapPoint corner = corner_of_cell(place);
    const i32 height = way_round(light->height, calc_point_height(corner.x, corner.y));
    const i32 x = way_round(light->x, corner.x), y = way_round(light->y, corner.y);
    const i32 way = x * x + y * y + height * height;
    if (way < reach) {
      const i32 share = (reach - way) * brightest / full_light;
      added = limited(flicker + light->strength * share * 3 / 128, 0, brightest - level);
    }
  }
  cell.building += added << 10;
  light->added[index] = added;
}

// The sun. sun_direction is x, y and up

/** Light on a face that is turned like this. */
static u8 light_on(const i32 *face, i32 sun_x, i32 sun_y, i32 sun_up) {
  const i32 length = isqrt(face[0] * face[0] + face[1] * face[1] + face[2] * face[2]);
  i32 light = 0;
  if (length != 0)
    light = (face[0] << 8) / length * sun_x + (face[1] << 8) / length * sun_y + (face[2] << 8) / length * sun_up;
  return game_state.sun_ambient + game_state.sun_strength * larger(light, 0) / 65536;
}

// 00401790
HOOKABLE void build_sunlight_tables() {
  // 32 directions around and 32 steepnesses
  for (i32 i = 0; i < 1024; i++) {
    const i32 around = i % 32 * 64, steepness = i / 32 * 64;
    const i32 flat = cosine(steepness);
    const i32 face[3] = {i16(i32(i64(cosine(around)) * flat >> 16) >> 2), i16(i32(i64(sine(around)) * flat >> 16) >> 2),
                         i16(sine(steepness) >> 2)};
    const auto [x, y, up] = game_state.sun_direction;
    sun_light_table[i] = light_on(face, x, y, up);
    under_light_table[i] = light_on(face, 0, 0, -200);
  }
}

static void set_default_direction() {
  for (i16 &part : game_state.sun_direction) part = 147;
}

// 00401090
HOOKABLE void reset_sun_direction() {
  set_default_direction();
  build_sunlight_tables();
}

// 00401040
HOOKABLE void sunlight_init_default() {
  game_state.sun_ambient = 28;
  game_state.sun_strength = 15;
  game_state.sun_angle = 32;
  set_default_direction();
  build_sunlight_tables();
  for (TerrainLight &light : game_state.lights) light = {};
  game_state.light_count = 0;
}

/** Turn the sun to one of 256 steps, which are only half a circle, and light the whole map anew. */
static void turn_sun(u8 angle) {
  game_state.sun_angle = angle;
  game_state.sun_direction[0] = cosine_table[angle * 4] / 256;
  game_state.sun_direction[2] = sine_table[angle * 4] / 256;
  build_sunlight_tables();
  update_cell_shading(PackedCell(0), map_cells / 2);
}

// 00401920
HOOKABLE void fix_sun_when_not_rotating() {
  if (!has(LevelFlag2::sun_turns)) turn_sun(64);
}

/** Lights far from the camera stay dark. */
static bool is_near_camera(const TerrainLight &light) {
  constexpr i32 near = 0x6910000;  // squared
  const MapPoint &camera = tribe_of(player_tribe).camera;
  const i32 x = way_round(camera.x, light.x), y = way_round(camera.y, light.y);
  return x * x + y * y < near;
}

// 00401350
HOOKABLE void update_terrain_lights() {
  // A copy, so the flicker does not change the game
  u32 random = game_state.random;
  if (has(LevelFlag2::sun_turns) && game_state.turn % 8 == 7) turn_sun(game_state.sun_angle + 1);
  if (has(SessionFlag::paused) || !has(LevelFlag2::local_lights)) return;
  const i32 count = i16(game_state.light_count);
  if (count == 0) return;
  clear_all_terrain_lights();
  i32 shown = 0;
  for (TerrainLight &light : game_state.lights) {
    if (shown >= count) return;
    if (!light.is_used) continue;
    const Position &place = game_state.objects[u16(light.object)].position;
    light.x = place.x;
    light.y = place.y;
    if (!is_near_camera(light)) continue;
    shown++;
    light.height = place.height;
    const i32 change = next_random(random) % light.flicker - light.flicker / 2;
    const HalfCell first = first_corner_of(light);
    for (i32 i = 0; i < light_side * light_side; i++)
      apply_light_to_cell(first.moved(i % light_side * 2, i / light_side * 2).packed(), &light, i, change);
  }
}

// 00401980
HOOKABLE void empty_lighting_option() {}

// Tiles that change

constexpr u8 list_end = 1;  // in `flags`
constexpr int most_tile_animations = 24;

// 0044fc40
HOOKABLE void reset_animated_tiles() {
  for (int i = 0; i < most_tile_animations; i++) tile_animations[i].flags &= ~list_end;
  for (int i = most_tile_animations - 1; i >= 0 && tile_animations[i].frame_count == 0; i--)
    tile_animations[i].flags |= list_end;
  for (TileAnimation *tile = tile_animations; !(tile->flags & list_end); tile++) {
    tile->bl320_sprite_ptr = reinterpret_cast<void *>(bl320_sprite_pointers[tile->tile]);
    tile->counter = 0;
  }
}

// 0044fbd0
HOOKABLE void step_animated_tiles() {
  for (TileAnimation *tile = tile_animations; !(tile->flags & list_end); tile++) {
    if (tile->frame_count == 0) continue;
    if (i8(++tile->counter) >= tile->frame_count) tile->counter = 0;
    const u8 shown = tile->frames[i8(tile->counter)];
    // Its own picture is not in the list any more
    const u32 picture =
        shown == tile->tile ? reinterpret_cast<u32>(tile->bl320_sprite_ptr) : bl320_sprite_pointers[shown];
    bl320_sprite_pointers[tile->tile] = picture;
    bl320_sprite_bank_2[tile->tile] = bl320_sprite_bank_1[shown];
  }
}
