// Trees, logs, fires, Stone Heads and everything else that stands around.
#pragma once
#include "objects/objects.h"
#include "records/state.h"

/** What a person looks for who wants wood. */
enum class WoodWish : i32 { any, trees, logs };

extern "C" {
  // One turn, scenery.cpp

  void init_scenery(Object *scenery);
  void init_scenery_state(Object *scenery);
  /** Put it into the middle of its cell, give it its wood, and tell the ground. */
  void init_standing_scenery(Object *scenery);
  void step_scenery(Object *scenery);
  void step_standing_scenery(Object *scenery);
  /** Without ground it sinks, and leans toward the water. */
  void step_sinking_scenery(Object *scenery);
  /** Follow the ground, burn, roll or sink. */
  void scenery_ground_changed(Object *scenery);
  /** Remove it. A Stone Head that stands alone sinks first. */
  void remove_scenery(Object *scenery);
  void set_scenery_model(Object *scenery, u8 draw_type, u16 sprite);
  /** Shade the ground around it anew. */
  void refresh_scenery_shadow(const Object *scenery);

  // Trees and logs, wood.cpp

  /** Add wood, or take some when `change` is negative. Below 100 it is gone. `taker` is a tribe, -1 for none. */
  void take_wood(Object *wood, i32 change, i32 taker);
  /** Move up to `most` wood from a person, tree, log or plan to a person, workshop or plan. */
  void wood_transfer(Object *from, Object *to, i32 most);
  /** Another carrier is on his way to it. */
  void reserve_wood(Object *wood);
  /** Whether carriers can still take some of this tree or log. */
  bool wood_is_free(const Object *wood);
  /** The first tree to chop in the cell of a point. */
  Object *tree_in_cell(const MapPoint *point);
  i32 sum_wood_in_cell(const Position *point);
  /** The nearest wood around a point. The person looks first where he is heading, and tries whether he gets there. */
  Object *search_wood_route(Object *person, const MapPoint *point, u8 first_ring, u8 last_ring, WoodWish wish);
  /** Set up a log. It comes to lie on a free cell near its place. */
  void drop_loose_wood(Object *log);
  void step_loose_wood(Object *log);
  /** Move a point to the nearest cell where a log can lie. */
  void find_log_drop_cell(MapPoint *point);
  /** In the cell before a door, move a point 200 units toward the building. */
  void shift_point_to_door(MapPoint *point);
  /** When the time is over a tree grows again, near the old place. */
  void step_replant(Object *mark);
  /** Move a point to the nearest free land where a tree can grow. 0 when there is none. */
  u8 find_replant_site(MapPoint *point);

  // Fire, fire.cpp

  /** Set up a flame. It can be told: light, middle of the cell, size (16 is normal), smoke at the end. */
  void create_scenery_fire(Object *flame);
  void step_scenery_fire(Object *flame);
  /** Turns until it is out, with the time in which it grows and shrinks. */
  void set_fire_lifetime(Object *flame, i32 turns);
  /** Set something on fire. `keep`: it still stands afterwards. For a flame, set the turns that are left. */
  void ignite_scenery(Object *scenery, i8 keep, i16 turns);
  void step_burning_tree(Object *tree);

  // Stone Heads and reincarnation stones, stones.cpp

  /** One turn of a Stone Head that is up. */
  void step_worship_head(Object *head);
  void init_head_motion(Object *head);
  /** Come out of the ground or go into it. */
  void step_head_motion(Object *head);
  /** Damage buildings around a Head. When it has arrived it also removes plans and burns trees. */
  void hit_around_head(const Object *head, i8 is_moving);
  /** Set the corners of its cell to one height. */
  void level_cell_ground(const Object *head);
  /** Where people pray: one cell from the middle of a Head's cell. The height stays as it is. */
  void worship_approach_point(const Object *head, Position *point);
  void init_reincarnation_stone(Object *stone);
  void step_reincarnation_stone(Object *stone);
}

/** Let it sink where nobody could stand, unless it never sinks. */
inline void sink_without_ground(Object &scenery) {
  if (type_of_scenery(scenery).has(SceneryTypeFlag::never_sinks)) return;
  const MapPoint place = scenery.position.point();
  if (!terrain_supports_person(&place)) enter_state(scenery, SceneryState::sinks);
}

/** How far below the ground it is out of sight. */
inline i32 depth_of(const Object &scenery) {
  if (scenery.scenery_model != SceneryModel::stone_head) return type_of_scenery(scenery).sink_depth;
  switch (scenery.as_scenery.head_look) {
    case HeadLook::shaman: return -700;
    case HeadLook::gives_shot: return -600;
    default: return -550;
  }
}

/** Only `ignite_scenery` and the two places where the original has it built in use this. */
inline void ignite(Object &scenery, bool keep, i16 turns) {
  if (scenery.kind != Kind::scenery) return;
  SceneryPart &part = scenery.as_scenery;
  if (scenery.scenery_model == SceneryModel::flame) {
    part.set(SceneryFlag::burning);
    part.burn_timer = turns;
    return;
  }
  if (!part.has(SceneryFlag::burning)) enter_state(scenery, SceneryState::burns);
  if (turns > 0) part.burn_timer = turns;
  if (keep) part.set(SceneryFlag::stays_after_fire);
}
