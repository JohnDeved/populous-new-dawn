// Routes for people, and the search that finds them.
#pragma once
#include "../records/state.h"
#include "../world/world.h"

/** The numbers that solve_person_path returns. */
enum class PathResult : i32 { found, none, closed };

extern "C" {
  // The search, search.cpp and person_path.cpp
  extern GridPath person_path;
  extern PathFollower path_followers[2];
  extern PathProbe line_probe;
  extern PathLine path_line;
  extern PathNode path_wraps[4];
  extern PathNode landing_places[8];
  extern i8 path_wrap_count, path_wrap_index;
  extern u8 may_change_vehicle, changes_vehicle;
  extern u8 followers_parted, followers_met;
  extern u8 line_in_vehicle;
  extern u8 path_ends_at_shore;
  extern u32 person_path_searches, path_attempts, path_obstacles_met, path_steps_taken, paths_too_long;
  extern const i32 path_step_limit;
  extern const i32 steep_walk_limit, gentle_walk_limit;

  u32 search_person_path(u32 unused, Object *person, RoutePoint *start, RoutePoint *goal, i32 turns_aboard,
                         u8 may_use_boats);
  void list_path_wraps(const FoundRoute *ends);
  void set_path_wrap(const FoundRoute *ends, u8 wrap);
  PathResult solve_person_path();
  void smooth_search_path(GridPath *path, u32 first);
  void measure_search_path(RouteMeasure *measure);
  void collect_search_path(FoundRoute *found);

  void initialize_path_line(const PathNode *from, const PathNode *to);
  Direction next_line_direction();
  u8 path_segment_clear(const PathNode *from, const PathNode *to, u8 in_vehicle);
  Obstacle test_straight_line(Object *person, PackedCell from, PackedCell to);
  Obstacle probe_path_step(const PathNode *position, Direction direction, PathProbe *last);
  void step_path_obstacle(i32 index);
  u8 append_obstacle_path(i32 index);

  // Where one can walk, walk_map.cpp
  void update_walk_masks(PackedCell cell, i16 radius);
  bool terrain_quarter_passable(PackedCell quarter, i32 steepest);
  u32 path_cell_blocked(PackedCell cell);

  // The table of routes, routes.cpp
  void attach_route(Object *object, i16 route);
  void attach_reserved_route(Object *object, i16 route);
  void release_route(Object *object);
  void route_point_position(i32 route, i32 step, MapPoint *position);
  u16 reusable_person_route(const Object *person, const RoutePoint *from, const RoutePoint *to);
  u16 build_person_route(Object *person, RoutePoint *from, RoutePoint *to, u32 turns_aboard);
  u16 build_corrected_route(Object *person, const RoutePoint *from, const RoutePoint *to, u32 turns_aboard);
  void correct_route_endpoints(Object *person, RoutePoint *from, RoutePoint *to);
  void age_failed_routes();
  void clear_failed_route(i32 route);

  // Where a person goes, destinations.cpp and following.cpp
  void set_planned_person_destination(Object *person, const MapPoint *point);
  void set_direct_person_destination(Object *person, const MapPoint *point);
  void set_formation_destination(Object *person, const MapPoint *point);
  void plan_person_destination(Object *person, const MapPoint *goal);
  void mark_orders_end_at_landing(Object *person);
  void adjust_vehicle_destination(Object *person, MapPoint *destination);
  void step_landing_reservations();
  void move_point_to_water(MapPoint *point, i16 distance);
  void advance_route(Object *person);
  void arrive_with_vehicle(Object *vehicle, Object *person);
  u8 route_vehicle_available(const Object *person);
}

/** Take a person's route away. Without users it is free again, unless it is reserved. */
inline void drop_route(Object &object) {
  if (object.route == 0) return;
  Route &route = game_state.routes[object.route];
  object.route = 0;
  object.route_step = 0;
  if (route.references <= 0 || --route.references > 0) return;
  game_state.routes_in_use--;
  if (!route.has(RouteFlag::reserved)) route.flags = 0;
}

inline void take_route(Object &object, i16 number) {
  Route &route = game_state.routes[number];
  game_state.last_route = number;
  if (route.references < 1) game_state.routes_in_use++;
  route.references++;
  object.route_step = 0;
  object.route = number;
}

inline void turn_to(Object &person, MapPoint point) {
  person.turn = point;
  person.set(Flag2::turns_now);
  person.clear(Flag2::turns_to_angle);
}

/** Where a route begins and ends on the map. */
struct RouteEnds {
  MapPoint start, goal;
  bool start_is_moved = false, goal_is_moved = false;
};

/**
 * Move the ends out of buildings and off the coast. A passenger starts where his vehicle is. The two cells are
 * those of the first ends.
 */
RouteEnds correct_ends(Object &person, RouteEnds ends, HalfCell start_place, HalfCell goal_place);
