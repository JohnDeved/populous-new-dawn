// The state of the mission: one block of memory that is also the saved game.
#pragma once
#include "records/orders.h"
#include "records/paths.h"
#include "records/tribes.h"
#include "records/wood.h"

enum class GameFlag : u32 {
  final_battle = 0x2,
  idle_braves_stay = 0x4,        // away from building sites
  only_braves_enter_huts = 0x10,  // of the people of a computer tribe
  land_shaping = 0x20,
  nobody_gets_hurt = 0x80,
  special_spells_charge = 0x100,
};

/** Row numbers of `statistics`. The last two are bits of spells and buildings. */
enum class Statistic : i32 {
  fights_won,
  lost_in_melee,
  tribes_defeated,
  followers_killed,
  buildings_destroyed,
  shamans_killed,
  followers_lost,
  buildings_lost,
  shamans_lost,
  permanent_rewards,
  spells_taught,
  buildings_taught,
};
constexpr int statistic_kinds = 12;

// Numbers 1 to 399 are given out, 0 is no route. The table has one record more, which stays unused
constexpr int most_routes = 400;
constexpr int most_wood_searches = 120;
constexpr int most_wood_candidates = 7680;
constexpr int most_failed_routes = 8;
constexpr int most_landing_reservations = 16;
constexpr int most_lights = 50;
constexpr int most_burnt_ground = 100;

#pragma pack(push, 1)

/** All searches for wood: how far they are, and how fast they go on. */
struct WoodSearches {
  i32 search_count;
  i32 expanding_count;
  i32 unchecked_count;
  i32 expand_interval;
  i32 check_interval;
  i32 expands_per_round;
  i32 checks_per_round;
  i32 expand_wait;
  i32 check_wait;
  i32 expand_next;
  i32 check_next;
  u8 unknown_9d624[0x9d628 - 0x9d624];
  WoodSearch searches[most_wood_searches];
  WoodCandidate candidates[most_wood_candidates];
};
static_assert(sizeof(WoodSearches) == 0xb8568 - 0x9d5f8);

/** The length of a found path, for wood searches. */
struct RouteMeasure {
  i32 probed_route_length;
  u8 unknown_b8630[0xb8632 - 0xb8630];
  u8 measure_route;  // 1: measure the next one
  u8 route_territories;
};
static_assert(sizeof(RouteMeasure) == 8);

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
  u8 unknown_432ac[0x432b0 - 0x432ac];
  Object objects[most_objects];
  u8 unknown_9a920[0x9a930 - 0x9a920];
  i16 sun_direction[3];
  u8 sun_ambient;
  u8 sun_strength;
  u8 sun_angle;
  u8 unknown_9a939[0x9aace - 0x9a939];
  TerrainLight lights[most_lights];
  Order orders[most_orders];
  WoodSearches wood;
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
  u8 unknown_c356e[0xc3592 - 0xc356e];
  TribeProfile profiles[max_tribes];  // what each tribe knows, may build and has stored
  u8 unknown_c3672[0xc373a - 0xc3672];
  u16 level_result;  // 1 won, 0x200 << n: objective n done
  u8 unknown_c373c[0xc373e - 0xc373c];
  u8 alliances[max_tribes];  // bit per allied tribe
  u8 unknown_c3742[0xccc16 - 0xc3742];
  i16 landing_reservation_count;
  u8 unknown_ccc18[0xccc1a - 0xccc18];
  LandingReservation landing_reservations[most_landing_reservations];
  u32 level_clock;
  u32 statistics[max_tribes][statistic_kinds];
  u8 unknown_ccd0e[0xccd12 - 0xccd0e];
  ObjectId portrait_person;
  u8 unknown_ccd14[0xccd1c - 0xccd14];
  u8 camera_follows;  // 1: the portrait person
  u8 unknown_ccd1d[0xccd1f - 0xccd1d];
  u8 camera_follow_flags;
  u8 unknown_ccd20[0xccd25 - 0xccd20];
  u16 burnt_ground_count;
  BurntGround burnt_ground[most_burnt_ground];
  u8 unknown_cd047[0xcd8f8 - 0xcd047];
  Object *armageddon;
  u8 *walk_map_pointer;  // steep_walk_mask, or gentle_walk_mask during a search
  u16 order_cursor;
  u16 order_count;
  u16 light_count;
  u32 wild_people_at_start;
  u32 level_spell_rewards, level_building_rewards;          // that the level gives, one bit each
  u32 permanent_spell_rewards, permanent_building_rewards;  // those of them that stay for good
  u32 land_shaping_end_turn;
  u8 unknown_cd91e[0xcd942 - 0xcd91e];
  // 256 x 256 bits, one per half cell
  u8 steep_walk_mask[0x2000];
  u8 gentle_walk_mask[0x2000];
  u8 start_ground_changed[max_tribes];
  u8 unknown_d1946;
  u8 tribes_in_level;
  u8 tribe_count;
  u8 class_counters[12];  // the next object of a kind begins its counter there
  u8 unknown_d1955;
  u8 tower_coverage_dirty;  // bit per tribe
  u8 level_reward_count;
  u8 landscape_bank;
  u8 object_bank;
  u8 unknown_d195a;
  u8 permanent_reward_count;
  u8 frame_limiters;
  u8 tree_bank_toggle;
  u8 unknown_d195e[0xd1964 - 0xd195e];

  bool has(GameFlag flag) const { return game_flags & u32(flag); }
  void set(GameFlag flag) { game_flags |= u32(flag); }
  void clear(GameFlag flag) { game_flags &= ~u32(flag); }
};
static_assert(sizeof(GameState) == 0xd1964);

#pragma pack(pop)

enum class SessionFlag : u32 {
  paused = 0x2,
  no_panel = 0x4,
  network_game = 0x8,
  leaves_result = 0x20,     // only in network games
  keeps_low_ground = 0x80,  // during one terrain update: land at height 0 is not raised
  won = 0x2000000,
  lost = 0x4000000,
  over = 0x6000000,  // won or lost
};
enum class SessionFlag2 : u32 {
  wastes_mana = 0x1,
  quiet = 0x8,
  // Ours. The original neither has nor reads them
  crowd = 0x20000000,     // room for more objects, see `most_in_crowd`. It changes only when a mission starts
  improved = 0x40000000,  // bugs of the original are repaired
};
enum class LoadFlag : u32 { front_end = 0x200, tutorial = 0x4000000, leaves_result = 0x8000000 };
enum class LevelFlag : u32 { fog = 0x4, no_footprints = 0x8, mana_hint_shown = 0x1000000 };
enum class LevelFlag1 : u32 {
  palette_changed = 0x8,
  early_visit = 0x40,  // objects in late_step_objects do their work later in the turn
  menu_open = 0x80000000,
};
enum class LevelFlag2 : u32 {
  sun_turns = 0x800,
  local_lights = 0x1000,
  no_footprints = 0x10000,
  never_plans_routes = 0x400000,
  no_damage = 0x4000000,
};

extern "C" {
  extern GameState game_state;
  extern TribeId player_tribe;
  extern u32 session_flags;
  extern u32 session_flags_2;
  extern u32 load_level_flags;
  extern u32 level_flags;
  extern u32 level_flags_1;
  extern u32 level_flags_2;

  extern i16 level_number;
  extern u8 turns_per_second;
  extern u32 frame_counter;    // pictures shown
  extern u32 cosmetic_random;  // for sound, messages and some effects
  extern u8 attack_alert;      // 1: the player's people or buildings were attacked in this turn
  extern PackedCell attack_alert_cell;
  extern u8 combat_mood;            // 0 quiet, 1 the player attacks, 2 his people fight
  extern u32 combat_mood_receiver;  // address, always 0
  extern wchar_t *texts[1318];      // of the game's language, by number
  extern u8 campaign_record[5016];  // of the campaign that is played

  // An enemy in sight of the player's towers
  extern Object *tower_alarm_enemy;
  extern Object *tower_alarm_tower;  // nothing sets it
  extern i32 tower_alarm_cell;       // a PackedCell, -1 no alarm
  extern i32 tower_alarm_turns;
}

inline bool has(SessionFlag flag) { return session_flags & u32(flag); }
inline bool has(SessionFlag2 flag) { return session_flags_2 & u32(flag); }
inline bool has(LoadFlag flag) { return load_level_flags & u32(flag); }
inline bool has(LevelFlag flag) { return level_flags & u32(flag); }
inline bool has(LevelFlag1 flag) { return level_flags_1 & u32(flag); }
inline bool has(LevelFlag2 flag) { return level_flags_2 & u32(flag); }
inline void set(SessionFlag flag) { session_flags |= u32(flag); }
inline void set(SessionFlag2 flag) { session_flags_2 |= u32(flag); }
inline void set(LoadFlag flag) { load_level_flags |= u32(flag); }
inline void set(LevelFlag flag) { level_flags |= u32(flag); }
inline void set(LevelFlag1 flag) { level_flags_1 |= u32(flag); }
inline void clear(SessionFlag flag) { session_flags &= ~u32(flag); }
inline void clear(SessionFlag2 flag) { session_flags_2 &= ~u32(flag); }
inline void clear(LoadFlag flag) { load_level_flags &= ~u32(flag); }
inline void clear(LevelFlag1 flag) { level_flags_1 &= ~u32(flag); }

/** The cell that holds a place on the walking grid. */
inline Cell &cell_at(HalfCell place) { return game_state.cells[cell_row(place)]; }
inline Cell &cell_at(PackedCell place) { return cell_at(unpacked(place)); }
inline Cell &cell_of(const Object &object) { return cell_at(object.position.point().half_cell()); }
/** The number of that cell, as orders and searches have it. */
inline PackedCell corner_of(const Object &object) { return object.position.point().half_cell().corner().packed(); }

inline const TerrainCategory &terrain_of(const Cell &cell) { return terrain_categories[cell.category & 0xf]; }

/** Whether the walk map in use lets people walk in this half cell. */
inline bool is_walkable(HalfCell place) {
  const u32 number = place.y * 256 + place.x;
  return game_state.walk_map_pointer[number / 8] >> number % 8 & 1;
}

/**
 * Number -1 and 255 mean nobody. The original looks them up all the same, and so reads and writes memory of
 * `game_state` before or behind the four tribes. The place is calculated here, since an array has no such entry.
 */
inline Tribe &tribe_at(i32 number) {
  return *reinterpret_cast<Tribe *>(reinterpret_cast<u8 *>(&game_state) + offsetof(GameState, tribes) +
                                    number * i32(sizeof(Tribe)));
}
inline Tribe &tribe_of(TribeId tribe) { return tribe_at(i32(tribe)); }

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
