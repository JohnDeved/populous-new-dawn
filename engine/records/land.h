// The map: 128 x 128 cells of 512 units. It wraps round on both axes.
#pragma once
#include "records/basics.h"

constexpr int map_cells = 128;
constexpr int cell_size = 512;

/** The four directions of the walking grid. */
enum class Direction : i32 { plus_y, plus_x, minus_y, minus_x };

constexpr Direction turned(Direction from, i32 quarters) { return Direction((i32(from) + quarters) & 3); }
constexpr Direction opposite(Direction of) { return turned(of, 2); }

/** How the original packs a HalfCell into one number: x below, y above. */
enum class PackedCell : u16 {};

/** A place on the walking grid, 256 x 256 half cells. Even numbers are the corner of a cell. */
struct HalfCell {
  u8 x, y;

  constexpr HalfCell moved(i32 by_x, i32 by_y) const { return {u8(x + by_x), u8(y + by_y)}; }
  constexpr PackedCell packed() const { return PackedCell(y << 8 | x); }
  /** The corner of the cell that holds this place. */
  constexpr HalfCell corner() const { return {u8(x & 0xfe), u8(y & 0xfe)}; }
  /** The corner of the block of 2 x 2 cells that holds this place. */
  constexpr HalfCell block() const { return {u8(x & 0xfc), u8(y & 0xfc)}; }
  constexpr bool is_at(HalfCell other) const { return x == other.x && y == other.y; }
  constexpr bool is_in_cell_of(HalfCell other) const { return corner().is_at(other.corner()); }
};
static_assert(sizeof(HalfCell) == 2);

constexpr HalfCell unpacked(PackedCell cell) { return {u8(cell), u8(u16(cell) >> 8)}; }

/** Distance on one axis of the walking grid, the shorter way round the world. */
constexpr i32 distance_round(u8 a, u8 b) {
  const i32 straight = distance(a, b);
  return straight > 128 ? 256 - straight : straight;
}

/** The way from one place on an axis of the map to another, the shorter way round the world. */
constexpr i32 way_round(u16 from, u16 to) { return i16(to - from); }

/** The longer side and half of the shorter one, in half cells. */
constexpr i32 rough_distance(HalfCell a, HalfCell b) {
  const i32 x = distance_round(a.x, b.x), y = distance_round(a.y, b.y);
  return larger(x, y) + smaller(x, y) / 2;
}

/** Row in tables that have one entry for each cell. */
constexpr i32 cell_row(HalfCell place) { return (place.y >> 1) * map_cells + (place.x >> 1); }

#pragma pack(push, 1)

/** A point on the map. */
struct MapPoint {
  u16 x, y;

  constexpr HalfCell half_cell() const { return {u8(x >> 8), u8(y >> 8)}; }
  constexpr MapPoint moved(i32 by_x, i32 by_y) const { return {u16(x + by_x), u16(y + by_y)}; }
};
static_assert(sizeof(MapPoint) == 4);

/** A point on the map or above it. */
struct Position {
  u16 x, y;
  i16 height;

  constexpr MapPoint point() const { return {x, y}; }
  /** Its point itself and no copy, for a function that moves it, or that looks at it again after other changes. */
  MapPoint *own_point() { return reinterpret_cast<MapPoint *>(this); }
  const MapPoint *own_point() const { return reinterpret_cast<const MapPoint *>(this); }
};
static_assert(sizeof(Position) == 6);

constexpr MapPoint centre_of_cell(HalfCell place) {
  return {u16(((place.x & 0xfe) + 1) << 8), u16(((place.y & 0xfe) + 1) << 8)};
}
constexpr MapPoint corner_of_cell(HalfCell place) { return {u16((place.x & 0xfe) << 8), u16((place.y & 0xfe) << 8)}; }

enum class CellFlag : u32 {
  splits_across = 0x1,  // the two triangles meet on the line from the +x to the +y corner, else from own to +x+y
  scenery = 0x2,        // of a kind that SceneryTypeFlag::marks_cell names
  closed = 0x4,         // for walking, by the level file
  explored = 0x8,
  shade_changed = 0x10,
  dry_and_low = 0x20,  // all nine corners around are between 1 and 511
  building = 0x200,
  plan = 0x400,
  plan_door = 0x4000,
  reincarnation_site = 0x10000,
  ground_changed = 0x20000,  // under a building
  burns = 0x40000,
  scenery_blocks_walking = 0x80000,
  unknown_100000 = 0x100000,  // vehicles are not boarded there, but nothing sets it
  flat_beach = 0x1000000,     // boats can land here
  burnt = 0x4000000,
  burnt_new = 0x8000000,  // set with burnt, but nothing reads it
};

struct Cell {
  u32 flags;
  i16 height;  // of the cell's own corner
  ObjectId first_object;
  u16 building;  // bits 0 to 9 the building or plan, 10 to 15 light. See building_id
  u8 cliff;
  u8 site_and_towers;  // low half: tribe + 1 whose Shaman returns here
  u8 category;         // low half: row in terrain_categories
  u8 darkness;
  u8 object_shadow;
  u8 territory;  // high half: bit per tribe that has buildings near

  bool has(CellFlag flag) const { return flags & u32(flag); }
  void set(CellFlag flag) { flags |= u32(flag); }
  void clear(CellFlag flag) { flags &= ~u32(flag); }
  ObjectId building_id() const { return ObjectId(building & 0x3ff); }
  /** Whose Shaman returns here, or nobody. */
  TribeId site_owner() const { return TribeId((site_and_towers & 0xf) - 1); }
};
static_assert(sizeof(Cell) == 0x10);

enum class Terrain : u8 {
  land = 0x1,
  water = 0x2,
  coast = 0x3c,       // any coast shape
  no_landing = 0x10,  // the coast shape where no boat can go
};

struct TerrainCategory {
  u8 kind;
  i8 shore_direction;     // 0 to 7, -1 none
  u8 standing_points[2];  // x + 8 * y, in 8 parts of the cell
  u8 has_standing_points;
  u8 unknown_5;
  u8 standing[8];  // 8 x 8 bits: the parts of the cell that carry a person

  bool is(Terrain terrain) const { return kind & u8(terrain); }
};
static_assert(sizeof(TerrainCategory) == 0xe);

/** An entry in a list of cells, such as those of a building's ground plan. */
struct FoundCell {
  Cell *cell;
  PackedCell place;
  u8 shape;  // bits of ShapeCell
  u8 unknown_7;
};
static_assert(sizeof(FoundCell) == 0x8);

/** A light on the ground. It moves with its object. */
struct TerrainLight {
  u8 is_used;
  u8 kind;  // always 0
  u8 strength;
  u8 flicker;  // range of the random change
  u16 x, y;
  u16 height;
  ObjectId object;
  u8 added[7 * 7];  // what this light added to the corners around it

  bool belongs_to(ObjectId id) const { return is_used & (object == id); }
};
static_assert(sizeof(TerrainLight) == 0x3d);

enum class BurntKind : u8 { none, building_shape, rectangle };
enum class BurntPhase : u8 { lasts = 1, fades, gone };

struct BurntGround {
  u16 age;
  BurntKind kind;
  BurntPhase phase;
  u8 shape;  // row of `shapes`, or the width
  u8 height;
  PackedCell cell;
};
static_assert(sizeof(BurntGround) == 0x8);

enum class SearchType : i8 { squares = 1, rings };  // nobody uses squares

struct CellSearch {
  u8 is_used;
  SearchType type;
  u8 ring;
  u8 last_ring;
  union {
    u16 angle;  // rings: each begins there
    struct {
      u8 radius;  // squares
      u8 side;    // 0 to 3
    };
  };
  i16 step;      // cells of this ring that were given out
  i16 ring_end;  // these two are bytes in the list of cells
  i16 next_cell;
};
static_assert(sizeof(CellSearch) == 0xc);

struct CellRing {
  i16 first;  // byte in the list of cells
  i16 count;
};
static_assert(sizeof(CellRing) == 0x4);

/** The rings of cells around a place, from the file data/mwsearch.dat. */
struct RingTable {
  static constexpr int most_rings = 32;

  CellRing rings[most_rings];
  i8 cells[4096][2];  // x and y from the middle
};
static_assert(sizeof(RingTable) == 0x2080);

#pragma pack(pop)

/** Corner of the ring where the spiral begins. It then runs clockwise when +y is up. */
enum class SpiralStart : i32 { minus_x_plus_y, plus_x_plus_y, plus_x_minus_y, minus_x_minus_y };

constexpr int most_marked_cells = 1024;
constexpr int most_cell_searches = 16;  // slot 0 is not used
constexpr int highest_ground = 1024;

extern "C" {
  extern TerrainCategory terrain_categories[16];
  extern u8 category_by_corners[16];  // by the corners that lie above the water: own + 2 (+y) + 4 (+x+y) + 8 (+x)

  // Cells that wait for process_terrain_updates
  extern PackedCell marked_cells[most_marked_cells];
  extern i32 marked_cell_count;
  extern u8 marked_cell_redraws[most_marked_cells];  // 1: draw its texture again
  extern u8 is_cell_marked[map_cells * map_cells];
  extern u8 whole_map_second_pass;
  extern u32 cells_asked_to_mark, repeated_mark_count;  // written, but nothing reads them

  extern CellSearch cell_searches[most_cell_searches];
  extern RingTable ring_search_table;

  // Marks for walks over connected cells. A cell is marked when it holds the value of this walk
  extern u8 cell_marks[map_cells * map_cells];
  extern u8 cell_mark_value;
  extern PackedCell water_cells_to_visit[100];

  extern u8 territory_rows_5[5], territory_rows_7[7], territory_rows_9[9], territory_rows_11[11];  // half widths
  extern i32 dme_restore_time;                               // turns until burnt ground fades
  extern u8 sun_light_table[1024], under_light_table[1024];  // light by the direction of a face
  extern u32 big_temp_buffer;                                // address of memory for short use
}
