// The state of the mission: one block of memory that is also the saved game.
#pragma once
#include "orders.h"
#include "paths.h"
#include "tribes.h"
#include "wood.h"

enum class GameFlag : u32 { final_battle = 0x2, land_shaping = 0x20 };

constexpr int most_routes = 400;  // with number 0, which is no route
constexpr int most_timber_searches = 120;
constexpr int most_timber_candidates = 7680;
constexpr int most_failed_routes = 8;
constexpr int most_landing_reservations = 16;

#pragma pack(push, 1)

/** How far the searches for wood are, and how fast they go on. */
struct TimberPlan {
  i32 timber_search_count;
  i32 timber_expanding_count;
  i32 timber_unchecked_count;
  i32 timber_expand_interval;
  i32 timber_check_interval;
  i32 timber_expands_per_round;
  i32 timber_checks_per_round;
  i32 timber_expand_wait;
  i32 timber_check_wait;
  i32 timber_expand_next;
  i32 timber_check_next;
  u8 unknown_9d624[0x9d628 - 0x9d624];
  TimberSearch timber_searches[most_timber_searches];
  TimberCandidate timber_candidates[most_timber_candidates];
};

/** The length of a found path, for wood searches. */
struct RouteMeasure {
  i32 probed_route_length;
  u8 unknown_b8630[0xb8632 - 0xb8630];
  u8 measure_route;  // 1: measure the next one
  u8 route_territories;
};

struct GameState {
  u32 random;
  u32 game_flags;
  u32 units_allocated;
  u32 order_turn;
  u32 turn;
  u8 order_packets[4][15];
  Tribe tribes[max_tribes];
  u16 tribe_names[max_tribes][17];
  Cell cells[map_cells * map_cells];
  u8 wild_people_by_area[8][8];  // [y][x], areas of 16 x 16 cells
  u8 unknown_432ac[0x9b6b8 - 0x432ac];
  Order orders[800];
  TimberPlan timber;
  u8 unknown_b8568[0xb862c - 0xb8568];
  RouteMeasure route_measure;
  i16 newest_route;
  i16 last_route;
  i16 routes_in_use;
  i16 path_steepest;
  u8 unknown_b863c[0xb863e - 0xb863c];
  i16 path_searches_of_tribe[max_tribes];
  i16 path_most_nodes;
  u8 path_skip_plan;
  u8 unknown_b8649[0xb864d - 0xb8649];
  u8 path_may_use_boats;
  u8 path_stay_aboard;
  u8 unknown_b864f;
  Object *path_person;
  u8 unknown_b8654[0xb8658 - 0xb8654];
  FoundRoute found_route;
  FailedRoute failed_routes[most_failed_routes];
  Route routes[most_routes + 1];
  u8 unknown_c356e[0xc373e - 0xc356e];
  u8 alliances[max_tribes];  // bit per allied tribe
  u8 unknown_c3742[0xccc16 - 0xc3742];
  i16 landing_reservation_count;
  u8 unknown_ccc18[0xccc1a - 0xccc18];
  LandingReservation landing_reservations[most_landing_reservations];
  u8 unknown_ccc4a[0xcd8f8 - 0xccc4a];
  Object *armageddon;
  u8 *walk_map_pointer;  // steep_walk_mask, or gentle_walk_mask during a search
  u8 unknown_cd900[0xcd942 - 0xcd900];
  // 256 x 256 bits, one per half cell
  u8 steep_walk_mask[0x2000];
  u8 gentle_walk_mask[0x2000];
  u8 unknown_d1942[0xd1947 - 0xd1942];
  u8 tribes_in_level;
  u8 unknown_d1948[0xd1964 - 0xd1948];

  bool has(GameFlag flag) const { return game_flags & u32(flag); }
};
static_assert(sizeof(GameState) == 0xd1964);
static_assert(offsetof(GameState, tribes) == 0x50 && offsetof(GameState, cells) == 0x326c);
static_assert(offsetof(GameState, orders) == 0x9b6b8 && offsetof(GameState, timber.timber_searches) == 0x9d628);
static_assert(offsetof(GameState, found_route) == 0xb8658 && offsetof(GameState, routes) == 0xb8ab1);

#pragma pack(pop)

enum class SessionFlag : u32 { network_game = 0x8 };
enum class LevelFlag : u32 { fog = 0x4 };
enum class LevelFlag2 : u32 { never_plans_routes = 0x400000 };

extern "C" {
  extern GameState game_state;
  extern TribeId player_tribe;
  extern u32 session_flags;
  extern u32 level_flags;
  extern u32 level_flags_2;
}

inline bool has(SessionFlag flag) { return session_flags & u32(flag); }
inline bool has(LevelFlag flag) { return level_flags & u32(flag); }
inline bool has(LevelFlag2 flag) { return level_flags_2 & u32(flag); }

/** The cell that holds a place on the walking grid. */
inline Cell &cell_at(HalfCell place) { return game_state.cells[(place.y >> 1) * map_cells + (place.x >> 1)]; }
inline Cell &cell_at(PackedCell place) { return cell_at(unpacked(place)); }

inline const TerrainCategory &terrain_of(const Cell &cell) { return terrain_categories[cell.category & 0xf]; }

inline Tribe &tribe_of(TribeId tribe) { return game_state.tribes[i32(tribe)]; }

/** Whether `tribe` counts `other` as an ally. The other side may see it differently. */
inline bool has_ally(TribeId tribe, TribeId other) { return game_state.alliances[i32(tribe)] & 1 << (u8(other) & 31); }

/** Own, allied, or one of the two belongs to nobody. */
inline bool is_friend(TribeId tribe, TribeId other) {
  return tribe == TribeId::nobody || other == TribeId::nobody || tribe == other || has_ally(tribe, other);
}

/** The player's own people do not know what the fog hides. Computer tribes see everything. */
inline bool is_known_to(TribeId tribe, const Cell &cell) {
  return has(SessionFlag::network_game) || tribe != player_tribe || !has(LevelFlag::fog) ||
         cell.has(CellFlag::explored);
}

/** Heights of a cell's four corners. */
struct CornerHeights {
  i32 own, plus_y, plus_xy, plus_x;
};

inline CornerHeights corner_heights(HalfCell place) {
  return {cell_at(place).height, cell_at(place.moved(0, 2)).height, cell_at(place.moved(2, 2)).height,
          cell_at(place.moved(2, 0)).height};
}
