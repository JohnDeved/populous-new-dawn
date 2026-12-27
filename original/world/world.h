// The ground, its changes, and searches over cells.
#pragma once
#include "math/math.h"
#include "records/land.h"
#include "records/tribes.h"

/** What reveal_cells reveals. All but the last two also draw the light of the ground anew. */
enum RevealMode : i32 {
  hide_map,
  reveal_map,
  reveal_around,
  reveal_cell,
  reveal_cell_unshaded,
  reveal_wide,
};

extern "C" {
  // Heights, height.cpp

  /** Ground height at a point, on the triangle of the cell that lies under it. */
  i16 calc_point_height(u16 x, u16 y);
  /** Height between the lowest and the highest corner of a cell. */
  i32 terrain_cell_height_range(PackedCell cell);
  /** Height between the corners of the triangle under a point. Water counts as 0. */
  i32 terrain_triangle_height_range(const MapPoint *point);
  /** Average height in a rectangle that wrapped_cell_rectangle has made. */
  i16 average_height(const u32 *rectangle);
  i16 average_corner_height(const FoundCell *corners, i32 count);
  /** Ground height, and half the height of a building, tree or other high thing that stands there. */
  u16 height_of_thing_at(u16 x, u32 y);
  /** Move a corner toward a height by `most` at most, and say whether it is there. */
  u8 step_terrain_height(Cell *corner, i16 goal, i16 most, i8 updates_map);
  void set_flat_land();

  // Where one can stand, standing.cpp

  /** Whether a person can stand there. On a coast that depends on the part of the cell. */
  u8 terrain_supports_person(const MapPoint *point);
  /** Whether water or coast lies in a square around a cell. */
  u8 has_non_land(PackedCell cell, i16 radius);
  /** Where the water lies, 0 to 7 in eighths of a circle, -1 for no coast. */
  i32 shore_direction(const MapPoint *point);
  /** Slide of the ground at a place: x, height, y. */
  void terrain_drift(const Position *place, i16 *velocity);
  /** One of the two points of a coast cell where somebody can stand. 0 if it has none. */
  u32 random_point_on_coast(MapPoint *point, const Cell *cell, PackedCell cell_number);
  /** Any cell of the map where a person can stand. The point stays as it is when none is found. */
  void random_walkable_place(MapPoint *point);
  /** Number of water cells that hang together, up to `most`. -1 without water, 101 when there are too many branches. */
  i32 count_connected_water(PackedCell start, i32 most);
  /** The object of this Kind and model in the cell of a point that is nearest to `to`. */
  Object *nearest_object_in_cell(u8 kind, u8 model, const MapPoint *point, const MapPoint *to);

  // Distances the shorter way round the world, distances.cpp. In units, if nothing else is said

  i32 calc_distance_toroidal(const MapPoint *a, const MapPoint *b);
  i32 calc_squared_distance_toroidal(const Position *a, const Position *b);
  /** With the height. */
  i32 calc_distance_3d(const Position *a, const Position *b);
  i32 distance_squared_3d(const Position *a, const Position *b);
  u32 cell_distance(PackedCell a, PackedCell b);
  /** In half cells. */
  i32 half_cell_distance_squared(PackedCell a, PackedCell b);
  /** In whole cells. */
  i32 cell_distance_squared(PackedCell a, PackedCell b);
  /** The way on one axis with its sign. Only the lower 16 bits of both count. */
  i32 wrapped_coordinate_difference(u32 to, u32 from);
  /** Rectangle between two corners, the shorter way round the world: x, y, width and depth in half cells. */
  void wrapped_cell_rectangle(u32 *rectangle, PackedCell a, PackedCell b);

  // Searches, spiral.cpp and cell_search.cpp

  /**
   * Cell number `number` on a square spiral around `centre`. Number 0 is already outside the middle: ring 1 has
   * 8 cells, ring 2 has 16 and so on.
   */
  PackedCell spiral_cell(PackedCell centre, u32 number, SpiralStart start);
  /** Look at cells ring by ring. 0 when all slots are in use, else give it back with end_cell_search. */
  u8 start_cell_search(SearchType type, u16 angle, u8 first_ring, u8 last_ring);
  /**
   * Place of the next cell, in cells from the middle. 0 at the end. Every ring but the last gives its first cell
   * twice, and who does something to each cell does it twice there.
   */
  i8 next_search_cell(u8 search, i32 *x, i32 *y);
  void end_cell_search(u8 search);
  /** The cells of the rings 0 to 3. The list needs 100 entries. */
  void list_cells_around(const MapPoint *point, FoundCell *cells, i32 *count);
  void load_ring_search_table();

  // What follows from a change of the ground, terrain_updates.cpp

  /** Mark the cells around this PackedCell. When too many wait, all are worked off at once. */
  void queue_terrain_update(u32 cell, u32 radius, u32 redraws);
  void queue_whole_map_update();
  /** Work off all marked cells: split lines, flags, coasts and pictures. */
  void process_terrain_updates();
  void clear_terrain_queue();
  /** Tell objects around this PackedCell of a TerrainChange. The attacker is the tribe that made it, or -1. */
  void notify_terrain_objects(u8 changes, u32 cell, u32 radius, i8 attacker);
  /** Set the cell flags that tell what scenery stands in this PackedCell. */
  void refresh_scenery_flags(u32 cell);
  void clear_cell_categories();
  /** Open the cells that the last level has closed, and take their shade and light away. */
  void clear_cell_flag_4_and_light();

  // Building sites, building_sites.cpp

  /**
   * Whether a building may cover a cell. If not, a flag of the tribe says why. `shape` is the ShapeCell of the cell
   * and `own_building` the building or plan that may be there already.
   */
  bool building_cell_valid(Tribe *tribe, u32 cell, u8 shape, BuildingModel model, u32 own_building, i8 tests_around);
  /** Whether no other building or plan touches a cell. A tower plan of another tribe does not count. */
  u8 neighbors_clear(PackedCell cell, i16 own_building, i8 tribe);
  /** Nobody calls it. */
  u8 cell_has_blocking_scenery(PackedCell cell);

  // Whose ground it is, territory.cpp

  /** Every 128 turns for each tribe: mark the land around its buildings. */
  void refresh_building_territory(Tribe *tribe);
  /** Mark the land around a building, or take the marks away. The radius is 5, 7, 9 or else 11 cells. */
  void set_territory(const Object *building, i32 radius, i32 removes);
  /** Whether a building or the site of a tribe is there. */
  i32 cell_belongs_to_tribe(PackedCell cell, i32 tribe);
  /** The same for a square ring of cells. */
  i32 own_ground_on_ring(PackedCell centre, i32 tribe, i32 radius);
  /** Protect the ground where a Shaman returns, or give it back. */
  void mark_reincarnation_site(const MapPoint *point, TribeId tribe, i8 is_site);
  /** Mark anew what the manned towers see. One bit per tribe. */
  void mark_tower_coverage(u8 tribes);
  /** Forget which vehicles a computer tribe wants to park or fetch. */
  void clear_vehicle_park_marks(const Tribe *tribe);
  void clear_vehicle_fetch_marks(const Tribe *tribe);

  // What the player's people know, fog.cpp

  /** Hide or reveal cells, by RevealMode. */
  void reveal_cells(i32 mode, PackedCell cell);

  // Fire, lava and water, burnt_ground.cpp, lava.cpp and erosion.cpp

  /** Remember burnt ground. It lasts 6000 turns, or until 100 others came after it. */
  void add_burnt_ground(BurntKind kind, PackedCell cell, u8 shape, u8 height);
  void step_burnt_ground();
  /** 2 lets it fade a little, 1 wipes it. Says whether nothing burns any more. */
  u8 fade_burnt_ground(const BurntGround *ground, i8 how);
  void step_lava_spread(Object *lava);
  /** Rain on a square of land: what stands high is washed down. */
  void erode_terrain(u32 centre, i16 radius);

  // Light, lights.cpp

  u32 calc_cell_shade(const Cell *cell);
  void add_terrain_light(Object *object, u8 strength, u8 flicker, u8 kind);
  void clear_terrain_light(TerrainLight *light);
  void clear_all_terrain_lights();
  void clear_lights_when_disabled();
  void update_terrain_lights();
  /** Light one corner. `index` is its place in the list of the light. */
  void apply_light_to_cell(PackedCell cell, TerrainLight *light, i32 index, i16 flicker);
  void empty_lighting_option();
  void build_sunlight_tables();
  void sunlight_init_default();
  void reset_sun_direction();
  void fix_sun_when_not_rotating();
  void reset_animated_tiles();
  /** The next pictures of the flames on 3D objects. Once per picture, not per turn. */
  void step_animated_tiles();
}

/** For notify_terrain_objects. */
enum TerrainChange : u8 { new_height = 1, heat = 2 };

/** Someone walks into the fog: reveal the cells around `at` if there are hidden ones ahead of `person`. */
void reveal_ahead(const Object &person, const Object &at);

/** Begin a walk over connected cells. Marks of older walks have lower numbers. */
inline void begin_marking(u8 highest_mark) {
  if (cell_mark_value < highest_mark) {
    cell_mark_value++;
    return;
  }
  for (u8 &mark : cell_marks) mark = 0;
  cell_mark_value = 1;
}

/** Corner number `number` around a cell's own one, 1 to 8. Cells note there which corner is the lowest. */
constexpr HalfCell corner_around(HalfCell place, int number) {
  constexpr i8 x[9] = {0, 0, 2, 0, -2, 2, 2, -2, -2}, y[9] = {0, 2, 0, -2, 0, 2, -2, -2, 2};
  return place.moved(x[number], y[number]);
}

/** The parts of a way on both axes. Angle 0 is +y and 512 is +x. */
inline i32 x_part(u32 angle, i32 distance) { return sine(angle) * distance >> 16; }
inline i32 y_part(u32 angle, i32 distance) { return cosine(angle) * distance >> 16; }

/** A place further on in a direction. */
inline MapPoint moved_toward(MapPoint point, u32 angle, i32 distance) {
  return point.moved(x_part(angle, distance), y_part(angle, distance));
}
inline Position moved_toward(Position place, u32 angle, i32 distance) {
  const auto [x, y] = moved_toward(place.point(), angle, distance);
  return {x, y, place.height};
}

/** A place further on through the air. Pitch 0 is up. The height changes by half of its distance. */
inline Position flown(Position place, u16 heading, u16 pitch, i32 distance, i32 height_distance) {
  Position to = moved_toward(place, heading, x_part(pitch, distance));
  to.height += y_part(pitch, height_distance >> 1);
  return to;
}

/** Angle of the shorter way from one point to another. */
inline u16 direction_to(MapPoint from, MapPoint to) {
  return calc_angle(way_round(from.x, to.x), -way_round(from.y, to.y)) & 2047;
}
