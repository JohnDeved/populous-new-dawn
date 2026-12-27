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

/** The longer side and half of the shorter one, in half cells. */
constexpr i32 rough_distance(HalfCell a, HalfCell b) {
  const i32 x = distance_round(a.x, b.x), y = distance_round(a.y, b.y);
  return larger(x, y) + smaller(x, y) / 2;
}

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
};
static_assert(sizeof(Position) == 6);

constexpr MapPoint centre_of_cell(HalfCell place) {
  return {u16(((place.x & 0xfe) + 1) << 8), u16(((place.y & 0xfe) + 1) << 8)};
}
constexpr MapPoint corner_of_cell(HalfCell place) { return {u16((place.x & 0xfe) << 8), u16((place.y & 0xfe) << 8)}; }

enum class CellFlag : u32 {
  splits_across = 0x1,  // the two triangles meet on the line from the +x to the +y corner, else from own to +x+y
  closed = 0x4,         // for walking, by the level file
  explored = 0x8,
  building = 0x200,
  plan = 0x400,
  scenery_blocks_walking = 0x80000,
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
  i8 shore_direction;  // 0 to 7, -1 none
  u8 unknown_2[0x6 - 0x2];
  u8 standing[8];

  bool is(Terrain terrain) const { return kind & u8(terrain); }
};
static_assert(sizeof(TerrainCategory) == 0xe);

#pragma pack(pop)

/** Corner of the ring where the spiral begins. It then runs clockwise when +y is up. */
enum class SpiralStart : i32 { minus_x_plus_y, plus_x_plus_y, plus_x_minus_y, minus_x_minus_y };

extern "C" {
  extern TerrainCategory terrain_categories[16];
}
